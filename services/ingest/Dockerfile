FROM golang:1.23-alpine AS builder
WORKDIR /src
COPY go.mod ./
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/govshield-ingest ./cmd/ingest

FROM alpine:3.21 AS runner
RUN addgroup -S -g 1001 govshield && adduser -S -u 1001 -G govshield govshield
WORKDIR /app
COPY --from=builder /out/govshield-ingest /app/govshield-ingest
USER govshield
EXPOSE 8081
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:8081/healthz || exit 1
ENTRYPOINT ["/app/govshield-ingest"]
