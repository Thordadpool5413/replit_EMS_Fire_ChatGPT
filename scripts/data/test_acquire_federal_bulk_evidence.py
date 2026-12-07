import csv
import tempfile
import unittest
import zipfile
from pathlib import Path
from acquire_federal_bulk_evidence import request_body,select_rows,safe_url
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
if __name__=="__main__":unittest.main()
