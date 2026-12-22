# Model Rollout, Shadow Mode & Rollback

- **Module:** `services/api/app/ai/rollout.py`
- **Schema Table:** `model_rollouts` (Migration `017`)

## Lifecycle Stages
1. **`shadow` (0% live traffic):** Strictly isolated from analyst-facing output; never triggers privileged actions.
2. **`canary_5` → `canary_25` → `canary_100`:** Deterministic tenant/request SHA-256 bucketing; requires explicit human approver ID and passing deterministic eval gate (`>= 95%`).
3. **`rolled_back`:** Immediate return to `baseline_version` with recorded reason and actor.

## Deterministic Fallback Disclosure
Deterministic fallback uses **Sigma-compatible JSON rules** under `services/api/rules/`. **No YARA binary malware scanning engine exists in this repository.**
