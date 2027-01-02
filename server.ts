import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import { contactSubmissionSchema } from './src/shared/contactSchema.ts';
import {
  v1Router,
  aiAnalysisRequestSchema,
  checkAiRateLimit,
} from './src/server/v1Router.ts';
import {
  executeSovereignAiInference,
  SovereignPolicyError,
} from './src/server/sovereignAiGateway.ts';
import {
  assessProductionRevocationPosture,
  attachCorrelationId,
  authorizeTenantAccess,
  type AuthenticatedRequest,
  requireAnyPortalAccess,
  requireAnyRole,
  requirePlatformAdmin,
  requireVerifiedAuth,
} from './src/server/authMiddleware.ts';
import { sendProblem } from './src/server/problemDetails.ts';
import { caseAsmService } from './src/server/caseAsmService.ts';
import { portalAuthorizationService } from './src/server/portalAuthorizationService.ts';
import { identityGovernance } from './src/server/identityGovernanceService.ts';

import { distributedRateLimiter } from './src/server/rateLimiter.ts';
import { pgClientManager } from './src/server/db/pgClient.ts';
import { wormObjectStore } from './src/server/storage/wormObjectStore.ts';
import { metricsService } from './src/server/metricsService.ts';
import { buildPublicLiveStatusSnapshot } from './src/server/publicLiveStatus.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const inline = process.argv.find((arg) => arg.startsWith(prefix));
  return inline ? inline.slice(prefix.length) : undefined;
}

const parsedCliPort = Number(parseCliArg('--port'));
const PORT =
  Number.isInteger(parsedCliPort) && parsedCliPort > 0 && parsedCliPort <= 65535
    ? parsedCliPort
    : Number(process.env.PORT || 3000);
const HOST = parseCliArg('--host')?.trim() || '0.0.0.0';

async function checkContactRateLimit(ip: string) {
  return distributedRateLimiter.consume(
    {
      routeClass: 'public-contact',
      windowMs: 15 * 60 * 1000,
      maxRequests: 5,
      failMode: 'fail-closed',
    },
    { ip },
  );
}

function getClientIp(req: Request): string {
  // Rely on Express trust-proxy-validated req.ip rather than raw leftmost X-Forwarded-For
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  if (process.env.NODE_ENV === 'production') {
    return 'https://govshield.ai';
  }
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
  const rawHost = req.headers.host || `localhost:${PORT}`;
  const candidateHost = rawHost.trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(candidateHost)
    ? candidateHost
    : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

const SITEMAP_PATHS = [
  '/en',
  '/bn',
  '/en/platform',
  '/bn/platform',
  '/en/solutions',
  '/bn/solutions',
  '/en/products',
  '/bn/products',
  '/en/products/soc-analyst-console',
  '/bn/products/soc-analyst-console',
  '/en/products/ai-forensic-studio',
  '/bn/products/ai-forensic-studio',
  '/en/products/ai-rule-builder',
  '/bn/products/ai-rule-builder',
  '/en/products/executive-ciso',
  '/bn/products/executive-ciso',
  '/en/capabilities',
  '/bn/capabilities',
  '/en/technology',
  '/bn/technology',
  '/en/industries',
  '/bn/industries',
  '/en/security',
  '/bn/security',
  '/en/resources',
  '/bn/resources',
  '/en/company',
  '/bn/company',
  '/en/contact',
  '/bn/contact',
  '/en/demo',
  '/bn/demo',
  '/en/responsible-disclosure',
  '/bn/responsible-disclosure',
  '/en/privacy',
  '/bn/privacy',
  '/en/terms',
  '/bn/terms',
  '/en/docs',
  '/bn/docs',
];

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Block internal AI Studio attachment directory from ever being served publicly
  app.use('/assets/aistudio', (_req: Request, res: Response) => {
    res.status(404).type('text/plain').send('Not Found');
  });

  // Baseline HTTP security & honest Trust Zone demarcation headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    const configuredFrameSrc =
      process.env.GOVSHIELD_CSP_FRAME_SRC?.trim() ||
      (process.env.GOVSHIELD_FIREBASE_PROJECT_ID?.trim()
        ? `https://${process.env.GOVSHIELD_FIREBASE_PROJECT_ID.trim()}.firebaseapp.com`
        : '');
    const frameSrcDirective = configuredFrameSrc
      ? `frame-src 'self' ${configuredFrameSrc}`
      : "frame-src 'self'";
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
      res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
      res.setHeader(
        'Content-Security-Policy',
        `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://lh3.googleusercontent.com; font-src 'self' data:; connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebaseinstallations.googleapis.com https://www.googleapis.com; ${frameSrcDirective}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
      );
    }

    if (req.path === '/sw.js' || req.path === '/manifest.webmanifest') {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
    }

    const reqPath = req.path;
    if (reqPath.startsWith('/api/ai') || reqPath.startsWith('/command')) {
      res.setHeader('X-GovShield-Trust-Zone', 'Z4-Privileged-Management');
    } else if (reqPath.startsWith('/api/v1') || reqPath.startsWith('/console')) {
      res.setHeader('X-GovShield-Trust-Zone', 'Z2-SOC-Operations');
    } else {
      res.setHeader('X-GovShield-Trust-Zone', 'Z0-Public-Edge');
    }

    next();
  });

  // Telemetry middleware for Prometheus HTTP request metrics
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.on('finish', () => {
      metricsService.recordHttpRequest(req.method, req.path, res.statusCode);
    });
    next();
  });

  app.use('/api', attachCorrelationId);

  // Calibrated edge rate limiter protecting all /api/* routes (F-10)
  const apiRootLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: Number(process.env.GOVSHIELD_API_ROOT_RATE_LIMIT_MAX || 600),
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: false,
    validate: { xForwardedForHeader: false, default: false },
    skip: (req) => req.method === 'OPTIONS' || req.path === '/health',
  });
  app.use('/api', apiRootLimiter);

  const UPLOAD_JSON_ROUTES = new Set([
    '/api/v1/live/scan-sbom',
    '/api/v1/live/analyze-media',
    '/api/v1/assurance/evidence/upload',
    '/api/v1/audit/verify-jobs',
    '/api/v1/audit/reconcile-chain',
  ]);
  const defaultJsonParser = express.json({ limit: '128kb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const normalizedPath = req.path.replace(/\/+$/, '');
    if (req.method === 'POST' && UPLOAD_JSON_ROUTES.has(normalizedPath)) {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.get('/api/health/live', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'alive',
      service: 'govshield-platform-web',
      timestamp: new Date().toISOString(),
    });
  });

  const computeReadinessSnapshot = async () => {
    const [rateLimiter, database] = await Promise.all([
      distributedRateLimiter.getHealthStatus(),
      pgClientManager.getHealthStatus(),
    ]);
    const wormStorage = wormObjectStore.getHealthStatus();
    const healthy = rateLimiter.healthy && database.mode !== 'UNAVAILABLE' && wormStorage.healthy;
    return { healthy, rateLimiter, database, wormStorage };
  };

  // Minimal public readiness probe (no internal DB/storage topology disclosure)
  const handlePublicReadinessHealth = async (_req: Request, res: Response) => {
    const { healthy } = await computeReadinessSnapshot();
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'govshield-platform-web',
      timestamp: new Date().toISOString(),
    });
  };

  app.get('/api/health', handlePublicReadinessHealth);
  app.get('/api/health/ready', handlePublicReadinessHealth);

  // Public real-time platform & repository snapshot (strictly sanitized, zero secrets/hostnames)
  app.get('/api/public/live-status', async (_req: Request, res: Response) => {
    const { healthy, rateLimiter, database, wormStorage } = await computeReadinessSnapshot();
    const revocationPosture = assessProductionRevocationPosture();
    const snapshot = buildPublicLiveStatusSnapshot({
      healthy,
      rateLimiterHealthy: rateLimiter.healthy,
      databaseMode: database.mode,
      wormStorageHealthy: wormStorage.healthy,
      revocationCompliant: revocationPosture.compliant,
    });
    res.status(healthy ? 200 : 503).json(snapshot);
  });

  // Detailed storage, rate-limiter & database readiness diagnostics (Platform Admin only)
  app.get(
    '/api/health/details',
    requireVerifiedAuth,
    requirePlatformAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      const { healthy, rateLimiter, database, wormStorage } = await computeReadinessSnapshot();
      const revocationPosture = assessProductionRevocationPosture();
      res.status(healthy ? 200 : 503).json({
        status: healthy ? 'ok' : 'degraded',
        service: 'govshield-platform-web',
        timestamp: new Date().toISOString(),
        rateLimiter,
        database,
        wormStorage,
        revocationPosture,
      });
    },
  );

  // Prometheus / OpenMetrics scraping endpoint (authenticated via static scrape token OR Platform Admin JWT)
  const requireMetricsAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const scrapeToken = process.env.GOVSHIELD_METRICS_SCRAPE_TOKEN?.trim();
    const authHeader = req.headers.authorization || '';
    if (scrapeToken && scrapeToken.length >= 16 && authHeader.startsWith('Bearer ')) {
      const provided = authHeader.slice('Bearer '.length).trim();
      const a = Buffer.from(provided, 'utf8');
      const b = Buffer.from(scrapeToken, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        next();
        return;
      }
    }
    void requireVerifiedAuth(req, res, () => {
      requirePlatformAdmin(req, res, next);
    });
  };

  app.get(['/metrics', '/api/v1/metrics'], requireMetricsAuth, async (_req: Request, res: Response) => {
    try {
      const data = await metricsService.generatePrometheusMetrics();
      res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      res.send(data);
    } catch (_err) {
      res.status(500).send('# Failed to generate metrics\n');
    }
  });

  // Enterprise v1 Sovereign REST APIs (Phase 1 Hardened)
  app.use('/api/v1', v1Router);

  // SEO: robots.txt
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /command',
      'Disallow: /console',
      `Sitemap: ${baseUrl}/sitemap.xml`,
      '',
    ].join('\n');
    res.type('text/plain').send(body);
  });

  // RFC 9116: /.well-known/security.txt
  app.get('/.well-known/security.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const body = [
      'Contact: mailto:security@govshield.ai',
      `Policy: ${baseUrl}/en/responsible-disclosure`,
      `Canonical: ${baseUrl}/.well-known/security.txt`,
      'Preferred-Languages: en, bn',
      'Expires: 2027-12-31T23:59:59.000Z',
      '',
    ].join('\n');
    res.type('text/plain; charset=utf-8').send(body);
  });

  // SEO: sitemap.xml
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = escapeXml(getBaseUrl(req));
    const lastmod = '2026-12-20';
    const urls = SITEMAP_PATHS.map(
      (p) =>
        `  <url>\n    <loc>${baseUrl}${p}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${p === '/bn' || p === '/en' ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${p === '/bn' || p === '/en' ? '1.0' : '0.8'}</priority>\n  </url>`,
    ).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
    res.type('application/xml').send(xml);
  });

  // Phase 1 Hardened Contact Endpoint: CSRF check + Rate limit + Honeypot + Zod + SMTP
  app.post('/api/contact', async (req: Request, res: Response) => {
    // 1. CSRF custom-header & origin guard
    const csrfHeader = req.headers['x-govshield-request'];
    if (csrfHeader !== '1') {
      res.status(403).json({ error: 'Invalid request origin header.' });
      return;
    }

    const origin = req.headers.origin;
    const rawExpectedHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0]?.trim()
        : undefined) || req.headers.host;
    if (origin && rawExpectedHost) {
      try {
        const originHost = new URL(origin).host.toLowerCase();
        if (originHost !== rawExpectedHost.toLowerCase()) {
          res.status(403).json({ error: 'Cross-origin form submissions are not permitted.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Malformed Origin header.' });
        return;
      }
    }

    // 2. Distributed sliding-window rate limiting
    const ip = getClientIp(req);
    const rateCheck = await checkContactRateLimit(ip);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
      res.status(isFailClosed ? 503 : 429).json({
        error: isFailClosed
          ? 'Rate limiter service unavailable. Please retry shortly.'
          : 'Too many inquiries submitted recently. Please wait before trying again.',
        retryAfterSeconds: rateCheck.retryAfterSec,
      });
      return;
    }

    // 3. Zod validation
    const parsed = contactSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      res.status(400).json({
        error: 'Validation failed. Please review the highlighted fields.',
        fieldErrors,
      });
      return;
    }

    const data = parsed.data;
    const referenceId = `GS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // 4. Honeypot anti-bot trap (return benign 200 without sending or logging PII)
    if (data.companyWebsite && data.companyWebsite.trim().length > 0) {
      res.status(200).json({
        ok: true,
        referenceId,
        deliveryMode: 'accepted',
      });
      return;
    }

    // 5. Optional SMTP dispatch (credentials stay strictly server-side)
    const smtpHost = process.env.SMTP_HOST?.trim();
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    const smtpPort = Number(process.env.SMTP_PORT || '587');
    const smtpSecure = process.env.SMTP_SECURE === 'true';
    const smtpFrom = process.env.SMTP_FROM?.trim() || 'GovShield AI <no-reply@govshield.ai>';
    const targetEmail = process.env.CONTACT_TO_EMAIL?.trim() || 'info@govshield.ai';

    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: Number.isFinite(smtpPort) ? smtpPort : 587,
          secure: smtpSecure,
          connectionTimeout: 8000,
          greetingTimeout: 8000,
          socketTimeout: 10000,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        await transporter.sendMail({
          from: smtpFrom,
          to: targetEmail,
          replyTo: data.email,
          subject: `[GovShield ${referenceId}] ${data.subject}`,
          text: [
            `Reference: ${referenceId}`,
            `Engagement Track: ${data.engagementTrack}`,
            `Locale: ${data.locale}`,
            `Name: ${data.fullName}`,
            `Organization: ${data.organization}`,
            `Corporate Email: ${data.email}`,
            '',
            'Message:',
            data.message,
          ].join('\n'),
        });

        // Privacy-preserving non-PII server log
        console.log(
          JSON.stringify({
            event: 'contact_inquiry_dispatched',
            referenceId,
            engagementTrack: data.engagementTrack,
            locale: data.locale,
            deliveryMode: 'smtp',
            timestamp: new Date().toISOString(),
          }),
        );

        res.status(200).json({
          ok: true,
          referenceId,
          deliveryMode: 'smtp',
        });
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'SMTP delivery error';
        console.error(
          JSON.stringify({
            event: 'contact_smtp_error',
            referenceId,
            reason: msg,
            timestamp: new Date().toISOString(),
          }),
        );
        res.status(502).json({
          error: 'Unable to deliver inquiry through mail relay right now. Please try again shortly.',
        });
        return;
      }
    }

    // Fail closed in production when SMTP relay is unconfigured so inquiries are never silently dropped (F-AUD-003)
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.GOVSHIELD_ALLOW_CONTACT_DEV_FALLBACK !== 'true'
    ) {
      console.error(
        JSON.stringify({
          event: 'contact_smtp_unconfigured_fail_closed',
          referenceId,
          engagementTrack: data.engagementTrack,
          locale: data.locale,
          timestamp: new Date().toISOString(),
        }),
      );
      res.status(503).json({
        error:
          'Contact delivery service is temporarily unavailable in production (SMTP relay unconfigured). Please contact security operations directly.',
      });
      return;
    }

    // Non-production / explicit dev fallback (validates and acknowledges without retaining PII in logs)
    console.log(
      JSON.stringify({
        event: 'contact_inquiry_validated',
        referenceId,
        engagementTrack: data.engagementTrack,
        locale: data.locale,
        deliveryMode: 'validated_queue',
        timestamp: new Date().toISOString(),
      }),
    );

    res.status(200).json({
      ok: true,
      referenceId,
      deliveryMode: 'validated_queue',
    });
  });

  // Sovereign National Cyber AI Gateway Endpoint (Phase 1 Hardened)
  const AI_ANALYZE_ROLES = [
    'PLATFORM_SUPER_ADMIN',
    'ORG_ADMIN',
    'SOC_MANAGER',
    'SOC_ANALYST',
    'FORENSIC_INVESTIGATOR',
    'DETECTION_ENGINEER',
  ] as const;

  app.post(
    '/api/ai/analyze',
    requireVerifiedAuth,
    requireAnyRole(AI_ANALYZE_ROLES),
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const uid = req.authIdentity!.uid;
    const requestedTenant =
      typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
        ? req.body.tenantId.trim()
        : '';

    if (requestedTenant && !/^[a-zA-Z0-9_-]{1,128}$/.test(requestedTenant)) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Invalid Tenant Identifier',
        detail: 'Field tenantId must contain only alphanumeric characters, hyphens, or underscores.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    if (requestedTenant && !authorizeTenantAccess(req, res, requestedTenant, [...AI_ANALYZE_ROLES])) {
      return;
    }

    const assignedTenant = Object.keys(req.authIdentity!.tenantRoles)[0] || '';
    const verifiedTenantId =
      requestedTenant ||
      assignedTenant ||
      (req.authIdentity!.isPlatformAdmin ? 'tenant-bd-sovereign-pilot' : '');

    if (!verifiedTenantId) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'tenant-membership-required',
        title: 'Forbidden',
        detail: 'Caller has no authorized tenant membership for AI analysis.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const rateCheck = await checkAiRateLimit(
      uid,
      verifiedTenantId,
      req.ip,
    );
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
      sendProblem(res, {
        status: isFailClosed ? 503 : 429,
        typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
        title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
        detail: isFailClosed
          ? 'Distributed rate-limit store is unavailable in strict mode.'
          : 'AI analysis rate limit exceeded for this session. Wait before retrying.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const parsed = aiAnalysisRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Please provide valid analysis mode and 10 to 4000 characters of telemetry context.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors,
      });
      return;
    }

    const modePortalMap: Record<string, 'soc' | 'forensics' | 'rules'> = {
      forensic_report: 'forensics',
      sigma_draft: 'rules',
      stride_assessment: 'soc',
      gate_audit: 'soc',
    };
    const requiredPortal = modePortalMap[parsed.data.mode] ?? 'soc';
    const portalAuthorizedForTenant = portalAuthorizationService.isAnyPortalRequirementSatisfied(
      req.authIdentity!,
      [{ portalId: requiredPortal }, { portalId: 'command' }],
      verifiedTenantId,
    );
    if (!portalAuthorizedForTenant) {
      identityGovernance.recordSecurityDeny({
        eventType: 'PORTAL_ACCESS_DENIED',
        actorUid: uid,
        tenantId: verifiedTenantId,
        portalId: requiredPortal,
        detail: `AI analysis mode '${parsed.data.mode}' denied on tenant '${verifiedTenantId}': missing live tenant-scoped assignment for portal '${requiredPortal}' or 'command'.`,
      });
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-portal-not-assigned',
        title: 'Forbidden',
        detail: `Access denied: '${parsed.data.mode}' inference requires assigned access to portal '${requiredPortal}' for tenant '${verifiedTenantId}'.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    try {
      const safeScenarioKey = parsed.data.scenarioKey?.trim().slice(0, 64) || 'custom';
      const inferenceResult = await executeSovereignAiInference({
        mode: parsed.data.mode,
        scenarioKey: safeScenarioKey,
        contextText: parsed.data.contextText,
        executionSnapshot: parsed.data.executionSnapshot,
        declaredClassification: parsed.data.declaredClassification,
        apiKey: process.env.GEMINI_API_KEY,
        tenantId: verifiedTenantId,
        actorUid: uid,
      });

      const decisionTypeMap: Record<
        string,
        'THREAT_TRIAGE_ASSIST' | 'FORENSIC_SUMMARY' | 'SIGMA_RULE_DRAFT' | 'VULN_EXPLOIT_ASSESS'
      > = {
        forensic_report: 'FORENSIC_SUMMARY',
        sigma_draft: 'SIGMA_RULE_DRAFT',
        stride_assessment: 'VULN_EXPLOIT_ASSESS',
        gate_audit: 'THREAT_TRIAGE_ASSIST',
      };
      caseAsmService.auditAiInference(
        {
          tenantId: verifiedTenantId,
          decisionType: decisionTypeMap[parsed.data.mode] ?? 'THREAT_TRIAGE_ASSIST',
          promptContext: parsed.data.contextText.slice(0, 10_000),
          modelGeneratedOutput: JSON.stringify(inferenceResult).slice(0, 10_000),
          groundedTelemetryIds: [correlationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128)],
          claimedMitreTechniques: [],
          humanApproverUid: '',
        },
        uid,
      );

      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        mode: parsed.data.mode,
        scenarioKey: safeScenarioKey,
        result: inferenceResult,
      });
    } catch (error: unknown) {
      if (error instanceof SovereignPolicyError) {
        sendProblem(res, {
          status: error.statusCode,
          typeSlug: error.typeSlug,
          title: error.statusCode === 403 ? 'Policy Egress Denied' : 'Sovereign AI Service Unavailable',
          detail: error.message,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const message = error instanceof Error ? error.message : 'Unexpected server error';
      console.error(JSON.stringify({ event: 'sovereign_ai_analyze_error', correlationId, message }));

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        sendProblem(res, {
          status: 429,
          typeSlug: 'ai-upstream-rate-limited',
          title: 'Upstream Rate Limit',
          detail: 'Upstream AI model quota limit reached. Please retry shortly.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      sendProblem(res, {
        status: 502,
        typeSlug: 'ai-upstream-failure',
        title: 'AI Gateway Failure',
        detail: 'Sovereign AI Gateway could not complete inference safely.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  });

  // Fail-closed RFC 9457 JSON 404 for unknown /api/* routes (never fall through to SPA HTML)
  app.use('/api', (req: AuthenticatedRequest, res: Response) => {
    sendProblem(res, {
      status: 404,
      typeSlug: 'api-route-not-found',
      title: 'Not Found',
      detail: `API endpoint ${req.method} ${req.originalUrl} does not exist.`,
      instance: req.originalUrl,
      correlationId: req.correlationId ?? `GS-${crypto.randomUUID()}`,
    });
  });

  // RFC 9457 handler for body-parser errors (413 Payload Too Large, 400 Malformed JSON)
  app.use((err: unknown, req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err as { type?: string; status?: number; statusCode?: number; body?: unknown };
    const status = errObj?.status ?? errObj?.statusCode;
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;

    if (errObj?.type === 'entity.too.large' || status === 413) {
      sendProblem(res, {
        status: 413,
        typeSlug: 'payload-too-large',
        title: 'Payload Too Large',
        detail: 'Request JSON body exceeds the maximum allowed size for this endpoint.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    if (err instanceof SyntaxError && status === 400 && 'body' in errObj) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'malformed-json',
        title: 'Malformed JSON',
        detail: 'Request body contains invalid JSON syntax.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    next(err);
  });

  const KNOWN_EXACT_ROUTES = new Set<string>([
    '/',
    ...SITEMAP_PATHS,
    '/en/sign-in',
    '/bn/sign-in',
    '/en/about',
    '/bn/about',
    '/en/manual',
    '/bn/manual',
    '/en/help',
    '/bn/help',
    '/docs',
    '/privacy',
    '/terms',
    '/responsible-disclosure',
    '/sign-in',
    '/manual',
    '/help',
  ]);

  const isKnownSpaRoute = (reqPath: string): boolean => {
    const clean = reqPath.replace(/\/+$/, '') || '/';
    if (KNOWN_EXACT_ROUTES.has(clean)) return true;
    if (
      clean === '/console' ||
      clean.startsWith('/console/') ||
      clean === '/command' ||
      clean.startsWith('/command/') ||
      clean === '/docs' ||
      clean.startsWith('/docs/') ||
      clean === '/manual' ||
      clean.startsWith('/manual/') ||
      clean === '/help' ||
      clean.startsWith('/help/')
    ) {
      return true;
    }
    return false;
  };

  let viteServer: { close: () => Promise<void> } | null = null;
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : undefined,
        watch: hmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      const status = isKnownSpaRoute(req.path) ? 200 : 404;
      res.status(status).sendFile(path.join(distPath, 'index.html'));
    });
  }

  const revocationPosture = assessProductionRevocationPosture();
  if (!revocationPosture.compliant && revocationPosture.warning) {
    console.warn(
      JSON.stringify({
        event: 'auth_revocation_posture_warning',
        finding: 'AUD-P2-04',
        warning: revocationPosture.warning,
      }),
    );
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`GovShield AI Server listening on http://${HOST}:${PORT}`);
  });

  let shuttingDown = false;
  const gracefulShutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(JSON.stringify({ event: 'server_shutdown_initiated', signal }));
    const forceTimer = setTimeout(() => {
      console.error(JSON.stringify({ event: 'server_shutdown_forced_timeout', signal }));
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    server.close(async () => {
      await Promise.allSettled([
        viteServer ? viteServer.close() : Promise.resolve(),
        pgClientManager.close(),
        distributedRateLimiter.close(),
      ]);
      clearTimeout(forceTimer);
      console.log(JSON.stringify({ event: 'server_shutdown_complete', signal }));
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
