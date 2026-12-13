"""Guard the exact-revision CI trigger contract without third-party packages."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
WORKFLOWS = ROOT / ".github" / "workflows"


def event_header(name):
    source = (WORKFLOWS / name).read_text(encoding="utf-8")
    match = re.search(r"^on:\n(.*?)(?=^[^ \n#][^\n]*:\s*$)", source, re.M | re.S)
    if not match:
        raise AssertionError("Missing event header: " + name)
    return match.group(1), source


class RequiredWorkflowContractTests(unittest.TestCase):
    def test_full_main_checks_have_no_file_path_exclusions(self):
        expected = "  pull_request:\n    branches: [main]\n  push:\n    branches: [main]\n"
        for name, jobs in (
            ("profile-presentation.yml", ("verify", "evidence-security")),
            ("project-continuity.yml", ("governing-requirements",)),
        ):
            with self.subTest(workflow=name):
                header, source = event_header(name)
                self.assertEqual(header, expected)
                for job in jobs:
                    self.assertRegex(source, r"(?m)^  " + job + r":$")

    def test_new_pr_heads_require_integration_base_without_ready_race(self):
        header, source = event_header("repository-integration-gate.yml")
        self.assertIn("branches: [main]", header)
        self.assertIn("types: [opened, reopened, synchronize]", header)
        self.assertNotIn("ready_for_review", header)
        self.assertNotRegex(header, r"(?m)^\s+paths(?:-ignore)?:")
        self.assertIn('test "$main" = "$PR_BASE"', source)
        self.assertIn('git merge-base --is-ancestor "$main" "$PR_HEAD"', source)

    def test_required_main_verifier_names_match_jobs(self):
        source = (WORKFLOWS / "verify-main-checks.yml").read_text(encoding="utf-8")
        defaults = re.search(r"(?m)^        default: \|-\n((?:          [\w-]+\n)+)", source)
        self.assertIsNotNone(defaults)
        self.assertEqual(
            defaults.group(1).split(),
            ["verify", "evidence-security", "governing-requirements"],
        )
        self.assertIn("  verify-required-main-checks:", source)


if __name__ == "__main__":
    unittest.main()
