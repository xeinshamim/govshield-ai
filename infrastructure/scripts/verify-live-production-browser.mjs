#!/usr/bin/env node
/**
 * GovShield AI — Zero-Dependency Live Production Server & Headless Chromium Verification Gate
 *
 * 1. Boots the real production server (`NODE_ENV=production node server.ts`) on an ephemeral port.
 * 2. Verifies HTTP health, security headers, RFC 9116 security.txt, real 404s, authenticated /metrics,
 *    and fail-closed 401 enforcement across privileged /api/v1/* routes.
 * 3. Drives a real Chromium headless binary over Chrome DevTools Protocol (native Node 22 WebSocket)
 *    across 5 viewports (320, 375, 768, 1024, 1440) and Dark/Light themes on /en, /bn, /docs, /command, /console:
 *    - Zero uncaught JS exceptions
 *    - Pre-paint data-theme parity (govshield_theme_mode)
 *    - Zero unintended horizontal overflow (scrollWidth <= clientWidth + 1)
 *    - Visible <main> landmark
 *    - Computed mobile input font-size >= 16px (iOS Safari anti-auto-zoom verification)
 *    - Mobile drawer role="dialog" aria-modal="true" open + Escape dismissal
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '../..');
const REQUIRE_BROWSER = process.argv.includes('--require-browser');
const METRICS_TOKEN = 'verify-prod-metrics-token-minimum-32-chars-ok';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

function findChromiumBinary() {
  const candidates = [
    process.env.GOVSHIELD_CHROMIUM_BIN,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      if (fs.existsSync(bin) && fs.statSync(bin).isFile()) {
        return bin;
      }
    } catch {
      // continue
    }
  }
  return null;
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        } else {
          resolve(msg.result);
        }
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method) || [];
        for (const fn of handlers) fn(msg.params || {});
      }
    });
  }

  on(method, fn) {
    const list = this.listeners.get(method) || [];
    list.push(fn);
    this.listeners.set(method, list);
  }

  off(method, fn) {
    const list = this.listeners.get(method);
    if (!list) return;
    this.listeners.set(
      method,
      list.filter((entry) => entry !== fn),
    );
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout calling ${method}`));
        }
      }, 20000);
      this.pending.set(id, {
        resolve: (res) => {
          clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

async function startProductionServer(port) {
  const serverLogs = [];
  const child = spawn(process.execPath, ['server.ts'], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK: 'true',
      GOVSHIELD_ALLOW_LOCAL_JSON_STORE: 'true',
      GOVSHIELD_ATTESTATION_KEY: 'verify-prod-attestation-key-minimum-32-chars-ok',
      GOVSHIELD_METRICS_SCRAPE_TOKEN: METRICS_TOKEN,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (chunk) => serverLogs.push(chunk.toString()));
  child.stderr.on('data', (chunk) => serverLogs.push(chunk.toString()));

  const baseUrl = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 75; i++) {
    if (child.exitCode !== null) {
      throw new Error(`Production server exited early (${child.exitCode}):\n${serverLogs.join('')}`);
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status === 200) {
        return { child, baseUrl };
      }
    } catch {
      // wait for bind
    }
    await sleep(200);
  }
  child.kill('SIGTERM');
  throw new Error(`Timed out waiting for production server on ${baseUrl}:\n${serverLogs.join('')}`);
}

async function verifyHttpSecurityGates(baseUrl) {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  if (healthRes.status !== 200) {
    throw new Error(`GET /api/health returned ${healthRes.status}, expected 200`);
  }
  const xcto = healthRes.headers.get('x-content-type-options');
  const csp = healthRes.headers.get('content-security-policy');
  const refPol = healthRes.headers.get('referrer-policy');
  if (xcto !== 'nosniff') throw new Error(`Missing/invalid x-content-type-options header: ${xcto}`);
  if (!csp) throw new Error('Missing content-security-policy header on /api/health');
  if (!refPol) throw new Error('Missing referrer-policy header on /api/health');

  const metricsUnauth = await fetch(`${baseUrl}/metrics`);
  if (metricsUnauth.status !== 401) {
    throw new Error(`GET /metrics without auth returned ${metricsUnauth.status}, expected 401`);
  }
  const metricsAuth = await fetch(`${baseUrl}/metrics`, {
    headers: { Authorization: `Bearer ${METRICS_TOKEN}` },
  });
  if (metricsAuth.status !== 200) {
    throw new Error(`GET /metrics with bearer token returned ${metricsAuth.status}, expected 200`);
  }

  const protectedPaths = [
    '/api/v1/siem/alerts',
    '/api/v1/ai/kill-switch/status',
    '/api/v1/governance/policies',
    '/api/v1/governance/risks',
    '/api/v1/devices',
    '/api/v1/assurance/overview',
    '/api/v1/benchmarks/tenant/overview',
    '/api/v1/transpiler/targets',
  ];
  for (const p of protectedPaths) {
    const res = await fetch(`${baseUrl}${p}`);
    if (res.status !== 401) {
      throw new Error(`Protected endpoint ${p} returned ${res.status}, expected 401 fail-closed`);
    }
  }

  const protectedPostPaths = [
    '/api/v1/soar/dry-run',
    '/api/v1/soar/evaluate-execution',
    '/api/v1/vulnerabilities/score-risk',
    '/api/v1/ai/kill-switch/activate',
    '/api/v1/transpiler/artifacts/probe-id/deploy',
  ];
  for (const p of protectedPostPaths) {
    const res = await fetch(`${baseUrl}${p}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (res.status !== 401 && res.status !== 503) {
      throw new Error(`Protected POST endpoint ${p} returned ${res.status}, expected fail-closed 401 or 503`);
    }
  }

  for (const htmlRoute of ['/en', '/bn', '/command', '/console']) {
    const htmlRes = await fetch(`${baseUrl}${htmlRoute}`);
    if (htmlRes.status !== 200) {
      throw new Error(`HTML route ${htmlRoute} returned ${htmlRes.status}, expected 200`);
    }
    const htmlCsp = htmlRes.headers.get('content-security-policy');
    const htmlXcto = htmlRes.headers.get('x-content-type-options');
    const htmlPerm = htmlRes.headers.get('permissions-policy');
    if (!htmlCsp || htmlXcto !== 'nosniff' || !htmlPerm) {
      throw new Error(
        `Missing security headers on ${htmlRoute}: csp=${Boolean(htmlCsp)}, xcto=${htmlXcto}, permissions=${Boolean(htmlPerm)}`,
      );
    }
  }

  const secTxt = await fetch(`${baseUrl}/.well-known/security.txt`);
  if (secTxt.status !== 200) {
    throw new Error(`GET /.well-known/security.txt returned ${secTxt.status}, expected 200`);
  }

  const notFound = await fetch(`${baseUrl}/__nonexistent_route_404_probe__`);
  if (notFound.status !== 404) {
    throw new Error(`Unknown route returned ${notFound.status}, expected real HTTP 404`);
  }

  console.log('[PASS] Live Production HTTP, Portal Security Headers, Authenticated /metrics & Fail-Closed GET/POST 401 Gates');
}

async function launchChromium(binaryPath) {
  const args = [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-software-rasterizer',
    '--remote-debugging-port=0',
    'about:blank',
  ];
  const proc = spawn(binaryPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let wsUrl = null;
  let stderrBuf = '';

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chromium DevTools endpoint:\n${stderrBuf}`));
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
      const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match && !wsUrl) {
        wsUrl = match[1];
        clearTimeout(timeout);
        resolve();
      }
    });
    proc.on('exit', (code) => {
      if (!wsUrl) {
        clearTimeout(timeout);
        reject(new Error(`Chromium exited early (${code}):\n${stderrBuf}`));
      }
    });
  });

  return { proc, wsUrl };
}

async function runBrowserChecks(baseUrl, chromiumBin) {
  const { proc, wsUrl } = await launchChromium(chromiumBin);
  const cdp = new CdpClient(wsUrl);
  const exceptions = [];

  try {
    await cdp.connect();
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('DOM.enable', {}, sessionId);

    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params?.exceptionDetails?.exception?.description ||
        params?.exceptionDetails?.text ||
        'Unknown JS exception';
      exceptions.push(desc);
    });

    const evalJs = async (expression) => {
      const res = await cdp.send(
        'Runtime.evaluate',
        { expression, returnByValue: true, awaitPromise: true },
        sessionId,
      );
      if (res.exceptionDetails) {
        throw new Error(`Page eval error: ${res.exceptionDetails.text}`);
      }
      return res.result?.value;
    };

    const navigateAndCheck = async ({ route, width, height, theme }) => {
      exceptions.length = 0;
      const scriptRes = await cdp.send(
        'Page.addScriptToEvaluateOnNewDocument',
        {
          source: `try { window.localStorage.setItem('govshield_theme_mode', ${JSON.stringify(theme)}); } catch (e) {}`,
        },
        sessionId,
      );

      await cdp.send(
        'Emulation.setDeviceMetricsOverride',
        {
          width,
          height,
          deviceScaleFactor: width < 768 ? 2 : 1,
          mobile: width < 768,
        },
        sessionId,
      );

      let onLoad;
      const loadDone = new Promise((resolve) => {
        const timer = setTimeout(() => {
          cdp.off('Page.loadEventFired', onLoad);
          resolve();
        }, 10000);
        onLoad = () => {
          clearTimeout(timer);
          cdp.off('Page.loadEventFired', onLoad);
          resolve();
        };
        cdp.on('Page.loadEventFired', onLoad);
      });

      await cdp.send('Page.navigate', { url: `${baseUrl}${route}` }, sessionId);
      await loadDone;
      // Allow React hydration & lazy route chunks to render <main> on slower CI runners
      for (let attempt = 0; attempt < 25; attempt++) {
        const ready = await evalJs(`(() => {
          const main = document.querySelector('main, [role="main"]');
          return Boolean(main && main.getBoundingClientRect().height > 0 && document.documentElement.getAttribute('data-theme'));
        })()`).catch(() => false);
        if (ready) break;
        await sleep(200);
      }
      await sleep(250);

      await cdp.send(
        'Page.removeScriptToEvaluateOnNewDocument',
        { identifier: scriptRes.identifier },
        sessionId,
      );

      const metrics = await evalJs(`(() => {
        const html = document.documentElement;
        const main = document.querySelector('main, [role="main"]');
        const smallInputs = [];
        if (window.innerWidth <= 767) {
          const fields = document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"]), select, textarea');
          for (const el of fields) {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              const fs = parseFloat(getComputedStyle(el).fontSize);
              if (fs < 16) {
                smallInputs.push({ tag: el.tagName, name: el.getAttribute('name') || el.getAttribute('aria-label') || '', fontSize: fs });
              }
            }
          }
        }
        return {
          theme: html.getAttribute('data-theme'),
          scrollWidth: html.scrollWidth,
          clientWidth: html.clientWidth,
          hasMain: Boolean(main && main.getBoundingClientRect().height > 0),
          smallInputs,
        };
      })()`);

      if (exceptions.length > 0) {
        throw new Error(
          `Uncaught JS exception on ${route} [${theme} ${width}x${height}]: ${exceptions.join(' | ')}`,
        );
      }
      if (metrics.theme !== theme) {
        throw new Error(
          `Theme mismatch on ${route} [${width}x${height}]: expected data-theme="${theme}", got "${metrics.theme}"`,
        );
      }
      if (metrics.scrollWidth > metrics.clientWidth + 1) {
        throw new Error(
          `Horizontal overflow on ${route} [${theme} ${width}x${height}]: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
        );
      }
      if (!metrics.hasMain) {
        throw new Error(`Missing visible <main> landmark on ${route} [${theme} ${width}x${height}]`);
      }
      if (metrics.smallInputs.length > 0) {
        throw new Error(
          `iOS auto-zoom risk on ${route} [${width}x${height}]: inputs < 16px: ${JSON.stringify(metrics.smallInputs)}`,
        );
      }
    };

    const viewports = [
      { width: 320, height: 568 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1024, height: 1366 },
      { width: 1440, height: 900 },
    ];
    const routes = ['/en', '/bn', '/docs', '/command', '/console'];

    let checkCount = 0;
    for (const vp of viewports) {
      for (const route of routes) {
        await navigateAndCheck({ route, width: vp.width, height: vp.height, theme: 'dark' });
        checkCount++;
      }
    }
    for (const vp of [
      { width: 375, height: 812 },
      { width: 1440, height: 900 },
    ]) {
      for (const route of ['/en', '/docs', '/command', '/console']) {
        await navigateAndCheck({ route, width: vp.width, height: vp.height, theme: 'light' });
        checkCount++;
      }
    }

    // Interactive mobile drawer focus-trap + Escape verification at 375x812 on /en
    await navigateAndCheck({ route: '/en', width: 375, height: 812, theme: 'dark' });
    const opened = await evalJs(`(() => {
      const btn = document.querySelector('button[aria-controls="mobile-site-nav"]');
      if (!btn) return { ok: false, reason: 'missing trigger button' };
      btn.click();
      return { ok: true };
    })()`);
    if (!opened.ok) {
      throw new Error(`Mobile drawer trigger failure on /en: ${opened.reason}`);
    }
    await sleep(250);
    const drawerState = await evalJs(`(() => {
      const el = document.querySelector('#mobile-site-nav[role="dialog"][aria-modal="true"]');
      return { visible: Boolean(el && el.getBoundingClientRect().height > 0) };
    })()`);
    if (!drawerState.visible) {
      throw new Error('Mobile drawer #mobile-site-nav[role="dialog"][aria-modal="true"] did not open');
    }

    await cdp.send(
      'Input.dispatchKeyEvent',
      { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
      sessionId,
    );
    await cdp.send(
      'Input.dispatchKeyEvent',
      { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
      sessionId,
    );
    await sleep(250);
    const closedState = await evalJs(`(() => {
      const el = document.querySelector('#mobile-site-nav');
      return { stillVisible: Boolean(el && el.getBoundingClientRect().height > 0) };
    })()`);
    if (closedState.stillVisible) {
      throw new Error('Mobile drawer #mobile-site-nav did not dismiss on Escape key');
    }

    // Live WCAG 2.2 AA DOM accessibility, secret hygiene, Bengali optical typography & Console Auth Gate checks
    const a11yRoutes = ['/en', '/bn', '/docs', '/command', '/console'];
    let a11yAuditedRoutes = 0;
    for (const route of a11yRoutes) {
      await navigateAndCheck({ route, width: 1440, height: 900, theme: 'dark' });
      const audit = await evalJs(`(() => {
        const html = document.documentElement;
        const lang = (html.getAttribute('lang') || '').trim();
        const title = (document.title || '').trim();
        const unlabeledControls = [];
        for (const el of document.querySelectorAll('button, a[href]')) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const style = getComputedStyle(el);
          if (style.visibility === 'hidden' || style.display === 'none') continue;
          const accessibleName = (
            el.getAttribute('aria-label') ||
            el.getAttribute('title') ||
            el.textContent ||
            ''
          ).trim();
          const hasLabelledBy = Boolean(el.getAttribute('aria-labelledby'));
          if (!accessibleName && !hasLabelledBy) {
            unlabeledControls.push({ tag: el.tagName, className: String(el.className || '').slice(0, 60) });
          }
        }
        const imagesWithoutAlt = [];
        for (const img of document.querySelectorAll('img')) {
          const rect = img.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (!img.hasAttribute('alt')) {
            imagesWithoutAlt.push(img.getAttribute('src') || 'unknown-img');
          }
        }
        const storageDump = [
          ...Object.keys(localStorage).map((k) => k + '=' + localStorage.getItem(k)),
          ...Object.keys(sessionStorage).map((k) => k + '=' + sessionStorage.getItem(k)),
        ].join('\\n');
        const secretLeak = /BEGIN (RSA |EC |)PRIVATE KEY|GOVSHIELD_ATTESTATION_KEY|verify-prod-attestation-key|verify-prod-metrics-token/i.test(
          storageDump + '\\n' + (document.body.innerText || ''),
        );
        let bnSmallButtons = 0;
        if (lang === 'bn') {
          for (const btn of document.querySelectorAll('button')) {
            const rect = btn.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const cs = getComputedStyle(btn);
            const fs = parseFloat(cs.fontSize);
            if (fs < 11.9) bnSmallButtons++;
          }
        }
        const thMissingScope = [];
        for (const th of document.querySelectorAll('th')) {
          const rect = th.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) continue;
          if (!th.getAttribute('scope')) {
            thMissingScope.push((th.textContent || '').trim().slice(0, 40));
          }
        }
        const rootStyle = getComputedStyle(html);
        const missingTokens = [
          '--accent-primary-fg',
          '--status-success-fg',
          '--status-warning-fg',
          '--status-danger-fg',
        ].filter((tok) => !rootStyle.getPropertyValue(tok).trim());
        const bodyText = (document.body.innerText || '').toLowerCase();
        const hasAuthPrompt = /sign in|authenticate|sovereign|login|access|identity|google|email/i.test(bodyText);
        return {
          lang,
          title,
          unlabeledControls,
          imagesWithoutAlt,
          thMissingScope,
          missingTokens,
          secretLeak,
          bnSmallButtons,
          hasAuthPrompt,
        };
      })()`);

      if (!audit.title) {
        throw new Error(`Missing document <title> on ${route}`);
      }
      if (route === '/bn' && audit.lang !== 'bn') {
        throw new Error(`Expected <html lang="bn"> on /bn, got "${audit.lang}"`);
      }
      if (route !== '/bn' && !audit.lang) {
        throw new Error(`Missing <html lang> attribute on ${route}`);
      }
      if (audit.unlabeledControls.length > 0) {
        throw new Error(
          `WCAG 4.1.2 violation on ${route}: unlabeled visible controls: ${JSON.stringify(audit.unlabeledControls.slice(0, 5))}`,
        );
      }
      if (audit.imagesWithoutAlt.length > 0) {
        throw new Error(
          `WCAG 1.1.1 violation on ${route}: visible <img> missing alt attribute: ${JSON.stringify(audit.imagesWithoutAlt.slice(0, 5))}`,
        );
      }
      if (audit.thMissingScope.length > 0) {
        throw new Error(
          `WCAG 1.3.1 violation on ${route}: visible <th> missing scope attribute: ${JSON.stringify(audit.thMissingScope.slice(0, 5))}`,
        );
      }
      if (audit.missingTokens.length > 0) {
        throw new Error(
          `UI-DS-01 violation on ${route}: unresolved WCAG foreground CSS tokens: ${JSON.stringify(audit.missingTokens)}`,
        );
      }
      if (audit.secretLeak) {
        throw new Error(`Secret/credential exposure detected in live browser DOM/storage on ${route}`);
      }
      if (route === '/bn' && audit.bnSmallButtons > 0) {
        throw new Error(`UI-UX-01 Bengali legibility violation on /bn: ${audit.bnSmallButtons} buttons < 12px`);
      }
      if (route === '/console' && !audit.hasAuthPrompt) {
        throw new Error('Unauthenticated /console did not render an authentication gate prompt');
      }
      a11yAuditedRoutes++;
    }

    // Keyboard Tab focus progression check on /en
    await navigateAndCheck({ route: '/en', width: 1440, height: 900, theme: 'dark' });
    await cdp.send(
      'Input.dispatchKeyEvent',
      { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
      sessionId,
    );
    await cdp.send(
      'Input.dispatchKeyEvent',
      { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
      sessionId,
    );
    await sleep(100);
    const activeEl = await evalJs(`(() => {
      const el = document.activeElement;
      return { tag: el ? el.tagName : 'NONE', isBody: el === document.body };
    })()`);
    if (activeEl.isBody || activeEl.tag === 'NONE') {
      throw new Error(`Keyboard Tab navigation on /en did not move focus to an interactive element (active=${activeEl.tag})`);
    }

    console.log(
      `[PASS] Real Headless Chromium Verification (${checkCount} viewport/route/theme renders + ${a11yAuditedRoutes} live WCAG 2.2 AA/Bengali/security DOM audits + keyboard Tab & mobile dialog Escape tests — 0 overflow, 0 JS exceptions, 0 a11y/secret violations)`,
    );
  } finally {
    cdp.close();
    proc.kill('SIGTERM');
    await sleep(150);
    if (proc.exitCode === null) proc.kill('SIGKILL');
  }
}

async function main() {
  if (!fs.existsSync(path.join(ROOT_DIR, 'dist/index.html'))) {
    throw new Error('dist/index.html not found — run `npm run build` before live production verification.');
  }

  const port = Number(process.env.GOVSHIELD_VERIFY_PORT || (await getFreePort()));
  const { child, baseUrl } = await startProductionServer(port);

  try {
    await verifyHttpSecurityGates(baseUrl);
    const chromiumBin = findChromiumBinary();
    if (!chromiumBin) {
      if (REQUIRE_BROWSER) {
        throw new Error('No Chromium binary found on host and --require-browser was set.');
      }
      console.log('[SKIP] Chromium binary not found on host; HTTP production smoke passed.');
    } else {
      await runBrowserChecks(baseUrl, chromiumBin);
    }
  } finally {
    child.kill('SIGTERM');
    await sleep(150);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(`[FAIL] ${err.message}`);
  process.exit(1);
});
