# Track A Sovereign Control Plane image — runs both:
#   1. govshield-api        (default CMD: uvicorn app.main:app on :8000)
#   2. govshield-correlator (Helm override: python -m app.workers.correlator_main on :9092)
FROM python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build
COPY requirements.txt .
RUN pip install --no-cache-dir --disable-pip-version-check --prefix=/install -r requirements.txt

FROM python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS runner

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN groupadd --system --gid 1001 govshield \
    && useradd --system --uid 1001 --gid govshield --home /nonexistent --shell /usr/sbin/nologin govshield

WORKDIR /app
COPY --from=builder /install /usr/local
# Keep Python source and Sigma detection rules root-owned (read-only to UID 1001; K8s enforces readOnlyRootFilesystem: true)
COPY app ./app
COPY rules ./rules

USER 1001:1001
EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import sys, urllib.request; r = urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=3); sys.exit(0 if r.status == 200 else 1)" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
