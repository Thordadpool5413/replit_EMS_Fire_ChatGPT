import importlib.util
import unittest
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("verify_main_checks.py")
SPEC = importlib.util.spec_from_file_location("verify_main_checks", MODULE_PATH)
verifier = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(verifier)


class RequiredCheckEvaluationTests(unittest.TestCase):
    def test_success_is_reported_only_for_exact_required_name(self):
        results = verifier.evaluate_required_checks(
            ["verify"],
            [{"name": "verify", "status": "completed", "conclusion": "success"}],
            [],
        )
        self.assertEqual(results[0]["state"], "successful")

        missing = verifier.evaluate_required_checks(
            ["verify"],
            [{"name": "other-job", "status": "completed", "conclusion": "success"}],
            [],
        )
        self.assertEqual(missing[0]["state"], "missing")

    def test_pending_failed_cancelled_and_skipped_are_not_passes(self):
        cases = [
            ({"name": "pending", "status": "in_progress"}, "pending"),
            ({"name": "failed", "status": "completed", "conclusion": "failure"}, "failed"),
            ({"name": "cancelled", "status": "completed", "conclusion": "cancelled"}, "cancelled"),
            ({"name": "skipped", "status": "completed", "conclusion": "skipped"}, "missing"),
        ]
        for record, expected in cases:
            with self.subTest(name=record["name"]):
                result = verifier.evaluate_required_checks([record["name"]], [record], [])
                self.assertEqual(result[0]["state"], expected)

    def test_latest_attempt_wins_and_failed_checks_keep_summary_and_link(self):
        results = verifier.evaluate_required_checks(
            ["verify"],
            [
                {
                    "name": "verify",
                    "status": "completed",
                    "conclusion": "success",
                    "completed_at": "2026-01-01T00:00:00Z",
                },
                {
                    "name": "verify",
                    "status": "completed",
                    "conclusion": "failure",
                    "completed_at": "2026-01-02T00:00:00Z",
                    "html_url": "https://github.com/example/repo/actions/runs/1",
                    "output": {"summary": "A test failed."},
                },
            ],
            [],
        )
        self.assertEqual(results[0]["state"], "failed")
        self.assertEqual(results[0]["summary"], "A test failed.")
        self.assertEqual(
            results[0]["url"], "https://github.com/example/repo/actions/runs/1"
        )

    def test_legacy_statuses_are_supported(self):
        results = verifier.evaluate_required_checks(
            ["legacy"],
            [],
            [
                {
                    "context": "legacy",
                    "state": "pending",
                    "created_at": "2026-01-01T00:00:00Z",
                    "target_url": "https://example.com/check",
                    "description": "Still running.",
                }
            ],
        )
        self.assertEqual(results[0]["state"], "pending")
        self.assertEqual(results[0]["url"], "https://example.com/check")

    def test_failed_legacy_status_gets_a_github_commit_link(self):
        results = verifier.evaluate_required_checks(
            ["legacy"],
            [],
            [{"context": "legacy", "state": "failure", "description": "Tests failed."}],
            fallback_url="https://github.com/example/repo/commit/abc/checks",
        )
        self.assertEqual(results[0]["state"], "failed")
        self.assertEqual(results[0]["summary"], "Tests failed.")
        self.assertEqual(
            results[0]["url"], "https://github.com/example/repo/commit/abc/checks"
        )

    def test_same_name_from_multiple_workflow_runs_is_not_guessed(self):
        results = verifier.evaluate_required_checks(
            ["verify"],
            [
                {
                    "name": "verify",
                    "status": "completed",
                    "conclusion": "success",
                    "check_suite": {"id": 10},
                },
                {
                    "name": "verify",
                    "status": "completed",
                    "conclusion": "failure",
                    "check_suite": {"id": 11},
                },
            ],
            [],
        )
        self.assertEqual(results[0]["state"], "missing")
        self.assertIn("ambiguous", results[0]["summary"])

    def test_report_never_calls_pending_or_missing_a_pass(self):
        report = verifier.format_report(
            "a" * 40,
            [
                {
                    "name": "verify",
                    "state": "pending",
                    "summary": "Still running.",
                    "url": None,
                },
                {
                    "name": "security",
                    "state": "missing",
                    "summary": "Not yet verified.",
                    "url": None,
                },
            ],
        )
        self.assertIn("NOT YET VERIFIED", report)
        self.assertIn("pending", report)
        self.assertIn("missing", report)
        self.assertNotIn("VERIFIED: every required check succeeded.", report)

    def test_failure_summary_is_flattened_and_markdown_escaped(self):
        report = verifier.format_report(
            "a" * 40,
            [
                {
                    "name": "verify",
                    "state": "failed",
                    "summary": "Failure *detail*\nsecond line",
                    "url": "https://github.com/example/repo/actions/runs/1",
                }
            ],
        )
        self.assertIn(r"Failure \*detail\* second line", report)
        self.assertIn("https://github.com/example/repo/actions/runs/1", report)

    def test_report_is_not_verified_if_main_moves_during_checking(self):
        results = [
            {
                "name": "verify",
                "state": "successful",
                "summary": "All tests passed.",
                "url": None,
            }
        ]
        report = verifier.format_report(
            "a" * 40, results, main_still_current=False, latest_sha="b" * 40
        )
        self.assertIn("main` advanced during verification", report)
        self.assertIn("NOT YET VERIFIED", report)


if __name__ == "__main__":
    unittest.main()
