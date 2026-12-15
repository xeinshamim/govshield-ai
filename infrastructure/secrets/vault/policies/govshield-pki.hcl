# HashiCorp Vault Internal mTLS PKI Policy — Go Ingest Gateway & Linux Endpoint Agents
# Restricts certificate issuance strictly to internal *.govshield.local / agent SANs.

path "pki_govshield/issue/endpoint-agent" {
  capabilities = ["create", "update"]
}

path "pki_govshield/cert/ca" {
  capabilities = ["read"]
}

path "pki_govshield/crl" {
  capabilities = ["read"]
}
