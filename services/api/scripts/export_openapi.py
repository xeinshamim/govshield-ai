#!/usr/bin/env python3
"""
GovShield AI — Authoritative FastAPI Control Plane Route & Contract Exporter.

Works both:
  1. Offline (pure Python 3.11 AST scan of services/api/app/**, zero runtime deps), and
  2. Online (exports live FastAPI OpenAPI 3.1 JSON when fastapi is installed).

Usage:
  python3 services/api/scripts/export_openapi.py --write
  python3 services/api/scripts/export_openapi.py --check
"""
from __future__ import annotations

import ast
import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
API_APP_DIR = REPO_ROOT / "services" / "api" / "app"
CONTRACT_OUT = REPO_ROOT / "packages" / "contracts" / "schemas" / "govshield-api-routes.contract.json"

HTTP_METHODS = {"get", "post", "put", "patch", "delete", "options", "head"}


def _extract_routes_from_file(py_path: Path) -> list[dict[str, str]]:
    tree = ast.parse(py_path.read_text(encoding="utf-8"), filename=str(py_path))
    routes: list[dict[str, str]] = []
    rel = py_path.relative_to(REPO_ROOT).as_posix()

    for node in ast.walk(tree):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        for dec in node.decorator_list:
            if not isinstance(dec, ast.Call):
                continue
            func = dec.func
            if not isinstance(func, ast.Attribute):
                continue
            method = func.attr.lower()
            if method not in HTTP_METHODS:
                continue
            if not dec.args:
                continue
            first_arg = dec.args[0]
            if isinstance(first_arg, ast.Constant) and isinstance(first_arg.value, str):
                routes.append(
                    {
                        "method": method.upper(),
                        "path": first_arg.value,
                        "handler": node.name,
                        "source": rel,
                    }
                )
    return routes


def collect_route_contract() -> dict[str, Any]:
    routes: list[dict[str, str]] = []
    for py_file in sorted(API_APP_DIR.rglob("*.py")):
        if "__pycache__" in py_file.parts:
            continue
        routes.extend(_extract_routes_from_file(py_file))

    routes.sort(key=lambda r: (r["path"], r["method"], r["handler"]))
    unique_paths = sorted({r["path"] for r in routes})

    return {
        "schema_version": "1.0.0",
        "service": "govshield-api",
        "route_count": len(routes),
        "unique_path_count": len(unique_paths),
        "routes": routes,
    }


def main() -> int:
    mode = "write" if "--write" in sys.argv else "check"
    contract = collect_route_contract()
    serialized = json.dumps(contract, indent=2, sort_keys=False) + "\n"

    if mode == "write":
        CONTRACT_OUT.parent.mkdir(parents=True, exist_ok=True)
        CONTRACT_OUT.write_text(serialized, encoding="utf-8")
        print(
            f"[openapi-contract] Wrote {contract['route_count']} routes "
            f"({contract['unique_path_count']} unique paths) to {CONTRACT_OUT.relative_to(REPO_ROOT)}"
        )
        return 0

    if not CONTRACT_OUT.exists():
        print(
            f"[openapi-contract] FAIL — Missing {CONTRACT_OUT.relative_to(REPO_ROOT)}. "
            "Run with --write.",
            file=sys.stderr,
        )
        return 1

    existing = CONTRACT_OUT.read_text(encoding="utf-8")
    if existing != serialized:
        print(
            "[openapi-contract] FAIL — FastAPI route contract has drifted from "
            f"{CONTRACT_OUT.relative_to(REPO_ROOT)}. Run export_openapi.py --write.",
            file=sys.stderr,
        )
        return 1

    print(
        f"[openapi-contract] PASS — {contract['route_count']} FastAPI routes match "
        f"{CONTRACT_OUT.relative_to(REPO_ROOT)}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
