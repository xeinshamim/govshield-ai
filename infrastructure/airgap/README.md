# GovShield AI — Air-Gap Offline Bundle & Zero-Egress Proof Runbook

This directory implements **Profile B (Air-Gapped On-Premises)** supply-chain packaging and verification per `docs/adr/ADR-005-dual-deployment-profiles.md` and `security/PHASE6_HARDENING_BASELINE.md`.

## 1. Build & Sign Offline Bundle (Staging / Connected Build Host)

```bash
# Generate institutional offline signing keypair once (store private key in HSM / offline vault)
cosign generate-key-pair

# Build all local GovShield images first, then package & sign offline transfer bundle
COSIGN_KEY_PATH=./cosign.key \
GOVSHIELD_BUNDLE_VERSION=0.6.0 \
bash infrastructure/airgap/build-airgap-bundle.sh ./dist/airgap-bundle-0.6.0
```

## 2. Verify Bundle Inside Air-Gapped Environment (Zero Internet)

Transfer `./dist/airgap-bundle-0.6.0` and `cosign.pub` via approved physical media, then run:

```bash
COSIGN_PUB_PATH=./cosign.pub \
bash infrastructure/airgap/verify-airgap-bundle.sh ./dist/airgap-bundle-0.6.0
```

## 3. Load into Internal Registry & Deploy 3-Node HA Helm Chart

```bash
# Load verified tarballs into internal registry mirror (e.g., registry.govshield.local:5000)
for f in ./dist/airgap-bundle-0.6.0/images/*.tar; do
  docker load -i "$f"
done

# Deploy 3-Node HA chart with Profile B air-gapped overrides
helm upgrade --install govshield infrastructure/helm/govshield-platform \
  -n govshield-system --create-namespace \
  -f infrastructure/helm/govshield-platform/values.yaml \
  -f infrastructure/helm/govshield-platform/values-airgapped.yaml

# Run live cluster PodSecurity restricted + Zero-Egress NetworkPolicy proof
COSIGN_PUB_PATH=./cosign.pub \
bash infrastructure/airgap/verify-airgap-bundle.sh ./dist/airgap-bundle-0.6.0 \
  --verify-k8s-namespace govshield-system
```
