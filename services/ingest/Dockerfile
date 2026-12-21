# Track A Go Telemetry Ingest Gateway — public mTLS ingest (:8081), isolated admin/metrics (:9091)
# Note (DEF-004): Generate & commit authentic go.sum via `go mod tidy && go mod verify` on a Go 1.23 runner.
FROM golang:1.23-alpine@sha256:383395b794dffa5b53012a212365d40c8e37109a626ca30d6151c8348d380b5f AS builder
WORKDIR /src
COPY go.mod go.sum* ./
RUN if [ -f go.sum ]; then go mod download && go mod verify; fi
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/govshield-ingest ./cmd/ingest

FROM alpine:3.21@sha256:bc21487101ae47172509130ee1092cc273a831968d64b617776d1f69c81e42ab AS runner
RUN apk add --no-cache ca-certificates \
    && addgroup -S -g 1001 govshield \
    && adduser -S -u 1001 -G govshield -H -s /sbin/nologin govshield
WORKDIR /app
COPY --from=builder /out/govshield-ingest /app/govshield-ingest
ENV GOVSHIELD_LISTEN_ADDR=":8081" \
    GOVSHIELD_ADMIN_LISTEN_ADDR=":9091"
USER 1001:1001
EXPOSE 8081 9091
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:9091/healthz || exit 1
ENTRYPOINT ["/app/govshield-ingest"]
