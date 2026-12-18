"""Trace independent federal editions and exact already-associated award copies.

This is a read-only build audit, not new source acquisition, provider matching,
or a claim of rendered delivery. Only counts and source file names are emitted.
"""
from collections import Counter, defaultdict
from urllib.parse import quote
from validate_source_value_delivery import leaves, read

EDITIONS = {
    "federalAwardDetail": ("federal-award-details.json", "contract"),
    "federalGrantDetail": ("federal-afg-award-details.json", "grant"),
    "federalGrantArchive": ("federal-afg-archive.json", "grant"),
}


def audit_federal_field_paths(root, states, field, declared):
    by_url = {}
    independent = Counter()
    held = Counter()
    edition_counts = {}
    for prefix, (name, kind) in EDITIONS.items():
        edition = read(root / name)
        index = {}
        for row in edition["records"]:
            url = ("https://www.usaspending.gov/award/" + quote(row["id"], safe="")
                   if kind == "contract" else row["femaSourceUrl"])
            assert url not in index, (name, "Duplicate native identity")
            index[url] = row
            independent.update(prefix + "." + v["field"] for v in leaves(row))
        by_url[prefix] = index
        edition_counts[prefix] = len(index)
        if kind == "contract":
            for row in edition.get("heldCountyConflicts", []):
                url = "https://www.usaspending.gov/award/" + quote(row["id"], safe="")
                assert url not in index, "Held conflict cannot be an admitted award"
                held.update(prefix + "." + v["field"] for v in leaves(
                    {"annualObservations": row.get("annualObservations", [])}))
    linked = Counter()
    linked_records = defaultdict(set)
    state_counts = {}
    registered = {v["field"] for v in declared.values() if v["group"] == "retained-awards"}
    for state in states:
        awards = read(root / ("awards-" + state + ".json"))["byProvider"]
        observed = Counter()
        for events in awards.values():
            for event in events:
                url = event["source"]["url"]
                for prefix, index in by_url.items():
                    expected = index.get(url)
                    actual = event.get(prefix)
                    # Association is already established by the state award loader.
                    assert actual == expected, (state, prefix, "Missing or changed attached federal source detail")
                    if actual is not None:
                        linked_records[prefix].add(url)
                        observed.update(prefix + "." + v["field"] for v in leaves(actual))
        mapped = field["states"][state]["mapped"]
        actual = {k.split(":", 1)[1]: n for k, n in mapped.items()
                  if k.startswith("retained-awards:federal")
                  and k.split(":", 1)[1].split(".", 1)[0] in EDITIONS}
        expected = {k: n for k, n in observed.items() if k in registered}
        assert actual == expected, (state, "Native attached federal field projection mismatch")
        linked.update(observed)
        state_counts[state] = sum(expected.values())
    paths = {}
    for key, v in declared.items():
        path = v["field"]
        prefix = path.split(".", 1)[0]
        if v["group"] not in ("funding", "retained-awards") or prefix not in EDITIONS:
            continue
        paths[key] = {
            "sourceEdition": EDITIONS[prefix][0],
            "independentEditionOccurrences": independent[path],
            "heldArchiveOccurrences": held[path],
            "attachedProviderOccurrences": linked[path],
        }
    return {
        "scope": "Built independent federal editions and exact attached award copies, not raw archive completeness or rendered delivery.",
        "editionRecords": edition_counts,
        "attachedUniqueRecords": {k: len(linked_records[k]) for k in EDITIONS},
        "stateAttachedRegisteredOccurrences": state_counts,
        "paths": paths,
    }


def classify_unobserved(field, trace):
    if trace is not None:
        if trace["attachedProviderOccurrences"]:
            status = "attached_value_missing_from_this_projection"
            action = "Trace the exact attached native record through this projection and correct any lost value."
        elif trace["independentEditionOccurrences"] or trace["heldArchiveOccurrences"]:
            status = "independent_federal_evidence_without_provider_value"
            action = "Verify independent geographic delivery and exact recipient or end-user relationship. Do not assign by proximity."
        else:
            status = "not_populated_in_checked_federal_editions"
            action = "Review original source edition and reporting scope; do not infer absence elsewhere."
        return {"investigationStatus": status, "federalTrace": trace, "action": action}
    # NFIRS and NERIS incident contracts provide exact native department counts,
    # reporting period and provenance only. Generic DepartmentMetric optional
    # fields remain registered but are not values their retained schemas supply.
    # This classification applies only to unobserved paths of those two native
    # groups; generic operations and financial/clinical paths still require review.
    native_incident_optional = {
        "clinicalObservation.cohort", "clinicalObservation.denominator", "clinicalObservation.kind",
        "clinicalObservation.measureId", "clinicalObservation.numerator", "clinicalObservation.reporter",
        "clinicalObservation.scope", "comparison", "denialPayer", "format", "reportedComparison", "source.excerpt"
    }
    if field["group"] in ("neris-native-metrics", "nfirs-native-metrics") and field["field"] in native_incident_optional:
        return {"investigationStatus":"not_applicable_to_native_incident_contract",
                "action":"Native report-row count contract supplies no clinical measure, denial payer, apparatus comparison, alternate numeric format or source excerpt. Preserve registered optional path and do not infer a value."}
    if field["group"] == "brief-status" and field["field"] == "unavailable[]":
        return {"investigationStatus": "conditional_source_failure_diagnostic",
                "action": "Exercise unavailable source fixtures; do not manufacture failures in successful builds."}
    return {"investigationStatus": "source_specific_review_required",
            "action": "Inspect exact source, field eligibility, transformation and consumer; distinguish conditional absence from disconnected delivery."}
