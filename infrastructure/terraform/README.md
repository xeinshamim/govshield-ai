# GovShield AI — Sovereign Infrastructure as Code (Terraform)

This directory defines sovereign on-premises Kubernetes provisioning for all **7 environments** (`dev`, `integration`, `sectest`, `staging`, `pilot`, `production`, `dr`):

- **`modules/network-isolation`**: Provisions `govshield-soc` and `govshield-dmz` namespaces with Pod Security Standards (`restricted`) and default-deny `NetworkPolicy` boundaries blocking Public DMZ access to Sovereign SOC pods.
- **`modules/sovereign-data-tier`**: Deploys the GovShield Helm chart atomically (`atomic = true`, `cleanup_on_fail = true`) paired with `values-${var.environment}.yaml`.
- **Zero Hardcoded Secrets**: All credentials are injected at runtime via Vault External Secrets Operator (`values-*.yaml`).

## Usage (CI / Staging Runner with `terraform` & `kubeconfig`)

```bash
cd infrastructure/terraform
terraform init -backend=false
terraform validate
terraform plan -var="environment=staging" -var="image_registry=registry.govshield.local:5000"
```
