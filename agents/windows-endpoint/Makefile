# GovShield Windows Endpoint Telemetry Collector (ADR-009 Phase 2B)
GO ?= go
BINARY_AMD64 := govshield-windows-agent-amd64.exe
BINARY_ARM64 := govshield-windows-agent-arm64.exe
CHECKSUM_FILE := SHA256SUMS

.PHONY: test build build-all provenance clean

test:
	$(GO) vet ./...
	$(GO) test -race ./...

build:
	CGO_ENABLED=0 GOOS=windows GOARCH=amd64 $(GO) build -trimpath -ldflags="-s -w" -o $(BINARY_AMD64) ./cmd/agent

build-all: build
	CGO_ENABLED=0 GOOS=windows GOARCH=arm64 $(GO) build -trimpath -ldflags="-s -w" -o $(BINARY_ARM64) ./cmd/agent

provenance: build-all
	sha256sum $(BINARY_AMD64) $(BINARY_ARM64) > $(CHECKSUM_FILE)

clean:
	rm -f $(BINARY_AMD64) $(BINARY_ARM64) $(CHECKSUM_FILE)
