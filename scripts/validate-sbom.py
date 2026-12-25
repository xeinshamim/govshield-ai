#!/usr/bin/env python3
"""
GovShield AI — Deterministic CycloneDX & SPDX SBOM Integrity Validator.

Validates Syft-generated CycloneDX JSON and SPDX JSON SBOM artifacts for:
  1. Valid JSON structure and required format/version metadata.
  2. Non-empty component/package inventory with names and versions.
  3. Expected ecosystem coverage (e.g., npm, golang, pypi) via CycloneDX PURLs.
  4. Honest license metadata accounting (never claims full coverage if any component lacks a license).
  5. Commit-bound provenance artifact emission (`sbom-provenance.json`) with SHA-256 digests.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def extract_purl_ecosystem(purl: str) -> str:
    if not isinstance(purl, str) or not purl.startswith("pkg:"):
        return "other"
    rest = purl[4:]
    eco = rest.split("/", 1)[0].strip().lower()
    return eco or "other"


def has_cyclonedx_license(component: dict[str, Any]) -> bool:
    licenses = component.get("licenses")
    if not isinstance(licenses, list) or not licenses:
        return False
    for entry in licenses:
        if not isinstance(entry, dict):
            continue
        if isinstance(entry.get("expression"), str) and entry["expression"].strip():
            return True
        lic = entry.get("license")
        if isinstance(lic, dict):
            if (isinstance(lic.get("id"), str) and lic["id"].strip()) or (
                isinstance(lic.get("name"), str) and lic["name"].strip()
            ):
                return True
    return False


def validate_cyclonedx(path: Path, expected_ecosystems: list[str]) -> dict[str, Any]:
    if not path.is_file():
        raise ValueError(f"CycloneDX SBOM not found: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("CycloneDX SBOM root must be a JSON object")
    if data.get("bomFormat") != "CycloneDX":
        raise ValueError(f"Invalid CycloneDX bomFormat: {data.get('bomFormat')!r}")
    spec_version = data.get("specVersion")
    if not isinstance(spec_version, str) or not spec_version.strip():
        raise ValueError("CycloneDX SBOM missing specVersion")

    components = data.get("components")
    if not isinstance(components, list) or len(components) == 0:
        raise ValueError("CycloneDX SBOM contains zero components")

    ecosystem_counts: dict[str, int] = {}
    with_license = 0
    without_license = 0
    missing_name_or_version = 0

    for comp in components:
        if not isinstance(comp, dict):
            missing_name_or_version += 1
            continue
        name = comp.get("name")
        version = comp.get("version")
        if not isinstance(name, str) or not name.strip() or not isinstance(version, str) or not version.strip():
            missing_name_or_version += 1
        eco = extract_purl_ecosystem(comp.get("purl", ""))
        ecosystem_counts[eco] = ecosystem_counts.get(eco, 0) + 1
        if has_cyclonedx_license(comp):
            with_license += 1
        else:
            without_license += 1

    if missing_name_or_version > 0:
        raise ValueError(
            f"CycloneDX SBOM has {missing_name_or_version} component(s) missing required name or version"
        )

    missing_ecosystems = [eco for eco in expected_ecosystems if ecosystem_counts.get(eco, 0) == 0]
    if missing_ecosystems:
        raise ValueError(
            f"CycloneDX SBOM is missing expected ecosystem(s): {', '.join(missing_ecosystems)} "
            f"(observed: {ecosystem_counts})"
        )

    return {
        "file": path.name,
        "bomFormat": data["bomFormat"],
        "specVersion": spec_version,
        "sha256": sha256_file(path),
        "bytes": path.stat().st_size,
        "componentCount": len(components),
        "ecosystemCounts": ecosystem_counts,
        "componentsWithLicense": with_license,
        "componentsWithoutLicense": without_license,
        "licenseCoverageComplete": without_license == 0,
    }


def validate_spdx(path: Path) -> dict[str, Any]:
    if not path.is_file():
        raise ValueError(f"SPDX SBOM not found: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("SPDX SBOM root must be a JSON object")
    spdx_version = data.get("spdxVersion")
    if not isinstance(spdx_version, str) or not spdx_version.startswith("SPDX-2."):
        raise ValueError(f"Invalid SPDX spdxVersion: {spdx_version!r}")
    if data.get("SPDXID") != "SPDXRef-DOCUMENT":
        raise ValueError(f"Invalid SPDX document SPDXID: {data.get('SPDXID')!r}")
    if not isinstance(data.get("creationInfo"), dict):
        raise ValueError("SPDX SBOM missing creationInfo object")

    packages = data.get("packages")
    if not isinstance(packages, list) or len(packages) == 0:
        raise ValueError("SPDX SBOM contains zero packages")

    with_license = 0
    without_license = 0
    invalid_packages = 0
    for pkg in packages:
        if not isinstance(pkg, dict):
            invalid_packages += 1
            continue
        if not isinstance(pkg.get("SPDXID"), str) or not isinstance(pkg.get("name"), str) or not pkg["name"].strip():
            invalid_packages += 1
        concluded = str(pkg.get("licenseConcluded") or "").strip()
        declared = str(pkg.get("licenseDeclared") or "").strip()
        if (concluded and concluded not in {"NOASSERTION", "NONE"}) or (
            declared and declared not in {"NOASSERTION", "NONE"}
        ):
            with_license += 1
        else:
            without_license += 1

    if invalid_packages > 0:
        raise ValueError(f"SPDX SBOM has {invalid_packages} package(s) missing SPDXID or name")

    return {
        "file": path.name,
        "spdxVersion": spdx_version,
        "sha256": sha256_file(path),
        "bytes": path.stat().st_size,
        "packageCount": len(packages),
        "packagesWithLicense": with_license,
        "packagesWithoutLicense": without_license,
        "licenseCoverageComplete": without_license == 0,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate CycloneDX and SPDX SBOM integrity.")
    parser.add_argument("--cyclonedx", required=True, help="Path to CycloneDX JSON SBOM")
    parser.add_argument("--spdx", required=True, help="Path to SPDX JSON SBOM")
    parser.add_argument("--provenance-out", required=True, help="Output path for commit-bound provenance JSON")
    parser.add_argument(
        "--expected-ecosystems",
        default="npm,golang,pypi",
        help="Comma-separated CycloneDX PURL ecosystems that must be present",
    )
    args = parser.parse_args(argv)

    expected_ecosystems = [e.strip().lower() for e in args.expected_ecosystems.split(",") if e.strip()]

    try:
        cdx_summary = validate_cyclonedx(Path(args.cyclonedx), expected_ecosystems)
        spdx_summary = validate_spdx(Path(args.spdx))
    except Exception as exc:
        print(f"FATAL: SBOM validation failed: {exc}", file=sys.stderr)
        return 1

    provenance = {
        "schemaVersion": "1.0.0",
        "generatedAtUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {
            "repository": os.environ.get("GITHUB_REPOSITORY", "local"),
            "commitSha": os.environ.get("GITHUB_SHA", "uncommitted-local"),
            "gitRef": os.environ.get("GITHUB_REF", "local"),
            "workflow": os.environ.get("GITHUB_WORKFLOW", "local"),
            "runId": os.environ.get("GITHUB_RUN_ID", "0"),
            "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT", "1"),
        },
        "cyclonedx": cdx_summary,
        "spdx": spdx_summary,
    }

    out_path = Path(args.provenance_out)
    out_path.write_text(json.dumps(provenance, indent=2, sort_keys=True) + "\n", encoding="utf-8")

    print("=== GovShield AI SBOM Integrity Validation PASSED ===")
    print(
        f"CycloneDX {cdx_summary['specVersion']}: {cdx_summary['componentCount']} components "
        f"(ecosystems={cdx_summary['ecosystemCounts']}, "
        f"licensed={cdx_summary['componentsWithLicense']}, "
        f"unlicensed={cdx_summary['componentsWithoutLicense']}, "
        f"sha256={cdx_summary['sha256']})"
    )
    print(
        f"SPDX {spdx_summary['spdxVersion']}: {spdx_summary['packageCount']} packages "
        f"(licensed={spdx_summary['packagesWithLicense']}, "
        f"unlicensed={spdx_summary['packagesWithoutLicense']}, "
        f"sha256={spdx_summary['sha256']})"
    )
    print(f"Commit provenance written to {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
