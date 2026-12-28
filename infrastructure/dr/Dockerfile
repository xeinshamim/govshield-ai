# ==============================================================================
# GovShield AI — Sovereign Disaster Recovery Tools Container (govshield/dr-tools)
# ==============================================================================
# Provides the hardened, non-root execution image referenced by:
#   infrastructure/helm/govshield-platform/templates/dr-backup-cronjob.yaml
#   infrastructure/helm/govshield-platform/values.yaml (drBackup.image)
#
# Base image digest matches the repository-verified alpine:3.21 digest pinned in
# services/ingest/Dockerfile.
# ==============================================================================
FROM alpine:3.21@sha256:bc21487101ae47172509130ee1092cc273a831968d64b617776d1f69c81e42ab

RUN apk add --no-cache \
      bash \
      ca-certificates \
      coreutils \
      curl \
      gzip \
      openssl \
      postgresql16-client \
      tar \
      age \
    && addgroup -g 10001 -S govshield \
    && adduser -u 10001 -S -G govshield -s /sbin/nologin govshield \
    && mkdir -p /opt/govshield/dr /var/backups/govshield \
    && chown 10001:10001 /var/backups/govshield

COPY --chmod=0555 backup-sovereign-state.sh /opt/govshield/dr/backup-sovereign-state.sh
COPY --chmod=0555 restore-sovereign-state.sh /opt/govshield/dr/restore-sovereign-state.sh

WORKDIR /opt/govshield/dr
USER 10001:10001

HEALTHCHECK --interval=60s --timeout=5s --start-period=5s --retries=3 \
  CMD command -v psql >/dev/null && command -v pg_dump >/dev/null && command -v age >/dev/null && test -x /opt/govshield/dr/backup-sovereign-state.sh

ENTRYPOINT ["/bin/bash"]
CMD ["/opt/govshield/dr/backup-sovereign-state.sh", "/var/backups/govshield"]
