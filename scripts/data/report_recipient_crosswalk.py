"""Produce a read-only national recipient crosswalk at native transaction grain.

Name classification and reported parent identities are research leads, never
provider links, purchasing authority, or active opportunity assertions.
"""
import argparse
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

SOURCE = Path("artifacts/ems-territory-intelligence/build/data/federal-afg-archive-source.json")
PIN = "1cd97562e0239cbce6a22321b57b74021a9174211470d1f08c212a758c48d11a"
MUNICIPAL = re.compile(r"\b(CITY|COUNTY|TOWN|TOWNSHIP|VILLAGE|BOROUGH|MUNICIPAL|PARISH)\b", re.I)
DISTRICT = re.compile(r"\bDISTRICT\b", re.I)
NARROW_MUNICIPAL = re.compile(r"^(CITY|COUNTY|TOWN|TOWNSHIP|VILLAGE|BOROUGH|MUNICIPAL|PARISH)\b|\b(CITY|COUNTY|TOWN|TOWNSHIP|VILLAGE|BOROUGH|MUNICIPAL|PARISH)\s*(OF|,|$)", re.I)
UEI = re.compile(r"[A-Z0-9]{12}")
BASELINE = 851
REVIEW = {
    "sourceId": "TX/1537/ff167609-3950-4525-8546-6aee302fd452",
    "recipientState": "TX",
    "femaSourceUrl": "https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/ff167609-3950-4525-8546-6aee302fd452",
    "awardNumber": "EMW-2024-FG-05533",
    "recipientUei": "ENS6MKS1ZL18",
    "recipientName": "CITY OF FORT WORTH",
    "federalObligation": "1636363.63",
    "reviewedOn": "2026-12-08",
    "municipalDecisionDate": "2026-01-13",
    "municipalDecisionId": "M&C 26-0031",
    "municipalMatch": "163636.37",
    "municipalMatchFundingSource": "Emergency Medical Services Fund",
    "municipalDecisionStatus": "approved",
    "municipalDecisionSource": "https://fortworthgov.legistar.com/MeetingDetail.aspx?GUID=C2CFC947-1B99-4406-B284-7CB52CC4D39F&ID=1354714&Options=info%7C&Search=",
    "relationshipType": "corroborated_municipal_grant_approval",
    "joinBasis": "Matching legal municipality, AFG FY2024 program, and exact federal amount; council listing does not state the federal award ID.",
    "beneficiaryStatus": "not_independently_established",
    "organizationalRelationship": {
        "operator": "Fort Worth Fire Department",
        "relationship": "municipal_ems_operator",
        "scope": "City and participating member municipalities; not an award-specific beneficiary determination",
        "effectiveDate": "2025-07-01",
        "evidenceUrls": [
            "https://www.fortworthtexas.gov/departments/fire/services/ems",
            "https://www.fortworthtexas.gov/departments/fire/fire-about/service-area",
        ],
    },
    "providerRoute": None,
    "purchasingAuthorityStatus": "not_independently_established",
    "opportunityStatus": "historical_context_only",
}

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def write(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n", encoding="utf-8")

def norm(value):
    return " ".join(re.sub(r"[^A-Z0-9 ]", " ", value.upper()).split())

def classify(names):
    if any(MUNICIPAL.search(name) for name in names):
        return "municipal_name_candidate"
    if any(DISTRICT.search(name) for name in names):
        return "district_name_candidate"
    return "other_recipient"

def crosswalk(rows, worklist=None, review=REVIEW):
    by_uei = defaultdict(list)
    keys = set()
    routes = {}
    if worklist is not None:
        for identity in worklist:
            for observation in identity["observations"]:
                key = observation["nativeTransactionKey"]
                if key in routes:
                    raise ValueError("Duplicate built recipient transaction")
                routes[key] = (identity["uei"], observation)
    corroborations = []
    for row in rows:
        v = row["values"]
        uei, key = v["recipient_uei"], row["nativeObservationKey"]
        if not UEI.fullmatch(uei) or key in keys:
            raise ValueError("Invalid UEI or duplicate native transaction: " + key)
        keys.add(key)
        if worklist is not None:
            built_uei, built = routes[key]
            if built_uei != uei or built["sourceId"] != row["sourceId"]:
                raise ValueError("Built source identity differs")
        else:
            built = {}
        p = v.get("recipient_parent_uei", "")
        if not p:
            parent_status = "not_reported"
        elif p == uei:
            parent_status = "self_reported"
        elif not UEI.fullmatch(p):
            parent_status = "invalid_reported_identifier"
        else:
            parent_status = "distinct_reported_unverified"
        observation = {
            "sourceId": row["sourceId"],
            "nativeTransactionKey": key,
            "awardNumber": v["award_id_fain"],
            "sourceUrl": row["femaSourceUrl"],
            "recipientName": v["recipient_name"],
            "recipientUei": uei,
            "recipientState": row["recipientState"],
            "recipientCountyFips": row["recipientCountyFips"],
            "recipientCity": v["recipient_city_name"],
            "performanceState": row["performanceState"],
            "performanceCountyFips": row["performanceCountyFips"],
            "reportedParentUei": p,
            "reportedParentName": v.get("recipient_parent_name", ""),
            "parentStatus": parent_status,
            "actionDate": v["action_date"],
            "signedFederalObligation": v["federal_action_obligation"],
            "actionType": v["action_type_description"],
            "existingDisposition": built.get("currentDisposition", "not_measured"),
            "existingRoutes": built.get("currentRoutes", []),
            "candidateRoutes": built.get("candidateRoutes", []),
            "candidateCount": built.get("candidateCount"),
            "municipalBeneficiaryStatus": "not_established_by_recipient_identity",
            "opportunityStatus": "historical_context_only",
        }
        by_uei[uei].append(observation)
        if review and row["femaSourceUrl"] == review["femaSourceUrl"]:
            if (v["award_id_fain"], uei, v["recipient_name"], v["federal_action_obligation"], row["recipientState"], row["sourceId"]) != (review["awardNumber"], review["recipientUei"], review["recipientName"], review["federalObligation"], review["recipientState"], review["sourceId"]):
                raise ValueError("Municipal corroboration source changed")
            corroborations.append({**review, "sourceId": row["sourceId"], "nativeTransactionKey": key})
    if worklist is not None and keys != set(routes):
        raise ValueError("Built worklist does not cover exact archive population")
    if review and len(corroborations) != 1:
        raise ValueError("Expected exactly one reviewed municipal decision match")
    identities = []
    for uei, observations in sorted(by_uei.items()):
        names = sorted({r["recipientName"] for r in observations})
        states = sorted({r["recipientState"] for r in observations})
        parents = [r for r in observations if r["parentStatus"] == "distinct_reported_unverified"]
        group = classify(names)
        existing = {r["existingDisposition"] for r in observations}
        identities.append({
            "uei": uei, "legalNames": names, "states": states,
            "researchClass": group,
            "narrowMunicipalNameCandidate": any(NARROW_MUNICIPAL.search(n) for n in names),
            "reviewPriority": 1 if group == "municipal_name_candidate" else 2 if group == "district_name_candidate" else 3,
            "multipleReportedNames": len({norm(n) for n in names}) > 1,
            "multipleReportedStates": len(states) > 1,
            "distinctReportedParentUeis": sorted({r["reportedParentUei"] for r in parents}),
            "parentInRecipientWorklist": sorted({r["reportedParentUei"] for r in parents if r["reportedParentUei"] in by_uei}),
            "existingDisposition": sorted(existing),
            "observations": sorted(observations, key=lambda r: r["nativeTransactionKey"]),
        })
    identities.sort(key=lambda x: (x["reviewPriority"], x["uei"]))
    observations = [r for i in identities for r in i["observations"]]
    parent_rows = [r for r in observations if r["parentStatus"] == "distinct_reported_unverified"]
    classes = Counter(i["researchClass"] for i in identities)
    summary = {
        "uniqueUeis": len(identities),
        "transactions": len(observations),
        "jurisdictions": len({r["recipientState"] for r in observations}),
        "researchClasses": dict(classes),
        "reportedPriorMunicipalBaseline": BASELINE,
        "differenceFromPriorBaseline": classes["municipal_name_candidate"] - BASELINE,
        "priorBaselineMethodologyVerified": False,
        "narrowMunicipalNameCandidates": sum(i["narrowMunicipalNameCandidate"] for i in identities),
        "municipalClassificationRules": {"broad": MUNICIPAL.pattern, "narrow": NARROW_MUNICIPAL.pattern, "district": DISTRICT.pattern},
        "distinctParentObservations": len(parent_rows),
        "recipientIdentitiesWithDistinctParent": len({r["recipientUei"] for r in parent_rows}),
        "parentObservationsWithParentInWorklist": sum(r["reportedParentUei"] in by_uei for r in parent_rows),
        "builtWorklistJoined": worklist is not None,
        "corroboratedMunicipalDecisions": len(corroborations),
        "documentedMunicipalOperatorRelationships": sum("organizationalRelationship" in c for c in corroborations),
        "newProviderLinksPromoted": 0,
        "newActiveOpportunities": 0,
        "scope": "Read-only research classification and source-specific corroboration. No automatic beneficiary assignment, current equipment inference, or opportunity promotion.",
    }
    return identities, corroborations, summary

BENEFICIARY_REVIEWS = Path("scripts/data/evidence/municipal-beneficiary-review-20261208.json")

def bind_beneficiary_reviews(rows, reviews):
    """Corroboration only; no automatic provider, allocation or opportunity assignment."""
    if reviews["schemaVersion"] != 1:
        raise ValueError("Unexpected municipal review schema")
    source = {r["nativeObservationKey"]: r for r in rows}
    if len(source) != len(rows):
        raise ValueError("Duplicate native source key")
    seen = set()
    retained = []
    for review in reviews["records"]:
        key = review["nativeTransactionKey"]
        if key in seen or key not in source:
            raise ValueError("Duplicate or missing reviewed native key")
        seen.add(key)
        row = source[key]
        v = row["values"]
        expected = (row["sourceId"], v["award_id_fain"], v["recipient_uei"], v["recipient_name"], row["recipientState"], v["federal_action_obligation"])
        actual = tuple(review[k] for k in ("sourceId","awardNumber","recipientUei","recipientName","state","signedFederalObligation"))
        if expected != actual:
            raise ValueError("Reviewed federal context changed")
        if review["providerAssignmentAuthorized"] is not False or review["activeOpportunityAuthorized"] is not False:
            raise ValueError("Corroboration is not assignment or opportunity authorization")
        if len(review["decisionSources"]) < 2 or not all(u.startswith("https://") for u in review["decisionSources"]):
            raise ValueError("Insufficient source evidence")
        names = set()
        for party in review["reportedBeneficiaries"]:
            name = party["name"]
            if not name or name in names:
                raise ValueError("Missing or repeated beneficiary")
            names.add(name)
            allocation = party["allocation"]
            if allocation is not None:
                if allocation["verifiedPayment"] is not False or type(allocation["amount"]) not in (int,float) or allocation["amount"] < 0 or not allocation["basis"]:
                    raise ValueError("Invalid reported allocation")
        if not names:
            raise ValueError("No documented party")
        retained.append(review)
    return retained

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--built-worklist", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if hashlib.sha256(args.source.read_bytes()).hexdigest() != PIN:
        raise ValueError("Pinned source edition differs; revalidate the native archive")
    pack = read(args.source)
    if pack["schemaVersion"] != 1:
        raise ValueError("Unexpected source schema")
    result = crosswalk(pack["records"], read(args.built_worklist) if args.built_worklist else None)
    identities, decisions, summary = result
    if (summary["uniqueUeis"], summary["transactions"]) != (1280, 1376):
        raise ValueError("Pinned population differs")
    args.output.mkdir(parents=True, exist_ok=True)
    write(args.output / "municipal-decision-corroborations.json", decisions)
    beneficiary_evidence = bind_beneficiary_reviews(pack["records"], read(BENEFICIARY_REVIEWS))
    evidence_by_key = {r["nativeTransactionKey"]: r for r in beneficiary_evidence}
    for identity in identities:
        for observation in identity["observations"]:
            evidence = evidence_by_key.get(observation["nativeTransactionKey"])
            if evidence:
                observation["municipalBeneficiaryReview"] = evidence
    summary["additionalBeneficiaryReviews"] = len(beneficiary_evidence)
    summary["reportedBeneficiaryParties"] = sum(len(r["reportedBeneficiaries"]) for r in beneficiary_evidence)
    summary["regionalMultiBeneficiaryReviews"] = sum(len(r["reportedBeneficiaries"]) > 1 for r in beneficiary_evidence)
    write(args.output / "recipient-crosswalk.json", identities)
    write(args.output / "municipal-review-worklist.json", [x for x in identities if x["reviewPriority"] <= 2])
    write(args.output / "award-beneficiary-corroborations.json", beneficiary_evidence)
    write(args.output / "recipient-crosswalk-summary.json", summary)
    print(json.dumps(summary, sort_keys=True))

if __name__ == "__main__":
    main()
