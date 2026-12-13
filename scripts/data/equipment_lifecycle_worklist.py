"""Build a resumable equipment recovery queue from the existing canonical build.

These are source/consumer review leads, not accepted new assets or qualified sales.
A present value is not proof of original-source validity or runtime presentation.
"""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

# Exact 34 unobserved equipment pathways from main 49f82b7332ffbf7d6cca71982d45fc97eebdd1a9,
# provider-intelligence-gaps artifact 16660650112. Keep this cohort stable as values recover.
GROUPS = {
    "station-directory": ("assetContext.allocations[].stationAddress", "assetContext.allocations[].stationDirectoryUrl", "assetContext.allocations[].stationNumber"),
    "available-funding": tuple("assetContext.capitalProject."+x for x in ("availableFundingAmount","availableFundingAsOf","availableFundingBasis")),
    "remaining-quantity": tuple("assetContext.capitalProject."+x for x in ("remainingPurchaseQuantity","remainingQuantityAsOf","remainingQuantityBasis")),
    "supplier-eligibility": tuple("assetContext.capitalProject."+x for x in ("eligibilityBasis","eligibilityCheckedOn","eligibilitySourceUrl","supplierEligibility")),
    "purchasing-restrictions": tuple("assetContext.capitalProject."+x for x in ("restrictionDisposition","restrictionsBasis","restrictionsCheckedOn","restrictionsSourceUrl")),
    "project-milestones": tuple("assetContext.capitalProject."+x for x in ("nextMilestone","nextMilestoneOn","purchasingWindow")),
    "notice-and-addenda": tuple("assetContext.capitalProject."+x for x in ("addendaCheckedOn","noticeAddendaBasis","noticeAddendaSourceUrl","noticeDeadline","noticeDeadlineAt","noticeId","noticeStatus","noticeStatusSourceUrl","noticeSubmissionChannel","noticeTimeZone","officialStatusCheckedOn")),
    "asset-expiration": ("batteriesExpireOn","padsExpireOn","warrantyEnds"),
}
SOURCES = {
    "station-directory":"Official station directory plus explicit asset-to-station allocation record; never join by apparatus label or proximity.",
    "available-funding":"Current official project-specific uncommitted balance, date and basis; approved CIP, grant or package ceiling is not a balance.",
    "remaining-quantity":"Official exact procurement line balance, quantity, date and basis; do not subtract unrelated orders or deliveries.",
    "supplier-eligibility":"Official eligibility terms and checked date for the exact notice; do not infer vendor eligibility.",
    "purchasing-restrictions":"Official procurement restrictions and checked date; named-vendor and sole-source routes remain restricted.",
    "project-milestones":"Current adopted capital plan, authorized schedule or project-specific milestone; not an inferred purchasing deadline.",
    "notice-and-addenda":"Exact official notice, latest addenda, status, deadline, timezone and submission channel; no stale active claim.",
    "asset-expiration":"Device-specific warranty, asset record or consumable expiry record; model-level guidance is not device-specific expiration.",
}
PATH_GROUP = {path: group for group, paths in GROUPS.items() for path in paths}
assert len(PATH_GROUP) == 34
LIFECYCLE_FIELDS = ("manufacturer","model","quantity","acquiredOn","lastPurchasedOn","approvedOn","paidOn","serviceEnds","warrantyEnds","padsExpireOn","batteriesExpireOn","assetContext.events[]","assetContext.allocations[]","assetContext.serviceTerm","assetContext.capitalProject")

def field_values(row, path):
    values = [row]
    for token in path.split("."):
        many = token.endswith("[]")
        name = token[:-2] if many else token
        next_values = []
        for value in values:
            if not isinstance(value, dict) or name not in value:
                continue
            item = value[name]
            if many:
                if isinstance(item, list):
                    next_values.extend(item)
            else:
                next_values.append(item)
        values = next_values
    return [v for v in values if v is not None and v != "" and v != [] and v != {}]

def route(provider):
    ref = provider["ref"]
    return ref["state"] + "/" + ref["source"] + "/" + ref["id"]

def digest(row):
    return sha256(json.dumps(row, sort_keys=True, separators=(",",":"), ensure_ascii=False).encode()).hexdigest()

def build_worklist(snapshot, fields, expected_profiles):
    population = {route(p): p for p in snapshot["population"]}
    assert len(population) == len(snapshot["population"]) == expected_profiles
    declared = {f["field"]: f for f in fields if f["group"] == "equipment"}
    assert set(PATH_GROUP) <= set(declared), "Original equipment path missing from field registry"
    providers = {route(p): p for p in snapshot["providers"]}
    assert len(providers) == len(snapshot["providers"]) == snapshot["providerCount"]
    assert set(providers) <= set(population)
    assert sum(len(p["equipment"]) for p in providers.values()) == snapshot["equipmentRecordCount"]
    counts = Counter()
    asset_counts = Counter()
    by_state = {p["ref"]["state"]: {"directoryProviders":0,"equipmentProviders":0,"equipmentRecords":0,"assetObservations":0,"assetProviders":0} for p in population.values()}
    for p in population.values():
        by_state[p["ref"]["state"]]["directoryProviders"] += 1
    work = []
    for key, provider in sorted(providers.items()):
        state = provider["ref"]["state"]
        geography = sorted(c["fips"] for c in population[key]["associatedCounties"])
        assert geography == sorted(c["fips"] for c in provider["associatedCounties"]), key
        by_state[state]["equipmentProviders"] += 1
        seen_asset = False
        duplicates = Counter()
        for row in provider["equipment"]:
            by_state[state]["equipmentRecords"] += 1
            context = row.get("assetContext")
            project = (context or {}).get("capitalProject") or {}
            present = {path for path in PATH_GROUP if field_values(row,path)}
            counts.update(present)
            if not context:
                continue
            seen_asset = True
            by_state[state]["assetObservations"] += 1
            asset_counts.update(present)
            row_digest = digest(row)
            duplicates[row_digest] += 1
            source = row["source"]
            work.append({
                "observationKey": key + "/" + row_digest + "/" + str(duplicates[row_digest]),
                "providerRoute": key, "providerName": provider["name"], "state": state,
                "directoryCountyAssociations": geography,
                "category": row["category"], "reportedStatus": row["status"],
                "assetScope": context["scope"], "quantityBasis": context["quantityBasis"],
                "source": {"url":source["url"],"date":source["date"],"label":source["label"]},
                "nativeProjectId": project.get("projectId"), "nativeSourceRecordId": project.get("sourceRecordId"),
                "nativeScopeId": project.get("scopeId"),
                "structuredLifecycleFieldsPresent": [p for p in LIFECYCLE_FIELDS if field_values(row,p)],
                "originalPathReview": {path: (
                    "structured_candidate_needs_original_and_consumer_verification" if path in present
                    else "no_structured_value_in_this_observation"
                ) for path in sorted(PATH_GROUP)},
                "sourceResearchGroups": sorted({PATH_GROUP[p] for p in PATH_GROUP if p not in present}),
                "sourceReview": "pending", "runtimeReview": "pending",
            })
        if seen_asset:
            by_state[state]["assetProviders"] += 1
    paths = [{
        "path":"equipment:"+path,"sourceGroup":group,"requiredSource":SOURCES[group],
        "structuredRowsWithValue":counts[path],"assetRowsWithValue":asset_counts[path],
        "projectedOccurrences":declared[path]["occurrences"],
        "disposition":"structured_value_requires_independent_source_and_consumer_review" if counts[path] else "source_specific_review_required",
        "sourceAbsenceEstablished":False,"consumerCertified":False,
    } for path,group in sorted(PATH_GROUP.items())]
    assert len(work) == sum(v["assetObservations"] for v in by_state.values())
    assert len({r["observationKey"] for r in work}) == len(work)
    return {"schemaVersion":1,"scope":"Canonical equipment build audit and retained source research queue. Directory county associations are not asset locations. Counts are observations, not devices. No new source acquisition, qualification, original-source or runtime certification.",
        "originalCohortArtifact":16660650112,
        "directoryProviders":expected_profiles,"jurisdictions":len(by_state),
        "equipmentProviders":len(providers),"equipmentRecords":snapshot["equipmentRecordCount"],
        "assetLifecycleObservations":len(work),"assetLifecycleProviders":sum(v["assetProviders"] for v in by_state.values()),
        "originalEquipmentPaths":len(paths),"paths":paths,"byState":by_state,"observations":work}

def write_worklist(root, out, fields, expected_profiles):
    snapshot = json.loads((Path(root)/"equipment-evidence-priority.json").read_text())
    result = build_worklist(snapshot, fields, expected_profiles)
    (Path(out)/"asset-lifecycle-recovery-worklist.json").write_text(json.dumps(result, indent=2, sort_keys=True)+"\n")
    return {k: result[k] for k in ("directoryProviders","jurisdictions","equipmentProviders","equipmentRecords","assetLifecycleObservations","assetLifecycleProviders","originalEquipmentPaths")}
