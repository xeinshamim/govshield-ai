# HashiCorp Vault Least-Privilege Policy — GovShield Core API & Console
# Grants read-only access to sovereign KV v2 secrets and Transit signing verification.

path "secret/data/govshield/platform/*" {
  capabilities = ["read"]
}

path "secret/metadata/govshield/platform/*" {
  capabilities = ["list", "read"]
}

path "transit/sign/govshield-worm-attestation" {
  capabilities = ["update"]
}

path "transit/verify/govshield-worm-attestation" {
  capabilities = ["update"]
}

path "database/creds/govshield-api-role" {
  capabilities = ["read"]
}
