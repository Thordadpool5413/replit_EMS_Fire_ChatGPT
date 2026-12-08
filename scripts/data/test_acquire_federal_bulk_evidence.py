import csv
import tempfile
import unittest
import zipfile
from pathlib import Path
from acquire_federal_bulk_evidence import request_body,select_rows,safe_url,download_batch,archive_manifest,API
class BulkEvidenceTests(unittest.TestCase):
    def test_exact_filters(self):
        x=request_body("grants",["EMW-2024-FG-00001"])
        self.assertEqual(x["filters"]["award_ids"],['"EMW-2024-FG-00001"'])
        self.assertEqual(x["filters"]["program_numbers"],["97.044"])
        with self.assertRaises(ValueError):request_body("contracts",['" OR *'])
        with self.assertRaises(ValueError):safe_url("https://files.usaspending.gov.example.com/a.zip")
    def test_csv_native_keys_and_negative_values(self):
        fields=["contract_award_unique_key","contract_transaction_unique_key","award_id_piid","recipient_name","recipient_state_code","action_date","federal_action_obligation"]
        key="CONT_AWD_TEST_1234_-NONE-_-NONE-"
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"sample.zip"
            with zipfile.ZipFile(p,"w") as z:z.writestr("Contracts_PrimeTransactions_test.csv",",".join(fields)+"\n"+key+",native-001,TEST,EXAMPLE,FL,2024-01-01,-25.00\nUNRELATED,native-002,TEST,EXAMPLE,FL,2024-01-01,5.00\n")
            rows,counts=select_rows(p,"contracts",{key:{"piid":"TEST","recipient":"EXAMPLE"}},{"archiveSha256":"a"*64,"fileUrl":"https://files.usaspending.gov/test.zip"})
            self.assertEqual(counts["selected"],1)
            self.assertEqual(rows[0]["nativeTransactionKey"],"native-001")
            self.assertEqual(rows[0]["values"]["federal_action_obligation"],"-25.00")
    def test_fema_exact_program_and_recipient(self):
        fields="assistance_award_unique_key,award_id_fain,recipient_name,recipient_state_code,cfda_number,recipient_duns"
        fain="EMW-2024-FG-00001"
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"sample.zip"
            with zipfile.ZipFile(p,"w") as z:z.writestr("Assistance_PrimeAwardSummaries_test.csv",fields+"\nASST_NON_TEST,"+fain+",CITY TEST,FL,97.044,001234567\nASST_NON_OTHER,"+fain+",OTHER,FL,97.044,001234568\n")
            rows,counts=select_rows(p,"grants",{fain:{"sourceId":"FL/0/test","sourceState":"FL","femaRecipient":"CITY TEST"}},{"archiveSha256":"b"*64,"fileUrl":"https://files.usaspending.gov/test.zip"})
            self.assertEqual(len(rows),1);self.assertEqual(counts["native_context_conflict"],1)
            self.assertEqual(rows[0]["values"]["recipient_duns"],"001234567")
    def test_pending_jobs_resume_without_resubmitting(self):
        with tempfile.TemporaryDirectory() as d:
            out=Path(d)
            file="sample.zip"
            url=API+"/api/v2/download/status?file_name="+file
            body=request_body("contracts",["TEST"])
            submission={"file_name":file,"status_url":url,"download_request":body}
            calls=[]
            def first(endpoint,request=None):
                calls.append(endpoint)
                if request is not None:return submission
                return {"file_name":file,"status":"running"}
            path,receipt=download_batch("contracts",["TEST"],out,"contracts-1",fetch=first,sleep=lambda _:None,poll_limit=1)
            self.assertIsNone(path);self.assertEqual(receipt["status"],"pending_download")
            self.assertTrue((out/"contracts-1-job.json").exists())
            def resume(endpoint,request=None):
                self.assertIsNone(request);self.assertEqual(endpoint,url)
                return {"file_name":file,"status":"finished","total_rows":1,"file_url":"https://files.usaspending.gov/"+file}
            path,receipt=download_batch("contracts",["TEST"],out,"contracts-1",fetch=resume,downloader=lambda *_:("a"*64,10),sleep=lambda _:None,poll_limit=1)
            self.assertEqual(receipt["status"],"downloaded");self.assertEqual(len(receipt["polls"]),2)
            self.assertEqual(len(calls),2)
    def test_archive_uses_exact_agency_reference(self):
        def fetch(endpoint,body=None):
            if endpoint.endswith("/list_agencies/"):
                self.assertEqual(body,{"type":"award_agencies"})
                return {"agencies":{"cfo_agencies":[{"toptier_agency_id":88,"toptier_code":"070","name":"Department of Homeland Security"}],"other_agencies":[],"sub_agencies":[]}}
            self.assertEqual(body,{"agency":88,"fiscal_year":2025,"type":"assistance"})
            return {"monthly_files":[{"agency_name":"Department of Homeland Security","type":"assistance","fiscal_year":2025,"file_name":"FY2025_DHS_Assistance_Full_test.zip","updated_date":"2026-01-01","url":"https://files.usaspending.gov/FY2025_DHS_Assistance_Full_test.zip"}]}
        receipt,rows=archive_manifest(2025,fetch)
        self.assertEqual(receipt["request"]["agency"],88);self.assertEqual(len(rows),1)
    def test_terminal_failure_remains_terminal_on_resume(self):
        with tempfile.TemporaryDirectory() as d:
            out=Path(d)
            file="sample.zip";url=API+"/api/v2/download/status?file_name="+file
            def fetch(endpoint,body=None):
                if body is not None:return {"file_name":file,"status_url":url,"download_request":body}
                return {"file_name":file,"status":"failed","message":"An error occurred."}
            path,receipt=download_batch("contracts",["TEST"],out,"contracts-1",fetch=fetch,sleep=lambda _:None,poll_limit=1)
            self.assertIsNone(path);self.assertEqual(receipt["status"],"terminal_failed")
            path,second=download_batch("contracts",["TEST"],out,"contracts-1",fetch=lambda *_:self.fail("Terminal job must not be resubmitted"),poll_limit=1)
            self.assertIsNone(path);self.assertEqual(second,receipt)
if __name__=="__main__":unittest.main()
