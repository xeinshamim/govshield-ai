variable "environment" {
  type = string
}

variable "sovereign_namespace" {
  type = string
}

variable "image_registry" {
  type = string
}

variable "helm_chart_path" {
  type = string
}

resource "helm_release" "govshield_platform" {
  name             = "govshield-${var.environment}"
  namespace        = var.sovereign_namespace
  chart            = var.helm_chart_path
  create_namespace = false
  atomic           = true
  cleanup_on_fail  = true
  wait             = true
  timeout          = 600

  values = [
    file("${var.helm_chart_path}/values.yaml"),
    file("${var.helm_chart_path}/values-${var.environment}.yaml"),
  ]

  set {
    name  = "global.imageRegistry"
    value = var.image_registry
  }
}

output "helm_release_name" {
  value = helm_release.govshield_platform.name
}
