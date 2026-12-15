# GovShield AI — Troubleshooting Guide

Common failure modes, diagnostic steps, error codes, and resolution recipes for GovShield AI developers and operators.

---

## 1. Port Conflicts (Port 3000 or 3001 Already in Use)

### Symptoms
`Error: listen EADDRINUSE: address already in use :::3000`

### Diagnostic & Fix
1. Identify the running process bound to the port:
   ```bash
   lsof -i :3000
   # or
   netstat -nlp | grep :3000
   ```
2. In the AI Studio container environment, dev server management is automated. If needed, restart using the approved dev server restart tool or restart the shell process.
3. For local machines:
   ```bash
   kill -9 $(lsof -t -i :3000)
   npm run dev
   ```

---

## 2. Invalid or Expired OIDC / JWT Token

### Symptoms
HTTP 401 Unauthorized: `{"error": "invalid_token", "detail": "Signature verification failed"}`

### Diagnostic & Fix
1. Inspect the incoming Authorization header:
   ```bash
   curl -v -H "Authorization: Bearer <token>" http://localhost:8000/v1/auth/verify
   ```
2. Verify system clock synchronization: if the server clock drifts more than 60 seconds from Keycloak, JWT `iat` and `exp` validation will fail.
   ```bash
   chronyc tracking
   # or
   timedatectl
   ```
3. Re-authenticate via the Sovereign Auth Gate to obtain a fresh verified session.

---

## 3. Database Connection Timeouts (PostgreSQL / TimescaleDB)

### Symptoms
`FATAL: remaining connection slots are reserved for non-replication superuser connections` or `ConnectionRefusedError: [Errno 111]`

### Diagnostic & Fix
1. Check database container status:
   ```bash
   docker ps | grep postgres
   ```
2. Check database connection pool utilization:
   ```sql
   SELECT count(*), state FROM pg_stat_activity GROUP BY state;
   ```
3. Increase `max_connections` in `postgresql.conf` or configure PgBouncer connection pooling for high-concurrency ingestion.

---

## 4. Rate Limiter Triggered (HTTP 429)

### Symptoms
Contact form returns `HTTP 429 Too Many Requests` with header `Retry-After: 3600`.

### Diagnostic & Fix
1. The sliding window rate limiter permits 5 requests per IP address per 1-hour window.
2. In automated testing environments, test suites instantiate dedicated mock or in-memory limiter instances so they do not exhaust the production sliding window.
3. To clear the in-memory rate limiter during local manual testing, restart the server.
