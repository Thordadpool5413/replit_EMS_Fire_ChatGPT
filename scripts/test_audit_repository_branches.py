import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from scripts.audit_repository_branches import classify, inventory

class AuditTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.cwd = Path.cwd()
        os.chdir(self.temp.name)
        self.g("init", "-b", "main")
        self.g("config", "user.name", "Test")
        self.g("config", "user.email", "test@example.invalid")
        self.base = self.commit("file.txt", "base")
    def tearDown(self):
        os.chdir(self.cwd)
        self.temp.cleanup()
    def g(self, *args):
        return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL).decode().strip()
    def commit(self, path, value):
        Path(path).write_text(value)
        self.g("add", path)
        self.g("commit", "-m", "change")
        return self.g("rev-parse", "HEAD")
    def test_reachable(self):
        tip = self.commit("file.txt", "new")
        self.assertEqual(classify(tip, self.base)["status"], "reachable_from_main")
    def test_unique_and_equivalent(self):
        self.g("switch", "-c", "feature")
        tip = self.commit("feature.txt", "retained")
        self.g("switch", "main")
        main = self.commit("other.txt", "main")
        self.assertEqual(classify(main, tip)["differentPaths"], ["feature.txt"])
        main = self.commit("feature.txt", "retained")
        self.assertEqual(classify(main, tip)["status"], "tip_changes_already_present")
    def test_unrelated(self):
        self.g("switch", "--orphan", "feed")
        tip = self.commit("feed.json", "{}")
        self.assertEqual(classify(self.base, tip)["status"], "unrelated_history_review")
    def test_inventory_counts_and_symbolic_ref(self):
        self.g("update-ref", "refs/remotes/origin/main", self.base)
        self.g("update-ref", "refs/remotes/origin/archived", self.base)
        self.g("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main")
        result = inventory()
        self.assertEqual(result["branchCountIncludingMain"], 2)
        self.assertEqual(result["counts"], {"reachable_from_main": 1})

if __name__ == "__main__":
    unittest.main()
