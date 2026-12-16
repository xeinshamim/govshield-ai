from __future__ import annotations

import pathlib
import subprocess
import unittest

from benchmarks.load_benchmark import (
    resolve_safe_benchmark_target,
    run_inprocess_benchmark,
)

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
HELM_DIR = REPO_ROOT / "infrastructure" / "helm" / "govshield-platform"
AIRGAP_DIR = REPO_ROOT / "infrastructure" / "airgap"


class Phase6HardeningAndLoadTests(unittest.TestCase):
    def test_helm_chart_enforces_3node_ha_and_restricted_pod_security(self) -> None:
        chart_yaml = (HELM_DIR / "Chart.yaml").read_text(encoding="utf-8")
        values_yaml = (HELM_DIR / "values.yaml").read_text(encoding="utf-8")
        airgap_values = (HELM_DIR / "values-airgapped.yaml").read_text(encoding="utf-8")
        deployments = (HELM_DIR / "templates" / "deployments.yaml").read_text(encoding="utf-8")
        pdb = (HELM_DIR / "templates" / "pdb.yaml").read_text(encoding="utf-8")
        psa_ns = (HELM_DIR / "templates" / "namespace-psa.yaml").read_text(encoding="utf-8")
        service_accounts = (HELM_DIR / "templates" / "serviceaccounts.yaml").read_text(
            encoding="utf-8"
        )

        self.assertIn("apiVersion: v2", chart_yaml)
        self.assertIn("name: govshield-platform", chart_yaml)

        # 3-Node HA invariants (api, ingest, console, correlator)
        self.assertEqual(values_yaml.count("replicaCount: 3"), 4)
        self.assertIn("minAvailable: 2", values_yaml)
        self.assertIn("topologySpreadConstraints:", deployments)
        self.assertIn("kind: PodDisruptionBudget", pdb)

        # Kubernetes Pod Security Admission restricted + container hardening
        self.assertIn("pod-security.kubernetes.io/enforce: restricted", psa_ns)
        self.assertIn("automountServiceAccountToken: false", service_accounts)
        self.assertIn("automountServiceAccountToken: false", deployments)
        self.assertIn("runAsNonRoot: true", values_yaml)
        self.assertIn("readOnlyRootFilesystem: true", values_yaml)
        self.assertIn("allowPrivilegeEscalation: false", values_yaml)
        self.assertIn("type: RuntimeDefault", values_yaml)
        self.assertIn("- ALL", values_yaml)

        # Zero plaintext credentials in Helm chart
        self.assertIn("secretKeyRef:", deployments)
        self.assertNotIn("CHANGE_ME", values_yaml)
        self.assertIn("deploymentProfile: airgapped", airgap_values)
        self.assertIn("zeroEgress: true", airgap_values)

    def test_network_policies_enforce_default_deny_and_zero_external_egress(self) -> None:
        netpol = (HELM_DIR / "templates" / "networkpolicies.yaml").read_text(encoding="utf-8")
        self.assertIn("name: govshield-default-deny-all", netpol)
        self.assertIn("podSelector: {}", netpol)
        self.assertIn("name: govshield-console-netpol", netpol)
        self.assertIn("name: govshield-ingest-netpol", netpol)
        self.assertIn("name: govshield-api-netpol", netpol)
        # Strictly prohibit wildcard internet egress CIDRs
        self.assertNotIn("0.0.0.0/0", netpol)
        self.assertNotIn("::/0", netpol)

    def test_airgap_cosign_syft_scripts_pass_bash_syntax_and_security_checks(self) -> None:
        build_script = AIRGAP_DIR / "build-airgap-bundle.sh"
        verify_script = AIRGAP_DIR / "verify-airgap-bundle.sh"

        for script in (build_script, verify_script):
            self.assertTrue(script.is_file(), f"Missing script: {script}")
            content = script.read_text(encoding="utf-8")
            self.assertIn("set -euo pipefail", content)
            self.assertIn("cosign", content)
            self.assertIn("sha256sum", content)
            proc = subprocess.run(
                ["bash", "-n", str(script)],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, f"bash -n failed on {script}: {proc.stderr}")

        self.assertIn("syft", build_script.read_text(encoding="utf-8"))
        self.assertIn("--tlog-upload=false", build_script.read_text(encoding="utf-8"))
        self.assertIn("--insecure-ignore-tlog=true", verify_script.read_text(encoding="utf-8"))

        # Dry-run execution must succeed cleanly without Docker daemon
        dry = subprocess.run(
            ["bash", str(build_script), "/tmp/govshield-dry-run-test"],
            env={"PATH": "/usr/local/bin:/usr/bin:/bin", "DRY_RUN": "1"},
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(dry.returncode, 0, dry.stderr)
        self.assertIn("[DRY-RUN]", dry.stdout)

    def test_benchmark_target_allowlist_blocks_external_hosts(self) -> None:
        self.assertEqual(
            resolve_safe_benchmark_target("http://127.0.0.1:8081/v0/events"),
            "http://127.0.0.1:8081/v0/events",
        )
        for bad in (
            "https://example.com/v0/events",
            "http://169.254.169.254/latest",
            "file:///etc/hosts",
        ):
            with self.assertRaises(ValueError):
                resolve_safe_benchmark_target(bad)

    def test_inprocess_load_benchmark_measures_real_eps_latency_and_worm_integrity(self) -> None:
        result = run_inprocess_benchmark(total_events=1000, tenant_count=3, duplicate_ratio=0.05)

        self.assertEqual(result["total_events"], 1000)
        self.assertEqual(result["validation_errors"], 0)
        self.assertGreater(result["accepted_unique"], 900)
        self.assertGreaterEqual(result["duplicates_suppressed"], 40)
        self.assertGreater(result["alerts_generated"], 100)
        self.assertGreater(result["measured_eps"], 100.0)
        self.assertGreater(result["latency_ms"]["p99"], 0.0)
        self.assertTrue(result["worm_chain_all_valid"])
        self.assertEqual(result["worm_entries_verified"], result["alerts_generated"])


if __name__ == "__main__":
    unittest.main()
