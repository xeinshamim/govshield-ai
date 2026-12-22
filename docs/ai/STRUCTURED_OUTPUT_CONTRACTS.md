# Structured Output Contracts (`forensic_brief_ocsf_v1`)

- **Schema:** `packages/contracts/schemas/forensic_brief_ocsf_v1.schema.json`
- **Validator:** `services/api/app/ai/output_schema.py`
- **OCSF Class UID:** `2004` (Security Finding)

## Enforced Guarantees
- Exact required key set; unexpected keys rejected (`additionalProperties: false`).
- `advisory_only` and `human_approval_required` must strictly equal boolean `true`.
- `evidence_classification` distinguishes `verified_fact`, `evidence_supported_conclusion`, `model_hypothesis`, and `deterministic_rule_fallback`.
- `cited_event_ids` strictly grounded to verified alert source IDs.
- Automatic safe deterministic fallback when any provider returns malformed or unsafe JSON.
