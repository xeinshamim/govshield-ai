variable "environment" {
  type = string
}

variable "sovereign_namespace" {
  type = string
}

variable "public_dmz_namespace" {
  type = string
}

variable "enable_zero_egress" {
  type = bool
}

resource "kubernetes_namespace_v1" "sovereign_soc" {
  metadata {
    name = var.sovereign_namespace
    labels = {
      "app.kubernetes.io/part-of"                    = "govshield-ai"
      "govshield.gov.bd/environment"                 = var.environment
      "govshield.gov.bd/zone"                        = "sovereign-soc"
      "pod-security.kubernetes.io/enforce"           = "restricted"
      "pod-security.kubernetes.io/audit"             = "restricted"
      "pod-security.kubernetes.io/warn"              = "restricted"
    }
  }
}

resource "kubernetes_namespace_v1" "public_dmz" {
  metadata {
    name = var.public_dmz_namespace
    labels = {
      "app.kubernetes.io/part-of"                    = "govshield-ai"
      "govshield.gov.bd/environment"                 = var.environment
      "govshield.gov.bd/zone"                        = "public-dmz"
      "pod-security.kubernetes.io/enforce"           = "restricted"
      "pod-security.kubernetes.io/audit"             = "restricted"
      "pod-security.kubernetes.io/warn"              = "restricted"
    }
  }
}

# Strictly deny direct network traffic from Public DMZ pods into Sovereign SOC namespace
resource "kubernetes_network_policy_v1" "deny_dmz_to_soc" {
  metadata {
    name      = "deny-public-dmz-to-sovereign-soc"
    namespace = kubernetes_namespace_v1.sovereign_soc.metadata[0].name
  }

  spec {
    pod_selector {}
    policy_types = var.enable_zero_egress ? ["Ingress", "Egress"] : ["Ingress"]

    ingress {
      from {
        namespace_selector {
          match_labels = {
            "govshield.gov.bd/zone" = "sovereign-soc"
          }
        }
      }
    }
  }
}

output "sovereign_namespace" {
  value = kubernetes_namespace_v1.sovereign_soc.metadata[0].name
}

output "public_dmz_namespace" {
  value = kubernetes_namespace_v1.public_dmz.metadata[0].name
}
