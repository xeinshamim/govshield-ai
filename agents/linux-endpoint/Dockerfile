# Multi-stage build compiling CO-RE eBPF bytecode, libbpf C bridge, and Go endpoint agent binary
FROM golang:1.23-bookworm@sha256:167053a2bb901972bf2c1611f8f52c44d5fe7e762e5cab213708d82c421614db AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    clang \
    llvm \
    gcc \
    libbpf-dev \
    libelf-dev \
    zlib1g-dev \
    linux-libc-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY go.mod ./
RUN go mod download || true
COPY . .

# 1. Build CO-RE eBPF kernel tracepoint object
RUN UNAME_M=$(uname -m) && \
    ARCH=$(echo "${UNAME_M}" | sed 's/x86_64/x86/;s/aarch64/arm64/') && \
    clang -O2 -g -target bpf -D__TARGET_ARCH_${ARCH} \
      -I/usr/include -I/usr/include/${UNAME_M}-linux-gnu \
      -c bpf/govshield_sensor.bpf.c -o govshield_sensor.bpf.o

# 2. Build hardened libbpf userspace ring-buffer bridge
RUN gcc -O2 -Wall -Wextra -Werror -D_FORTIFY_SOURCE=2 -fstack-protector-strong \
    bpf/govshield_ebpf_bridge.c -o /out/govshield-ebpf-bridge -lbpf -lelf -lz

# 3. Build zero-dependency Go endpoint supervisor agent
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/govshield-agent ./cmd/agent

FROM debian:bookworm-slim@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    libbpf1 \
    libelf1 \
    zlib1g \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 1001 --home /nonexistent --shell /usr/sbin/nologin govshield

WORKDIR /app
COPY --from=builder /out/govshield-agent /usr/local/bin/govshield-agent
COPY --from=builder /out/govshield-ebpf-bridge /usr/local/bin/govshield-ebpf-bridge
COPY --from=builder /src/govshield_sensor.bpf.o /app/govshield_sensor.bpf.o

USER 1001:1001
ENV GOVSHIELD_EBPF_OBJECT="/app/govshield_sensor.bpf.o"
ENV GOVSHIELD_EBPF_BRIDGE="/usr/local/bin/govshield-ebpf-bridge"
ENTRYPOINT ["/usr/local/bin/govshield-agent"]
