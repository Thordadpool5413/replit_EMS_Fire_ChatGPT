# Bulk acquisition terminal recovery

The seven exact previously submitted federal download jobs have now returned terminal failed responses. The original acquisition ZIP SHA-256 has been independently verified. The retained response objects are in federal-bulk-terminal-receipts-2026-12-07.json. No CSV source bytes were recovered. Resume rather than repeat the existing jobs. The annual archive request previously used the public top-tier profile agency ID and returned HTTP 400. The official archive contract requires the archive agency catalog's toptier_agency_id from /api/v2/bulk_download/list_agencies/. Resolve DHS by code 070 and exact name, then query the annual archive. Do not assume the ID from a profile endpoint or a failed request. The correction is independent of provider attribution and production release. Tests establish request and resumption semantics; live acquisition remains unverified until receipts are inspected.

Official contracts:
https://github.com/fedspendingtransparency/usaspending-api/blob/master/usaspending_api/api_contracts/contracts/v2/bulk_download/list_agencies.md
https://github.com/fedspendingtransparency/usaspending-api/blob/master/usaspending_api/api_contracts/contracts/v2/bulk_download/list_monthly_files.md
