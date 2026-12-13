import unittest
from acquire_contract_annual_archive import fiscal_year,archive_for,new_checkpoint,load_checkpoint,ordered_archives,ordered_rest,record_attempt
from pathlib import Path
from tempfile import TemporaryDirectory
import json
class ArchiveTest(unittest.TestCase):
    def test_fiscal_year_and_exact_archive(self):
        self.assertEqual(fiscal_year("2024-10-01"),2025)
        self.assertEqual(fiscal_year("2024-09-30"),2024)
        def fetch(url,body):
            self.assertEqual(body,{"agency":9,"fiscal_year":2025,"type":"contracts"})
            good={"fiscal_year":2025,"type":"contracts","agency_name":"Example","file_name":"FY2025_123_Contracts_Full_20261106.zip","updated_date":"2026-11-06","url":"https://files.usaspending.gov/award_data_archive/FY2025_123_Contracts_Full_20261106.zip"}
            return {"monthly_files":[good,{**good,"file_name":"FY2025_124_Contracts_Full_20261106.zip"},{**good,"agency_name":"Other"}]}
        _,r=archive_for("123","Example",2025,{"123":{"name":"Example","toptier_agency_id":9}},fetch)
        self.assertEqual(len(r),1)
        with self.assertRaises(ValueError):archive_for("123","Other",2025,{"123":{"name":"Example","toptier_agency_id":9}},fetch)
class ResumeTest(unittest.TestCase):
    def test_unattempted_work_precedes_retries(self):
        state=new_checkpoint("pin")
        a=("045","Equal Employment Opportunity Commission",2026)
        b=("050","Securities and Exchange Commission",2026)
        groups={a:["A"],b:["B"]}
        record_attempt(state,"archives","contract-045-FY2026","unavailable_or_unverified")
        self.assertEqual(ordered_archives(groups,state),[b,a])
        record_attempt(state,"rest","A","unavailable_or_unverified")
        self.assertEqual(ordered_rest({"A","B"},state),["B","A"])

    def test_complete_target_scan_skipped_until_refresh_or_target_change(self):
        state=new_checkpoint("pin")
        a=("045","Example",2026)
        record_attempt(state,"archives","contract-045-FY2026","downloaded",scannedTargets=["A"],archiveSha256="sha",fileUrl="https://files.usaspending.gov/example.zip")
        self.assertEqual(ordered_archives({a:["A"]},state),[])
        self.assertEqual(ordered_archives({a:["A"]},state,True),[a])
        self.assertEqual(ordered_archives({a:["A","B"]},state),[a])

    def test_checkpoint_persisted_and_pinned(self):
        state=new_checkpoint("pin")
        record_attempt(state,"rest","A","retrieved")
        with TemporaryDirectory() as tmp:
            p=Path(tmp)/"checkpoint.json"
            p.write_text(json.dumps(state))
            self.assertEqual(load_checkpoint(p,"pin"),state)
            with self.assertRaises(ValueError):
                load_checkpoint(p,"different")

if __name__=="__main__":unittest.main()
