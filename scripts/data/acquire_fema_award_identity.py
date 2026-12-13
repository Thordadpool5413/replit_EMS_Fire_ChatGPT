"""Acquire targeted USAspending award evidence for the existing held-record worklist.

Award identity and legal recipient evidence are NOT operating-provider attribution.
No canonical links, funding totals, public profile data, or source dispositions are changed.
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError

ENDPOINT = "https://api.usaspending.gov/api/v2/search/spending_by_award/"
SEARCH_START = "2007-10-01"
FIELDS = ["Award ID", "generated_internal_id", "Recipient Name", "Recipient UEI",
          "Recipient DUNS Number", "recipient_id", "Recipient Location",
          "Primary Place of Performance", "Awarding Agency", "Awarding Sub Agency",
          "Funding Agency", "Funding Sub Agency", "primary_assistance_listing",
          "Start Date", "End Date", "Last Modified Date", "Description"]
ROOT = Path("generated-artifacts/provider-intelligence")
LIMIT = 25
MAX_PAGES = 20
STATES = set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split())

def utcnow():
    return datetime.now(timezone.utc)

def normalize_award(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 /_.-]{0,119}", value.strip()):
        return None
    return value.strip().upper()

def worklist(path):
    groups = defaultdict(list)
    invalid = []
    seen = set()
    with path.open(encoding="utf-8") as stream:
        for line in stream:
            row = json.loads(line)
            if row.get("dataset") != "funding-afg":
                continue
            source_id = row["sourceId"]
            if source_id in seen:
                raise ValueError("Duplicate held FEMA source ID")
            seen.add(source_id)
            review = row["retainedIdentityReview"]
            award = normalize_award(review.get("awardNumber"))
            item = {"sourceId": source_id, "sourceState": row["sourceState"],
                    "sourceStatus": row["status"], "fiscalYear": review["fiscalYear"],
                    "femaRecipient": review["recipient"], "femaAwardNumber": review["awardNumber"],
                    "femaSourceUrl": review["sourceUrl"]}
            if award:
                groups[award].append(item)
            else:
                invalid.append(dict(item, evidenceStatus="invalid_native_award_id"))
    return dict(groups), invalid

def request_body(award, page, through):
    if normalize_award(award) != award or not 1 <= page <= MAX_PAGES:
        raise ValueError("Invalid exact award query")
    return {"filters": {"award_type_codes": ["02", "03", "04", "05"],
                        "award_ids": ['"' + award + '"'],
                        "program_numbers": ["97.044"],
                        "time_period": [{"start_date": SEARCH_START, "end_date": through}]},
            "fields": FIELDS, "limit": LIMIT, "page": page,
            "sort": "Award ID", "order": "asc", "subawards": False}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def fetch(body):
    request = Request(ENDPOINT, data=json.dumps(body).encode(),
                      headers={"Content-Type": "application/json", "Accept": "application/json",
                               "User-Agent": "TerritoryIntelligenceAwardEvidence/1.0"}, method="POST")
    for attempt in range(3):
        try:
            with build_opener(NoRedirect()).open(request, timeout=15) as response:
                payload = response.read(2_000_001)
                if len(payload) > 2_000_000:
                    raise ValueError("Federal award response exceeds bound")
                return json.loads(payload)
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)

def validate_page(payload, award, page):
    if not isinstance(payload, dict):
        raise ValueError("Invalid award response")
    meta, rows = payload.get("page_metadata"), payload.get("results")
    if (payload.get("spending_level") != "awards" or payload.get("limit") != LIMIT
        or not isinstance(meta, dict) or type(meta.get("page")) is not int or meta["page"] != page
        or type(meta.get("hasNext")) is not bool or not isinstance(rows, list)
        or len(rows) > LIMIT or (meta["hasNext"] and len(rows) != LIMIT)):
        raise ValueError("Incomplete or malformed award page")
    for row in rows:
        if not isinstance(row, dict) or normalize_award(row.get("Award ID")) != award:
            raise ValueError("Nonexact award returned; no match may be promoted")
        identifier = row.get("generated_internal_id")
        if not isinstance(identifier, str) or not re.fullmatch(r"ASST_NON_[A-Za-z0-9_-]{1,220}", identifier):
            raise ValueError("Invalid native federal assistance ID")
    return rows, meta["hasNext"]

def verify_pages(pages, award):
    if not isinstance(pages, list) or not 1 <= len(pages) <= MAX_PAGES:
        raise ValueError("Invalid federal page sequence")
    by_id = {}
    for page, payload in enumerate(pages, 1):
        rows, more = validate_page(payload, award, page)
        if more != (page < len(pages)):
            raise ValueError("Incomplete or nonterminal federal page sequence")
        for row in rows:
            key = row["generated_internal_id"]
            if key in by_id:
                raise ValueError("Duplicate/nonprogressing federal award result")
            by_id[key] = row
    return list(by_id.values())

def acquire(award, through, fetcher=fetch):
    pages = []
    for page in range(1, MAX_PAGES+1):
        payload = fetcher(request_body(award, page, through))
        _, more = validate_page(payload, award, page)
        pages.append(payload)
        if not more:
            verify_pages(pages, award)
            return pages
        time.sleep(0.15)
    raise ValueError("Pagination cap reached; award acquisition incomplete")

def classify(item, records, group):
    # Same number in different source states or award years is not globally unique evidence.
    native_scope = {(r["sourceState"], r["fiscalYear"], r["femaRecipient"].strip().casefold()) for r in group}
    candidates = []
    for row in records:
        location = row.get("Recipient Location")
        listing = row.get("primary_assistance_listing")
        if not isinstance(location, dict):
            location = {}
        if not isinstance(listing, dict):
            listing = {}
        uei, duns = row.get("Recipient UEI"), row.get("Recipient DUNS Number")
        agency = row.get("Awarding Sub Agency")
        supported = (listing.get("cfda_number") == "97.044"
                     and isinstance(agency, str) and agency.strip().casefold() == "federal emergency management agency"
                     and location.get("location_country_code") == "USA"
                     and item["sourceState"] in STATES and location.get("state_code") == item["sourceState"])
        candidates.append({"federalAwardId": row["generated_internal_id"], "fain": row["Award ID"],
                           "recipientName": row.get("Recipient Name"),
                           "recipientUei": uei if isinstance(uei, str) and re.fullmatch(r"[A-Z0-9]{12}", uei) else None,
                           "historicalDuns": duns if isinstance(duns, str) and re.fullmatch(r"[0-9]{9}", duns) else None,
                           "federalRecipientId": row.get("recipient_id"), "recipientLocation": location,
                           "placeOfPerformance": row.get("Primary Place of Performance"),
                           "assistanceListing": listing, "awardingSubAgency": agency,
                           "startDate": row.get("Start Date"), "endDate": row.get("End Date"),
                           "sourceUrl": "https://www.usaspending.gov/award/" + row["generated_internal_id"],
                           "awardContextCorroborated": supported})
    if not candidates:
        status = "no_exact_award_returned"
    elif len(candidates) != 1 or len(native_scope) != 1:
        status = "ambiguous_native_award"
    elif not candidates[0]["awardContextCorroborated"]:
        status = "award_context_requires_review"
    else:
        status = "exact_award_recipient_evidence"
    return dict(item, evidenceStatus=status, federalCandidates=candidates,
                operatingProviderVerified=False, exceptionClosed=False)

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()

def atomic(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, indent=2, sort_keys=True)+"\n", encoding="utf-8")
    temp.replace(path)

def cached(path, award, age_hours, now):
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        checked = datetime.fromisoformat(data["checked"])
        if (data["schemaVersion"] != 2 or data.get("searchStart") != SEARCH_START or data["award"] != award or data["endpoint"] != ENDPOINT
            or not timedelta(0) <= now-checked <= timedelta(hours=age_hours)
            or digest(data["pages"]) != data["payloadSha256"]):
            return None
        verify_pages(data["pages"], award)
        return data
    except (OSError, KeyError, TypeError, ValueError):
        return None

def run(input_path, output, cache, budget, age_hours, state=None, fetcher=fetch):
    groups, invalid = worklist(input_path)
    now = utcnow()
    checked, failed, pending = 0, 0, 0
    consecutive_errors = 0
    receipts = []
    for award, group in sorted(groups.items()):
        if state and not any(item["sourceState"] == state for item in group):
            continue
        path = cache / (hashlib.sha256(award.encode()).hexdigest()+".json")
        data = cached(path, award, age_hours, now)
        if data is None and checked < budget and consecutive_errors < 3:
            checked += 1
            try:
                pages = acquire(award, now.date().isoformat(), fetcher)
                data = {"schemaVersion": 2, "searchStart": SEARCH_START, "award": award, "endpoint": ENDPOINT,
                        "checked": utcnow().isoformat(), "throughDate": now.date().isoformat(),
                        "pages": pages, "payloadSha256": digest(pages)}
                atomic(path, data)
                consecutive_errors = 0
            except (OSError, ValueError) as exc:
                failed += 1
                consecutive_errors += 1
                receipts.extend(dict(item, evidenceStatus="acquisition_unavailable",
                                     errorType=type(exc).__name__, httpStatus=exc.code if isinstance(exc, HTTPError) else None, operatingProviderVerified=False,
                                     exceptionClosed=False) for item in group)
                continue
        if data is None:
            pending += len(group)
            continue
        records = verify_pages(data["pages"], award)
        for item in group:
            receipts.append(dict(classify(item, records, group), checked=data["checked"],
                                 payloadSha256=data["payloadSha256"], endpoint=ENDPOINT))
    invalid = [dict(item, operatingProviderVerified=False, exceptionClosed=False)
               for item in invalid if not state or item["sourceState"] == state]
    receipts.extend(invalid)
    summary = {"schemaVersion": 1, "scope": "Held FEMA award identity evidence only; not provider attribution",
               "sourceWorklistSha256": hashlib.sha256(input_path.read_bytes()).hexdigest(),
               "stateFilter": state, "searchStart": SEARCH_START, "olderAwardsRequireBulkAcquisition": True, "newAwardQueries": checked, "failedAwardQueries": failed,
               "pendingSourceRows": pending, "evidenceRows": len(receipts),
               "evidenceStatuses": dict(Counter(row["evidenceStatus"] for row in receipts)),
               "providerRelationshipsClosed": 0, "records": receipts}
    atomic(output, summary)
    return summary

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT/"source-destination-record-exceptions.jsonl")
    parser.add_argument("--output", type=Path, default=ROOT/"fema-federal-award-evidence.json")
    parser.add_argument("--cache", type=Path, default=ROOT/"fema-award-source-cache")
    parser.add_argument("--limit", type=int, default=10, help="Maximum new exact award requests, not source rows")
    parser.add_argument("--max-age-hours", type=int, default=168)
    parser.add_argument("--state", choices=sorted(STATES))
    args = parser.parse_args()
    if not 1 <= args.limit <= 100 or not 1 <= args.max_age_hours <= 720:
        parser.error("Use 1-100 awards and 1-720 cache freshness hours")
    result = run(args.input, args.output, args.cache, args.limit, args.max_age_hours, args.state)
    print(json.dumps({k:v for k,v in result.items() if k != "records"}, sort_keys=True))
