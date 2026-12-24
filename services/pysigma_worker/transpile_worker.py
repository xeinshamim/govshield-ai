#!/usr/bin/env python3
"""
GovShield AI — Isolated pySigma Multi-SIEM Transpilation Worker

Security & Integrity Guarantees:
  1. Invoked exclusively via non-shell subprocess (`execFile`) using JSON stdin/stdout IPC.
  2. Strict 32 KiB UTF-8 cap on Sigma YAML input.
  3. Rejects arbitrary YAML object tags (`!!python`, custom tags) and uses `yaml.SafeLoader` only.
  4. Zero network requests, zero `eval`/`exec`, zero filesystem writes.
  5. Fail-closed runtime honesty: if official `pySigma` or vendor backend packages
     are not installed, returns structured `PYSIGMA_RUNTIME_UNAVAILABLE` rather than
     fabricating or simulating backend query translations.
"""

from __future__ import annotations

import argparse
import importlib
import importlib.metadata
import json
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

MAX_SIGMA_YAML_BYTES = 32 * 1024

UNSAFE_YAML_TAG_RE = re.compile(
    r"(^|\s)(!!python|!python|!tag:|!<|!!js|!!binary\s)", re.IGNORECASE | re.MULTILINE
)

PIPELINE_FIELD_MAPS: Dict[str, Dict[str, str]] = {
    "windows_splunk_cim": {
        "targetAsset": "dest",
        "sourceHost": "src",
        "actorLabel": "user",
        "action": "action",
        "outcome": "status",
        "summary": "_raw",
        "CommandLine": "Processes.process",
        "ParentImage": "Processes.parent_process",
        "Image": "Processes.process_name",
    },
    "sysmon_to_asim": {
        "targetAsset": "TargetHostname",
        "sourceHost": "SrcHostname",
        "actorLabel": "ActorUsername",
        "action": "EventType",
        "outcome": "EventResult",
        "summary": "EventMessage",
        "CommandLine": "ActingProcessCommandLine",
        "Image": "TargetProcessName",
    },
    "linux_audit_ecs": {
        "targetAsset": "file.path",
        "sourceHost": "host.name",
        "actorLabel": "user.name",
        "action": "event.action",
        "outcome": "event.outcome",
        "summary": "message",
        "CommandLine": "process.command_line",
        "Image": "process.executable",
    },
    "qradar_leef": {
        "targetAsset": "dstHost",
        "sourceHost": "srcHost",
        "actorLabel": "usrName",
        "action": "eventName",
        "outcome": "sev",
        "summary": "payload",
        "CommandLine": "cmdLine",
    },
    "secops_udm": {
        "targetAsset": "target.hostname",
        "sourceHost": "principal.hostname",
        "actorLabel": "principal.user.userid",
        "action": "metadata.product_event_type",
        "outcome": "security_result.action",
        "summary": "metadata.description",
        "CommandLine": "target.process.command_line",
        "Image": "target.process.file.full_path",
    },
    "raw_sigma_fields": {},
}

TARGET_SPECS: Dict[str, Dict[str, Any]] = {
    "splunk_spl": {
        "package": "pysigma-backend-splunk",
        "import_candidates": [("sigma.backends.splunk", "SplunkBackend")],
        "output_format": "default",
        "license": "LGPL-3.0",
        "notes": "Requires Splunk CIM index/sourcetype field alignment in production.",
    },
    "kusto_kql": {
        "package": "pysigma-backend-kusto",
        "import_candidates": [
            ("sigma.backends.kusto", "KustoBackend"),
            ("sigma.backends.kusto.kusto", "KustoBackend"),
        ],
        "output_format": "default",
        "license": "LGPL-3.0",
        "notes": "Uses pySigma Kusto backend for Microsoft Sentinel / Defender ASIM tables.",
    },
    "elastic_esql": {
        "package": "pysigma-backend-elasticsearch",
        "import_candidates": [
            ("sigma.backends.elasticsearch", "ESqlBackend"),
            ("sigma.backends.elasticsearch.esql", "ESqlBackend"),
        ],
        "output_format": "esql",
        "license": "LGPL-3.0",
        "notes": "ES|QL backend may reject regex/lookbehind modifiers not supported by Elastic ES|QL.",
    },
    "elastic_lucene": {
        "package": "pysigma-backend-elasticsearch",
        "import_candidates": [("sigma.backends.elasticsearch", "LuceneBackend")],
        "output_format": "default",
        "license": "LGPL-3.0",
        "notes": "Lucene query string output; verify index pattern mapping.",
    },
    "elastic_eql": {
        "package": "pysigma-backend-elasticsearch",
        "import_candidates": [
            ("sigma.backends.elasticsearch", "EqlBackend"),
            ("sigma.backends.elasticsearch.eql", "EqlBackend"),
        ],
        "output_format": "eql",
        "license": "LGPL-3.0",
        "notes": "EQL requires event.category alignment for sequence/process rules.",
    },
    "qradar_aql": {
        "package": "pysigma-backend-qradar-aql",
        "import_candidates": [
            ("sigma.backends.qradar_aql", "QRadarAQLBackend"),
            ("sigma.backends.qradar", "QRadarAQLBackend"),
        ],
        "output_format": "default",
        "license": "LGPL-3.0",
        "notes": "QRadar AQL custom properties must match tenant DSM/LEEF extractor names.",
    },
    "secops_yaral": {
        "package": "pysigma-backend-secops",
        "import_candidates": [
            ("sigma.backends.secops", "SecOpsYaraLBackend"),
            ("sigma.backends.secops.secops", "SecOpsYaraLBackend"),
            ("sigma.backends.secops", "ChronicleYaraLBackend"),
        ],
        "output_format": "default",
        "license": "LGPL-3.0",
        "notes": "Google SecOps YARA-L 2.0 requires UDM schema mapping (`principal`/`target`).",
    },
}


def get_dist_version(dist_name: str) -> Optional[str]:
    try:
        return importlib.metadata.version(dist_name)
    except Exception:
        return None


def try_import_backend(target_key: str) -> Tuple[Optional[Any], str]:
    spec = TARGET_SPECS.get(target_key)
    if not spec:
        return None, f"Unknown target_key: {target_key}"
    for mod_name, cls_name in spec["import_candidates"]:
        try:
            mod = importlib.import_module(mod_name)
            cls = getattr(mod, cls_name, None)
            if cls is not None:
                return cls, f"{mod_name}.{cls_name}"
        except Exception:
            continue
    return None, spec["package"]


def run_probe() -> Dict[str, Any]:
    yaml_avail = False
    try:
        importlib.import_module("yaml")
        yaml_avail = True
    except Exception:
        yaml_avail = False

    pysigma_avail = False
    try:
        importlib.import_module("sigma.rule")
        pysigma_avail = True
    except Exception:
        pysigma_avail = False

    backends: Dict[str, Any] = {}
    missing_packages: List[str] = []
    if not yaml_avail:
        missing_packages.append("pyyaml")
    if not pysigma_avail:
        missing_packages.append("pySigma")

    for target_key, spec in TARGET_SPECS.items():
        cls, detail = try_import_backend(target_key)
        pkg = spec["package"]
        avail = bool(yaml_avail and pysigma_avail and cls is not None)
        if not avail and pkg not in missing_packages:
            missing_packages.append(pkg)
        backends[target_key] = {
            "available": avail,
            "package": pkg,
            "installedVersion": get_dist_version(pkg),
            "backendSymbol": detail if cls is not None else None,
            "license": spec["license"],
        }

    return {
        "ok": True,
        "mode": "probe",
        "pythonVersion": sys.version.split()[0],
        "pyyamlAvailable": yaml_avail,
        "pysigmaCoreAvailable": pysigma_avail,
        "pysigmaVersion": get_dist_version("pySigma"),
        "allBackendsAvailable": len(missing_packages) == 0,
        "missingPackages": missing_packages,
        "backends": backends,
    }


def collect_detection_fields_and_gaps(
    parsed_doc: Dict[str, Any],
    effective_field_map: Dict[str, str],
    target_key: str,
) -> Tuple[List[str], List[Dict[str, Any]], List[str]]:
    fields: List[str] = []
    semantic_gaps: List[Dict[str, Any]] = []
    warnings: List[str] = []

    detection = parsed_doc.get("detection")
    if isinstance(detection, dict):
        for sel_key, sel_val in detection.items():
            if sel_key == "condition":
                continue
            if sel_key == "timeframe":
                semantic_gaps.append(
                    {
                        "code": "TIMEFRAME_AGGREGATION",
                        "severity": "HIGH",
                        "field": "detection.timeframe",
                        "message": (
                            f"Rule uses detection timeframe aggregation ({sel_val}); verify target backend"
                            f" ({target_key}) time-window semantics manually."
                        ),
                    }
                )
            if isinstance(sel_val, dict):
                for raw_key in sel_val.keys():
                    parts = str(raw_key).split("|")
                    base_field = parts[0]
                    modifiers = parts[1:]
                    if base_field and base_field not in fields:
                        fields.append(base_field)
                    if base_field and base_field not in effective_field_map:
                        semantic_gaps.append(
                            {
                                "code": "UNMAPPED_SIGMA_FIELD",
                                "severity": "MEDIUM",
                                "field": base_field,
                                "message": (
                                    f"Field '{base_field}' has no explicit mapping in active pipeline; "
                                    "verify destination SIEM schema name before deployment."
                                ),
                            }
                        )
                    for mod in modifiers:
                        if mod in ("re", "windash", "base64offset", "expand"):
                            warnings.append(
                                f"Modifier '|{mod}' on field '{base_field}' may behave differently across SIEM engines ({target_key})."
                            )

    if "correlation" in parsed_doc:
        semantic_gaps.append(
            {
                "code": "SIGMA_CORRELATION_RULE",
                "severity": "HIGH",
                "field": "correlation",
                "message": f"Correlation rule constructs are not uniformly equivalent across {target_key}; manual analyst tuning required.",
            }
        )

    spec_note = TARGET_SPECS[target_key]["notes"]
    warnings.append(spec_note)
    return fields, semantic_gaps, warnings


def run_transpile(payload: Dict[str, Any]) -> Dict[str, Any]:
    sigma_yaml = payload.get("sigmaYaml")
    target_key = payload.get("targetKey")
    pipeline_key = payload.get("pipelineKey") or ""
    overrides = payload.get("fieldMappingOverrides") or {}

    if not isinstance(sigma_yaml, str) or len(sigma_yaml.strip()) < 10:
        return {
            "ok": False,
            "errorCode": "INVALID_INPUT",
            "message": "sigmaYaml must be a non-empty Sigma YAML string.",
        }

    if len(sigma_yaml.encode("utf-8")) > MAX_SIGMA_YAML_BYTES:
        return {
            "ok": False,
            "errorCode": "YAML_SIZE_EXCEEDED",
            "message": f"Sigma YAML exceeds maximum allowed size ({MAX_SIGMA_YAML_BYTES} bytes).",
        }

    if UNSAFE_YAML_TAG_RE.search(sigma_yaml):
        return {
            "ok": False,
            "errorCode": "YAML_SAFETY_VIOLATION",
            "message": "Unsafe YAML object/python tag detected and rejected before parsing.",
        }

    if target_key not in TARGET_SPECS:
        return {
            "ok": False,
            "errorCode": "UNSUPPORTED_TARGET",
            "message": f"Unsupported SIEM target: {target_key}",
        }

    spec = TARGET_SPECS[target_key]
    resolved_pipeline = pipeline_key or spec["default_pipeline_key"]
    if resolved_pipeline not in PIPELINE_FIELD_MAPS:
        return {
            "ok": False,
            "errorCode": "UNSUPPORTED_PIPELINE",
            "message": f"Unknown processing pipeline preset: {resolved_pipeline}",
        }

    probe = run_probe()
    target_probe = probe["backends"].get(target_key, {})
    if not target_probe.get("available"):
        return {
            "ok": False,
            "errorCode": "PYSIGMA_RUNTIME_UNAVAILABLE",
            "message": (
                f"Official pySigma backend package '{spec['package']}' is not installed in this Python runtime. "
                "Install services/pysigma_worker/requirements-pysigma.txt in an isolated virtualenv to execute live transpilation."
            ),
            "targetKey": target_key,
            "package": spec["package"],
            "license": spec["license"],
            "missingPackages": probe["missingPackages"],
        }

    import yaml  # type: ignore
    from sigma.rule import SigmaRule  # type: ignore
    from sigma.processing.pipeline import ProcessingItem, ProcessingPipeline  # type: ignore
    from sigma.processing.transformations import FieldMappingTransformation  # type: ignore

    try:
        parsed_doc = yaml.safe_load(sigma_yaml)
    except Exception as exc:
        return {
            "ok": False,
            "errorCode": "YAML_PARSE_ERROR",
            "message": f"Safe YAML parse failed: {exc}",
        }

    if not isinstance(parsed_doc, dict) or "detection" not in parsed_doc:
        return {
            "ok": False,
            "errorCode": "INVALID_SIGMA_STRUCTURE",
            "message": "Parsed Sigma YAML must be a mapping containing a 'detection' section.",
        }

    effective_map: Dict[str, str] = dict(PIPELINE_FIELD_MAPS[resolved_pipeline])
    if isinstance(overrides, dict):
        for k, v in overrides.items():
            if isinstance(k, str) and isinstance(v, str) and k.strip() and v.strip():
                effective_map[k.strip()] = v.strip()

    backend_cls, backend_symbol = try_import_backend(target_key)
    if backend_cls is None:
        return {
            "ok": False,
            "errorCode": "PYSIGMA_RUNTIME_UNAVAILABLE",
            "message": f"Unable to resolve backend class for {target_key} ({spec['package']}).",
            "missingPackages": [spec["package"]],
        }

    fields, semantic_gaps, warnings = collect_detection_fields_and_gaps(
        parsed_doc, effective_map, target_key
    )

    try:
        sigma_rule = SigmaRule.from_yaml(sigma_yaml)
        pipeline_items = []
        if effective_map:
            pipeline_items.append(
                ProcessingItem(
                    identifier=f"govshield-{resolved_pipeline}",
                    transformation=FieldMappingTransformation(effective_map),
                )
            )
        pipeline = ProcessingPipeline(
            name=f"GovShield {resolved_pipeline}",
            priority=10,
            items=pipeline_items,
        )
        backend = backend_cls(processing_pipeline=pipeline)
        converted = backend.convert_rule(
            sigma_rule,
            output_format=spec.get("output_format") or "default",
        )
        if isinstance(converted, list):
            transpiled_query = "\n\n".join(str(item) for item in converted)
        else:
            transpiled_query = str(converted)
    except Exception as exc:
        return {
            "ok": False,
            "errorCode": "PYSIGMA_CONVERSION_ERROR",
            "message": f"pySigma conversion rejected rule for {target_key}: {exc}",
            "semanticGaps": semantic_gaps
            + [
                {
                    "code": "BACKEND_UNSUPPORTED_FEATURE",
                    "severity": "HIGH",
                    "field": "condition",
                    "message": str(exc),
                }
            ],
        }

    return {
        "ok": True,
        "mode": "transpile",
        "targetKey": target_key,
        "pipelineKey": resolved_pipeline,
        "backendPackage": spec["package"],
        "backendVersion": get_dist_version(spec["package"]) or get_dist_version("pySigma") or "installed",
        "backendSymbol": backend_symbol,
        "license": spec["license"],
        "parsedTitle": str(parsed_doc.get("title") or ""),
        "parsedFields": fields,
        "effectiveFieldMapping": effective_map,
        "transpiledQuery": transpiled_query,
        "semanticGaps": semantic_gaps,
        "warnings": warnings,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="GovShield AI Isolated pySigma Worker")
    parser.add_argument("--mode", choices=["probe", "transpile"], required=True)
    args = parser.parse_args()

    if args.mode == "probe":
        print(json.dumps(run_probe()))
        return 0

    raw_stdin = sys.stdin.read(MAX_SIGMA_YAML_BYTES + 16384)
    try:
        payload = json.loads(raw_stdin) if raw_stdin.strip() else {}
    except Exception as exc:
        print(
            json.dumps(
                {
                    "ok": False,
                    "errorCode": "INVALID_JSON_IPC",
                    "message": f"Malformed worker stdin JSON: {exc}",
                }
            )
        )
        return 0

    if not isinstance(payload, dict):
        print(
            json.dumps(
                {
                    "ok": False,
                    "errorCode": "INVALID_JSON_IPC",
                    "message": "Worker stdin JSON must be an object.",
                }
            )
        )
        return 0

    result = run_transpile(payload)
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
