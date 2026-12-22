# Model Card Standard

- **Module:** `services/api/app/ai/model_cards.py`
- **Schema:** `packages/contracts/schemas/model_card_v1.schema.json`
- **Schema Table:** `model_cards` (Migration `017`)

Every registered model or deterministic engine defines: `model_id`, `model_version`, `provider`, `intended_use`, `out_of_scope_use`, `supported_languages`, `safety_classification` (`advisory_only` / `restricted_draft_only`), `limitations`, `eval_summary` (separating deterministic pass rate from live LLM status), `fallback_engine`, `approval_status`, and `owner`.
