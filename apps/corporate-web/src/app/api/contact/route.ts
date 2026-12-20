import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { NextRequest, NextResponse } from 'next/server';
import { contactSubmissionSchema } from '@/lib/contactSchema';
import { contactRateLimiter } from '@/lib/rateLimit';

function getClientIp(request: NextRequest): string {
  // Prefer proxy-appended right-most X-Forwarded-For hop (set by trusted ingress),
  // rather than blindly trusting client-injectable X-Real-IP headers.
  const trustCf = process.env.TRUST_CF_CONNECTING_IP === 'true';
  const cfIp = trustCf ? request.headers.get('cf-connecting-ip')?.trim() : undefined;
  if (cfIp) return cfIp;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim().length > 0) {
    const parts = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    const lastHop = parts[parts.length - 1];
    if (lastHop) {
      return lastHop;
    }
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return 'unknown';
}

function getAllowedHosts(request: NextRequest): Set<string> {
  const allowed = new Set<string>();
  const configuredOrigins = [
    process.env.PUBLIC_SITE_ORIGIN,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.APP_URL,
  ];
  for (const raw of configuredOrigins) {
    if (!raw?.trim()) continue;
    try {
      allowed.add(new URL(raw.trim()).host);
    } catch {
      // Ignore malformed env values
    }
  }
  if (request.nextUrl?.host) {
    allowed.add(request.nextUrl.host);
  }
  const hostHeader = request.headers.get('host')?.trim();
  if (hostHeader) {
    allowed.add(hostHeader);
  }
  return allowed;
}

export async function POST(request: NextRequest) {
  // 1. CSRF custom-header & same-origin check (never trust spoofable x-forwarded-host)
  if (request.headers.get('x-govshield-request') !== '1') {
    return NextResponse.json(
      { ok: false, error: 'Invalid request origin header.' },
      { status: 403 },
    );
  }

  const origin = request.headers.get('origin');
  const allowedHosts = getAllowedHosts(request);
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
        return NextResponse.json(
          { ok: false, error: 'Cross-origin form submissions are not permitted.' },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json({ ok: false, error: 'Malformed Origin header.' }, { status: 403 });
    }
  }

  // 2. Per-IP sliding-window rate limiter (5 requests per 15 min)
  const ip = getClientIp(request);
  const rate = contactRateLimiter.check(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Too many inquiries submitted recently. Please wait before trying again.',
        retryAfterSeconds: rate.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rate.retryAfterSec),
        },
      },
    );
  }

  // 3. Parse JSON body with size guard
  let rawBody: unknown;
  try {
    const rawText = await request.text();
    if (rawText.length > 65_536) {
      return NextResponse.json({ ok: false, error: 'Payload too large.' }, { status: 413 });
    }
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ ok: false, error: 'Malformed JSON request body.' }, { status: 400 });
  }

  // 4. Shared Zod validation
  const parsed = contactSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      {
        ok: false,
        error: 'Validation failed. Please review the highlighted fields.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const referenceId = `GS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  // 5. Anti-bot honeypot trap (benign 200 without sending email or logging PII)
  if (data.companyWebsite && data.companyWebsite.trim().length > 0) {
    return NextResponse.json({
      ok: true,
      referenceId,
      deliveryMode: 'accepted',
    });
  }

  // 6. Optional server-side SMTP dispatch (credentials stay strictly in process.env)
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

      console.info(
        JSON.stringify({
          event: 'contact_inquiry_dispatched',
          referenceId,
          engagementTrack: data.engagementTrack,
          locale: data.locale,
          deliveryMode: 'smtp',
          timestamp: new Date().toISOString(),
        }),
      );

      return NextResponse.json({
        ok: true,
        referenceId,
        deliveryMode: 'smtp',
      });
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : 'SMTP delivery error';
      console.error(
        JSON.stringify({
          event: 'contact_smtp_error',
          referenceId,
          reason,
          timestamp: new Date().toISOString(),
        }),
      );
      return NextResponse.json(
        {
          ok: false,
          error: 'Unable to deliver inquiry through mail relay right now. Please try again shortly.',
        },
        { status: 502 },
      );
    }
  }

  // MED-07: Fail closed in production when SMTP is unconfigured unless explicitly opted in
  const allowLogOnly =
    process.env.ALLOW_CONTACT_LOG_ONLY === 'true' ||
    process.env.GOVSHIELD_ALLOW_CONTACT_DEV_FALLBACK === 'true';
  if (process.env.NODE_ENV === 'production' && !allowLogOnly) {
    console.error(
      JSON.stringify({
        event: 'contact_smtp_unconfigured_production',
        referenceId,
        timestamp: new Date().toISOString(),
      }),
    );
    return NextResponse.json(
      {
        ok: false,
        error: 'Contact intake mail relay is not configured for production delivery.',
      },
      { status: 503 },
    );
  }

  // Non-SMTP validated intake acknowledgement (dev/preview or explicit opt-in; non-PII structured log)
  console.info(
    JSON.stringify({
      event: 'contact_inquiry_validated',
      referenceId,
      engagementTrack: data.engagementTrack,
      locale: data.locale,
      deliveryMode: 'validated_queue',
      timestamp: new Date().toISOString(),
    }),
  );

  return NextResponse.json({
    ok: true,
    referenceId,
    deliveryMode: 'validated_queue',
  });
}
