# GovShield Linux Endpoint Agent + CO-RE eBPF Sensor Build Targets
UNAME_M := $(shell uname -m)
ARCH := $(shell echo $(UNAME_M) | sed 's/x86_64/x86/;s/aarch64/arm64/')
MULTIARCH := $(UNAME_M)-linux-gnu
CLANG ?= clang
CC ?= gcc
GO ?= go

BPF_OBJ := govshield_sensor.bpf.o
BRIDGE_BIN := govshield-ebpf-bridge
AGENT_BIN := govshield-agent
CHECKSUM_FILE := SHA256SUMS
PROVENANCE_FILE := .build-provenance.json

.PHONY: all bpf bridge agent provenance test clean docker

all: bpf bridge agent provenance

bpf: bpf/govshield_sensor.bpf.c
	$(CLANG) -O2 -g -target bpf -D__TARGET_ARCH_$(ARCH) \
		-I/usr/include -I/usr/include/$(MULTIARCH) -c $< -o $(BPF_OBJ)

bridge: bpf/govshield_ebpf_bridge.c
	$(CC) -O2 -Wall -Wextra -Werror -D_FORTIFY_SOURCE=2 -fstack-protector-strong \
		$< -o $(BRIDGE_BIN) -lbpf -lelf -lz

agent:
	CGO_ENABLED=0 $(GO) build -trimpath -ldflags="-s -w" -o $(AGENT_BIN) ./cmd/agent

provenance:
	sha256sum $(BPF_OBJ) $(BRIDGE_BIN) $(AGENT_BIN) > $(CHECKSUM_FILE)
	printf '{"arch":"%s","kernel_headers":"%s","clang":"%s","go":"%s","built_at":"%s"}\n' \
		"$(UNAME_M)" "$(shell uname -r)" "$(shell $(CLANG) --version | head -n1)" "$(shell $(GO) version)" "$(shell date -u +%Y-%m-%dT%H:%M:%SZ)" > $(PROVENANCE_FILE)

test:
	$(GO) vet ./...
	$(GO) test -race ./...

docker:
	docker build -t govshield/linux-endpoint:0.2.0 .

clean:
	rm -f $(BPF_OBJ) $(BRIDGE_BIN) $(AGENT_BIN) $(CHECKSUM_FILE) $(PROVENANCE_FILE)

