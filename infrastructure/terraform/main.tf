module "network_isolation" {
  source               = "./modules/network-isolation"
  environment          = var.environment
  sovereign_namespace  = var.sovereign_namespace
  public_dmz_namespace = var.public_dmz_namespace
  enable_zero_egress   = var.enable_zero_egress
}

module "sovereign_data_tier" {
  source              = "./modules/sovereign-data-tier"
  environment         = var.environment
  sovereign_namespace = module.network_isolation.sovereign_namespace
  image_registry      = var.image_registry
  helm_chart_path     = var.helm_chart_path

  depends_on = [module.network_isolation]
}
