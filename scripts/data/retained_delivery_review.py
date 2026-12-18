"""Independent comparison of retained adapter inputs, county membership and state shards."""
import gzip
import json
from collections import Counter, defaultdict


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def investigate_inputs(root, out, revision, investigations):
    path = out / "build-loader-reads.json"
    if not path.exists():
        return
    receipt = read(path)
    assert receipt["sourceCommit"] == revision
    sources = receipt.get("retainedPathReview")
    if not sources:
        return
    # Reconstruct eligibility independently from the historical ledger.
    records = read(root / "reconciliation-source-historical-stations.json")["records"]
    for scope, group, field in (
        ("historical-site-measures", "historical-station-details", "figures.Trucks"),
        ("historical-site-identity-only", "historical-station-identity-only", "missingMeasurements[]"),
    ):
        rows = [r["stationObservation"]["measurements"] for r in records
                if r["status"] == "linked" and r.get("stationIdentity", {}).get("scope") == scope]
        if field == "figures.Trucks":
            n = sum(type(r.get("NUMTRKS")) in (int, float) and r["NUMTRKS"] > 0
                    and r["NUMTRKS"] <= 2**53-1 and int(r["NUMTRKS"]) == r["NUMTRKS"] for r in rows)
        else:
            n = sum(v is None for r in rows for v in r.values())
        sources[group] = {"rows": len(rows), "fields": {field: n}}
    for item in investigations:
        if item["investigationStatus"] != "source_specific_review_required":
            continue
        group = item["group"]
        if group == "service-capabilities" and item["field"] == "source.excerpt":
            native = sources.get("neris-native-sources", {})
            delivered = sources.get("neris-delivered-capabilities", {})
            if (native.get("rows") and delivered.get("rows") and not sources.get(group, {}).get("rows")
                    and not native["fields"].get("excerpt") and not delivered["fields"].get("source.excerpt")
                    and all(native["fields"].get(k) == native["rows"] for k in ("label", "url", "date"))):
                item.update(investigationStatus="structured_neris_source_without_excerpt",
                            checkedInput={"rows":native["rows"], "populatedLeaves":0,
                                          "capabilityRows":delivered["rows"],
                                          "scope":"Provider-matched structured NERIS directory sources and delivered capabilities"},
                            action="Keep the optional excerpt empty. Preserve the directory label, date and URL.")
                continue
        source = sources.get(group)
        if not source or not source["rows"]:
            continue
        n = source["fields"].get(item["field"], 0)
        assert type(n) is int and n >= 0
        item["checkedInput"] = {
            "rows": source["rows"], "populatedLeaves": n,
            "scope": ("Linked original historical station measurements with the applicable source scope"
                      if group.startswith("historical-") else
                      "Original archived NPI contacts for billing-only associations" if group == "billing-contacts" else
                      "Retained award adapter rows by exact provider key" if group == "retained-awards" else
                      "Provider evidence and linked award adapter rows" if group == "funding" else
                      "Station facts before projection" if group == "fact-stations" else
                      "Retained provider evidence before brief reconciliation"),
        }
        if n:
            item.update(investigationStatus="populated_input_requires_projection_review",
                        action="Trace populated adapter values through identity binding and rendering. Keep open.")
        else:
            item.update(investigationStatus="unpopulated_in_checked_adapter_inputs",
                        action="Keep the optional field registered. Check earlier source transformations separately. No raw-source absence inferred.")


class HeldDelivery:
    def __init__(self, root, states, county_state):
        self.root = root
        self.states = set(states)
        self.county_state = county_state
        self.places = {}
        self.totals = Counter()
        for state in states:
            for row in read(root / (state + ".json")):
                ref = row["ref"]
                key = (state, ref["source"] + "/" + ref["id"])
                assert key not in self.places and ref["state"] == state
                places = {p["county"] for p in row.get("otherPlaces", [])}
                if row.get("county"):
                    places.add(row["county"])
                self.places[key] = places

    def verify(self, dataset, records, held):
        expected = defaultdict(dict)
        for row in records:
            if row["status"] not in held:
                continue
            source = set(row.get("sourceCounties", []))
            if row.get("sourceCounty") in self.county_state:
                source.add(row["sourceCounty"])
            states = {self.county_state[c] for c in source}
            if row.get("sourceState") in self.states:
                states.add(row["sourceState"])
            assert sorted(states) == row["sourceScopeStates"], (dataset, "source state")
            routes = {(r["state"], r["route"]) for r in row.get("routes", [])}
            assert bool(routes) == (row["status"] == "geography_unresolved")
            places = {c for key in routes for c in self.places[key]}
            assert sorted(places) == row["verifiedRouteCounties"], (dataset, "route counties")
            assert sorted(source | places) == row["counties"], (dataset, "county leakage")
            if dataset == "provider-geography":
                assert len(routes) == 1 and not places and not source
                self.totals["unassignedProfilesChecked"] += 1
            states.update(s for s, _ in routes)
            self.totals["heldRowsChecked"] += 1
            self.totals["nationalOnly"] += int(not states)
            for state in states:
                expected[state][row["id"]] = row
        for state in self.states:
            with gzip.open(self.root / ("reconciliation-scope-" + state + "-" + dataset + ".json.gz"), "rt", encoding="utf-8") as stream:
                shard = json.load(stream)
            assert (shard["dataset"], shard["state"]) == (dataset, state)
            for row in shard["records"]:
                if row["status"] in held:
                    assert expected[state].pop(row["id"], None) == row, (dataset, state, "unexpected or altered held row")
                    self.totals["exactStateRows"] += 1
            assert not expected[state], (dataset, state, "held rows missing")
