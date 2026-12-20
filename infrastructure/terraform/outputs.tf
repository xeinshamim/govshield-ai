output "sovereign_namespace" {
  description = "Provisioned privileged SOC namespace with Pod Security Standards restricted enforcement"
  value       = module.network_isolation.sovereign_namespace
}

output "public_dmz_namespace" {
  description = "Provisioned isolated public DMZ namespace"
  value       = module.network_isolation.public_dmz_namespace
}

output "helm_release_name" {
  description = "Deployed GovShield Helm release identifier"
  value       = module.sovereign_data_tier.helm_release_name
}
