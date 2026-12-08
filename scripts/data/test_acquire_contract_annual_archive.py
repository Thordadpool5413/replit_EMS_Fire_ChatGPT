import unittest
from acquire_contract_annual_archive import fiscal_year,archive_for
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
if __name__=="__main__":unittest.main()
