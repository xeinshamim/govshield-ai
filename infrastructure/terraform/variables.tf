variable "environment" {
  description = "Target deployment tier (dev, integration, sectest, staging, pilot, production, dr)"
  type        = string

  validation {
    condition     = contains(["dev", "integration", "sectest", "staging", "pilot", "production", "dr"], var.environment)
    error_message = "environment must be one of: dev, integration, sectest, staging, pilot, production, dr."
  }
}

variable "sovereign_namespace" {
  description = "Privileged Kubernetes namespace for GovShield SOC Control Plane, Ingest, and Data Core"
  type        = string
  default     = "govshield-soc"
}

variable "public_dmz_namespace" {
  description = "Strictly isolated Kubernetes namespace for Public Corporate Website"
  type        = string
  default     = "govshield-dmz"
}

variable "image_registry" {
  description = "Sovereign Harbor private container registry host"
  type        = string
  default     = "registry.govshield.local:5000"
}

variable "enable_zero_egress" {
  description = "Enforce default-deny egress NetworkPolicy on the sovereign SOC namespace"
  type        = bool
  default     = true
}

variable "helm_chart_path" {
  description = "Relative path to the GovShield Helm chart"
  type        = string
  default     = "../helm/govshield-platform"
}
