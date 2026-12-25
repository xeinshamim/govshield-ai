import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SCRIPT_PATH = Path(__file__).resolve().parent / "validate-sbom.py"
SPEC = importlib.util.spec_from_file_location("validate_sbom", SCRIPT_PATH)
assert SPEC and SPEC.loader
validate_sbom = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(validate_sbom)


class TestValidateSbom(unittest.TestCase):
    def _write_valid_pair(self, tmp: Path) -> tuple[Path, Path]:
        cdx = tmp / "sbom-cyclonedx.json"
        spdx = tmp / "sbom-spdx.json"
        cdx.write_text(
            json.dumps(
                {
                    "bomFormat": "CycloneDX",
                    "specVersion": "1.6",
                    "components": [
                        {
                            "type": "library",
                            "name": "express",
                            "version": "4.21.2",
                            "purl": "pkg:npm/express@4.21.2",
                            "licenses": [{"license": {"id": "MIT"}}],
                        },
                        {
                            "type": "library",
                            "name": "github.com/nats-io/nats.go",
                            "version": "v1.37.0",
                            "purl": "pkg:golang/github.com/nats-io/nats.go@v1.37.0",
                            "licenses": [{"expression": "Apache-2.0"}],
                        },
                        {
                            "type": "library",
                            "name": "fastapi",
                            "version": "0.115.12",
                            "purl": "pkg:pypi/fastapi@0.115.12",
                        },
                    ],
                }
            ),
            encoding="utf-8",
        )
        spdx.write_text(
            json.dumps(
                {
                    "spdxVersion": "SPDX-2.3",
                    "SPDXID": "SPDXRef-DOCUMENT",
                    "name": "govshield-ai",
                    "creationInfo": {"created": "2026-12-25T00:00:00Z", "creators": ["Tool: syft"]},
                    "packages": [
                        {
                            "SPDXID": "SPDXRef-Package-express",
                            "name": "express",
                            "versionInfo": "4.21.2",
                            "licenseDeclared": "MIT",
                            "licenseConcluded": "NOASSERTION",
                        },
                        {
                            "SPDXID": "SPDXRef-Package-fastapi",
                            "name": "fastapi",
                            "versionInfo": "0.115.12",
                            "licenseDeclared": "NOASSERTION",
                            "licenseConcluded": "NOASSERTION",
                        },
                    ],
                }
            ),
            encoding="utf-8",
        )
        return cdx, spdx

    def test_valid_sboms_emit_honest_provenance_and_pass(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            cdx, spdx = self._write_valid_pair(tmp)
            prov = tmp / "sbom-provenance.json"

            rc = validate_sbom.main(
                [
                    "--cyclonedx",
                    str(cdx),
                    "--spdx",
                    str(spdx),
                    "--provenance-out",
                    str(prov),
                    "--expected-ecosystems",
                    "npm,golang,pypi",
                ]
            )
            self.assertEqual(rc, 0)
            data = json.loads(prov.read_text(encoding="utf-8"))
            self.assertEqual(data["cyclonedx"]["componentCount"], 3)
            self.assertEqual(data["cyclonedx"]["componentsWithLicense"], 2)
            self.assertEqual(data["cyclonedx"]["componentsWithoutLicense"], 1)
            self.assertFalse(data["cyclonedx"]["licenseCoverageComplete"])
            self.assertEqual(data["spdx"]["packageCount"], 2)
            self.assertFalse(data["spdx"]["licenseCoverageComplete"])
            self.assertEqual(len(data["cyclonedx"]["sha256"]), 64)
            self.assertEqual(len(data["spdx"]["sha256"]), 64)

    def test_missing_ecosystem_fails_closed(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            cdx, spdx = self._write_valid_pair(tmp)
            prov = tmp / "sbom-provenance.json"

            rc = validate_sbom.main(
                [
                    "--cyclonedx",
                    str(cdx),
                    "--spdx",
                    str(spdx),
                    "--provenance-out",
                    str(prov),
                    "--expected-ecosystems",
                    "npm,golang,pypi,cargo",
                ]
            )
            self.assertEqual(rc, 1)
            self.assertFalse(prov.exists())

    def test_empty_components_fails_closed(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            cdx, spdx = self._write_valid_pair(tmp)
            cdx.write_text(json.dumps({"bomFormat": "CycloneDX", "specVersion": "1.6", "components": []}), encoding="utf-8")
            prov = tmp / "sbom-provenance.json"

            rc = validate_sbom.main(
                [
                    "--cyclonedx",
                    str(cdx),
                    "--spdx",
                    str(spdx),
                    "--provenance-out",
                    str(prov),
                ]
            )
            self.assertEqual(rc, 1)


if __name__ == "__main__":
    unittest.main()
