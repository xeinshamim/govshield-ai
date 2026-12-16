FROM golang:1.23-alpine@sha256:383395b794dffa5b53012a212365d40c8e37109a626ca30d6151c8348d380b5f AS builder
WORKDIR /src
COPY go.mod ./
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/govshield-ingest ./cmd/ingest

FROM alpine:3.21@sha256:bc21487101ae47172509130ee1092cc273a831968d64b617776d1f69c81e42ab AS runner
RUN addgroup -S -g 1001 govshield && adduser -S -u 1001 -G govshield govshield
WORKDIR /app
COPY --from=builder /out/govshield-ingest /app/govshield-ingest
USER govshield
EXPOSE 8081 9091
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:9091/healthz || wget --no-verbose --tries=1 --spider http://127.0.0.1:8081/healthz || exit 1
ENTRYPOINT ["/app/govshield-ingest"]
