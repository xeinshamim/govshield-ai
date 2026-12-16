# GovShield AI — Sovereign Cybersecurity Platform Root Makefile
# Unified verification, migration, build, and hygiene targets across Track A & Track B.

SHELL := /bin/bash
.PHONY: help lint build test test-subapps test-python test-go-ingest test-go-agent test-go-windows-agent verify-rules verify-scripts verify-json verify-release smoke-boot migrate dr-backup clean verify-all

help:
	@echo "GovShield AI — Available Targets:"
	@echo "  make lint                 - TypeScript strict check (tsc --noEmit) & Firestore rules ESLint"
	@echo "  make build                - Vite client bundle build"
	@echo "  make test                 - Run all 49 Node/TypeScript backend & security contract tests"
	@echo "  make test-subapps         - Run all 19 Console & Corporate Web Node contract/regression tests"
	@echo "  make test-python          - Run all 67 FastAPI/OIDC/NATS/DR Python unit tests (GOVSHIELD_TESTING=1)"
	@echo "  make test-go-ingest       - Run Go race tests & vet on services/ingest (requires Go 1.23+)"
	@echo "  make test-go-agent        - Run Go race tests & vet on agents/linux-endpoint (requires Go 1.23+)"
	@echo "  make test-go-windows-agent- Run Go race tests & vet on agents/windows-endpoint (requires Go 1.23+)"
	@echo "  make verify-scripts       - Run bash -n syntax validation across migration, DR, airgap & release scripts"
	@echo "  make verify-json          - Validate Keycloak realm and Grafana SLO dashboard JSON"
	@echo "  make verify-release       - Run sovereign production release pre-flight invariant checks"
	@echo "  make smoke-boot           - Native Node 22 ESM production boot smoke check (node server.ts)"
	@echo "  make migrate              - Apply reconciled PostgreSQL/TimescaleDB migrations (001-013)"
	@echo "  make verify-all           - Run all sandbox-safe verification gates"

lint:
	npm run lint
	npx eslint firestore.rules

build:
	npm run build

test:
	npm test

test-subapps:
	NODE_PATH=$(CURDIR)/node_modules node --experimental-default-type=module --test apps/console/tests/console-contracts.test.ts apps/corporate-web/tests/corporate-web.test.ts

test-python:
	python3 -m compileall -q services/api/app services/api/tests services/api/benchmarks
	PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v

test-go-ingest:
	cd services/ingest && go vet ./... && go test -race ./...

test-go-agent:
	cd agents/linux-endpoint && go vet ./... && go test -race ./...

test-go-windows-agent:
	cd agents/windows-endpoint && go vet ./... && go test -race ./...

verify-scripts:
	bash -n database/migrate.sh infrastructure/dr/backup-sovereign-state.sh infrastructure/dr/restore-sovereign-state.sh infrastructure/airgap/build-airgap-bundle.sh infrastructure/airgap/verify-airgap-bundle.sh infrastructure/pilots/onboard-pilot-tenant.sh infrastructure/scripts/verify-production-release.sh

verify-json:
	python3 -c 'import json, pathlib; [json.loads(pathlib.Path(p).read_text(encoding="utf-8")) for p in ("infrastructure/keycloak/govshield-realm.json", "infrastructure/monitoring/grafana-soc-slo-dashboard.json")]'

verify-release:
	bash infrastructure/scripts/verify-production-release.sh

smoke-boot:
	@set -euo pipefail; \
	NODE_ENV=production PORT=3099 GOVSHIELD_METRICS_SCRAPE_TOKEN="smoke-metrics-token-32-chars-minimum!!" GOVSHIELD_ATTESTATION_KEY="smoke-attestation-key-32-chars-minimum!!" node server.ts >/tmp/govshield-make-smoke.log 2>&1 & \
	PID=$$!; \
	trap "kill -TERM $$PID 2>/dev/null || true; wait $$PID 2>/dev/null || true; rm -f /tmp/govshield-make-smoke.log" EXIT; \
	for i in $$(seq 1 30); do curl -sSf http://127.0.0.1:3099/api/health >/dev/null 2>&1 && break; sleep 0.2; done; \
	test "$$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3099/api/health)" = "200"; \
	test "$$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3099/metrics)" = "401"; \
	test "$$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer smoke-metrics-token-32-chars-minimum!!" http://127.0.0.1:3099/metrics)" = "200"; \
	echo "Native Node 22 ESM smoke check PASSED"

migrate:
	./database/migrate.sh

verify-all: lint build test test-subapps test-python verify-scripts verify-json verify-release smoke-boot

clean:
	rm -rf dist
	$(MAKE) -C agents/linux-endpoint clean 2>/dev/null || true
