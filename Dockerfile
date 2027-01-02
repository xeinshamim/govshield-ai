# ==============================================================================
# GovShield AI - Sovereign National Cybersecurity Platform Production Dockerfile
# ==============================================================================

# Stage 1: Build frontend assets and TypeScript bundles
FROM node:22-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

COPY . .
RUN npm run build

# Stage 2: Production Runtime (Track B Hybrid Hub — immutable /app, writable GOVSHIELD_DATA_DIR)
FROM node:22-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS runner
WORKDIR /app
ARG GOVSHIELD_ENABLE_PYSIGMA=0
ENV NODE_ENV=production
ENV PORT=3000
ENV GOVSHIELD_DATA_DIR=/var/lib/govshield

RUN groupadd -g 10001 govshield && \
    useradd -u 10001 -g govshield -m -s /usr/sbin/nologin govshield && \
    mkdir -p /var/lib/govshield && \
    chown 10001:10001 /var/lib/govshield && \
    chmod 0700 /var/lib/govshield

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./
COPY --from=builder /app/src/server ./src/server
COPY --from=builder /app/src/shared ./src/shared
COPY --from=builder /app/src/localization ./src/localization
RUN rm -rf /app/src/server/__tests__
COPY --from=builder /app/services/pysigma_worker ./services/pysigma_worker
COPY --from=builder /app/firebase-applet-config.json ./firebase-applet-config.json
COPY --from=builder /app/docs ./docs
COPY --from=builder /app/README.md /app/ARCHITECTURE.md /app/SECURITY.md /app/DEPLOYMENT.md /app/PROJECT_STATUS.md ./

# Optional isolated pySigma virtualenv (LGPL-3.0 subprocess boundary).
# Default GOVSHIELD_ENABLE_PYSIGMA=0 keeps runtime minimal; transpilationService fails closed
# with `pysigma-runtime-unavailable` when /opt/pysigma-venv is absent.
RUN if [ "${GOVSHIELD_ENABLE_PYSIGMA}" = "1" ]; then \
      apt-get update && apt-get install -y --no-install-recommends python3 python3-venv && \
      python3 -m venv /opt/pysigma-venv && \
      /opt/pysigma-venv/bin/pip install --no-cache-dir -r /app/services/pysigma_worker/requirements-pysigma.txt && \
      chown -R 10001:10001 /opt/pysigma-venv && \
      rm -rf /var/lib/apt/lists/*; \
    fi

USER 10001:10001

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

CMD ["node", "server.ts"]
