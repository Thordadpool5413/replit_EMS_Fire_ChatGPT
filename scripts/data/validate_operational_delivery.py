"""Independent retained operational source-to-published-value reconciliation."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import gzip
import json
from datetime import datetime, timezone
from urllib.parse import urlencode

def read(p):
    return json.loads(p.read_bytes())

def digest(raw):
    return sha256(raw).hexdigest()

def same_bytes(src, dst):
    raw = src.read_bytes()
    assert digest(raw) == digest(dst.read_bytes()), ("Published source bytes differ", str(src))
    return raw

def utc_date(epoch_ms):
    return datetime.fromtimestamp(epoch_ms / 1000, timezone.utc).date().isoformat()

def native_projection(obs):
    """Independently reconstruct exactly the public scalar receipt from retained native values."""
    kind,state,native_id,row=obs["kind"],obs["state"],obs["nativeId"],obs["row"]
    if kind=="nfirs-incidents":
        base={"nativeOperationalSource.kind":"nfirs-2024","nativeOperationalSource.nativeKey":"FDID:"+state+":"+native_id,
              "nativeOperationalSource.jurisdiction":state,"nativeOperationalSource.reportingYear":2024,
              "nativeOperationalSource.shard":obs["shard"],"reportingPeriod":"2024",
              "source.label":"USFA NFIRS Public Data Release Lite · FDID "+state+":"+native_id,
              "source.date":"2024","source.url":obs["referenceUrl"]}
        return "nfirs-native-metrics", [
            {**base,"label":"NFIRS primary incident reports","value":row[0],"nativeOperationalSource.primaryReports":row[0]},
            {**base,"label":"NFIRS rescue and EMS incident reports","value":row[1],"nativeOperationalSource.rescueEmsReports":row[1]},
        ]
    p=obs["provenance"]
    if kind=="neris-incidents":
        count,first,last=row
        base={"nativeOperationalSource.kind":"neris-incidents","nativeOperationalSource.nativeKey":"NERIS:"+native_id,
              "nativeOperationalSource.jurisdiction":state,"nativeOperationalSource.shard":p["shard"].split("/")[-1],
              "nativeOperationalSource.reportRows":count,"nativeOperationalSource.firstCallReported":first is not None,
              "nativeOperationalSource.lastCallReported":last is not None,
              **{"nativeOperationalSource."+k:p[k] for k in ("sourceUrl","sourceModifiedAt","retrievedAt","sha256","decodedSha256","directorySha256")},
              "label":"NERIS public incident report rows","value":count,
              "reportingPeriod":utc_date(first)+" – "+utc_date(last) if first is not None and last is not None else "Public release retrieved "+p["retrievedAt"][:10],
              "source.label":"NERIS Public Incident Basics · "+native_id,"source.date":p["retrievedAt"][:10],"source.url":p["referenceUrl"]}
        if first is not None: base["nativeOperationalSource.firstCallEpochMs"]=first
        if last is not None: base["nativeOperationalSource.lastCallEpochMs"]=last
        return "neris-native-metrics",[base]
    assert kind=="neris-departments"
    exported=row["exportDate"]
    source_fields=["neris_id","state","station_count","unit_count","ems_only_career_ft","ems_only_career_pt","ems_only_volunteer",
        "firefighters_career_ft","firefighters_career_pt","firefighters_volunteer","civilians_career_ft","civilians_career_pt","civilians_volunteer",
        "ems_services","fire_services","website","export_date"]
    base={"nativeKey":"NERIS:"+native_id,"jurisdiction":state,
        "exportDateReported":exported is not None,
        "sourceLayer":p["sourceUrl"],"referenceUrl":p["referenceUrl"],"shard":p["shard"].split("/")[-1],
        **{k:p[k] for k in ("sourceModifiedAt","retrievedAt","sha256","decodedSha256","directorySha256")},
        "source.label":"NERIS department directory · "+native_id,
        "source.date":utc_date(exported) if exported is not None else p["retrievedAt"][:10],
        "source.url":p["sourceUrl"]+"/query?"+urlencode({"where":"neris_id = '"+native_id+"'","outFields":",".join(source_fields),"returnGeometry":"false","f":"json"})}
    if exported is not None:base["exportDate"]=exported
    for group in ("counts","capabilities"):
        for field,value in row[group].items():
            if value is not None and value!="":base[group+"."+field]=value
    if row.get("website"):base["website"]=row["website"]
    return "neris-department-native",[base]

def compare_native_projection(expected,actual):
    # JSON's scalar types keep booleans, numbers, zero and strings distinct.
    key=lambda v:json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(",",":"))
    assert set(expected)==set(actual),"Missing or unexpected native provider group"
    for group in expected:
        assert Counter(map(key,expected[group]))==Counter(map(key,actual[group])),("Native operational source value mismatch",group)

def validate_operational_delivery(d, states, county_state):
    app = Path("artifacts/ems-territory-intelligence")
    original_root = app / "public/registry"
    published_root = d.parent.parent / "registry"
    routes = defaultdict(set)
    for state in states:
        for route, entry in read(d / ("clinical-linkage-" + state + ".json")).items():
            for key in entry["sourceKeys"]:
                routes[(state, key)].add((state, route))
    counts = Counter()
    expected_provider = defaultdict(lambda:defaultdict(list))

    def check_row(row, expected, identity):
        assert row["operationalObservation"] == expected, (expected["kind"], row["id"])
        assert row["id"] == expected["state"] + "/" + expected["nativeId"]
        assert row.get("sourceState") == expected["state"] and not row.get("sourceCounty")
        native_routes = routes[(expected["state"], identity)]
        actual = {(t["state"], t["route"]) for t in row.get("routes", [])}
        candidates = {(t["state"], t["route"]) for t in row.get("candidates", [])}
        if row["status"] == "linked":
            assert len(actual) == 1 and actual == native_routes and not candidates
            group,values=native_projection(expected)
            expected_provider[next(iter(actual))][group].extend(values)
        else:
            assert not actual and candidates == native_routes
            assert row["status"] == ("ambiguous" if len(native_routes) > 1 else "review_required" if native_routes else "identity_unresolved")
        counts[expected["kind"] + ":" + row["status"]] += 1

    # Check every NERIS retained source record and its source edition independently.
    station_catalog_index = json.loads(same_bytes(original_root / "neris-stations/index.json", published_root / "neris-stations/index.json"))
    department_digests = {c["state"]: c["sha256"] for c in station_catalog_index["chunks"]}
    for dataset, folder, count_key in [
        ("neris-incidents", "neris-incidents", "departments"),
        ("neris-departments", "neris-department-facts", "sourceRows")
    ]:
        index = json.loads(same_bytes(original_root / folder / "index.json", published_root / folder / "index.json"))
        assert set(index["states"]) == set(states)
        ledger = read(d / ("reconciliation-source-" + dataset + ".json"))["records"]
        records = {r["id"]: r for r in ledger}
        assert len(records) == len(ledger)
        for state, desc in index["states"].items():
            raw = same_bytes(original_root / folder / desc["file"], published_root / folder / desc["file"])
            decoded = gzip.decompress(raw)
            assert digest(raw) == desc["sha256"] and digest(decoded) == desc["decodedSha256"]
            assert desc["directorySha256"] == department_digests[state]
            rows = json.loads(decoded)
            assert len(rows) == desc[count_key]
            if dataset == "neris-incidents":
                assert sum(r[0] for r in rows.values()) == desc["reportRows"]
            for native_id, native in rows.items():
                expected = {"kind": dataset, "state": state, "nativeId": native_id, "row": native,
                    "provenance": {**{k: index[k] for k in ("sourceUrl","referenceUrl","retrievedAt","sourceModifiedAt")},
                        "shard": "registry/" + folder + "/" + desc["file"],
                        **{k: desc[k] for k in ("sha256","decodedSha256","directorySha256")}}}
                check_row(records.pop(state + "/" + native_id), expected, "NERIS:" + native_id)
                counts[dataset] += 1
        assert not records, dataset

    # Independently reconstruct the retained NFIRS source universe, including held identities.
    archive = (app / "build/data/nfirs-2024.json.gz").read_bytes()
    source = json.loads(gzip.decompress(archive))
    ledger = read(d / "reconciliation-source-nfirs-incidents.json")["records"]
    records = {r["id"]: r for r in ledger}
    assert len(records) == len(ledger)
    for state in states:
        assert read(d / ("nfirs-" + state + ".json")) == source.get(state, {})
    for state, rows in source.items():
        for native_id, native in rows.items():
            assert len(native) == 2 and type(native[0]) is int and type(native[1]) is int and native[0] > 0 and 0 <= native[1] <= native[0]
            expected = {"kind":"nfirs-incidents","state":state,"nativeId":native_id,"row":native,"reportingYear":2024,
                "sourceUrl":"https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/NFIRS_PDR_Light_Service_2024/FeatureServer/0",
                "referenceUrl":"https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8",
                "shard":"data/providers/nfirs-"+state+".json","archiveSha256":digest(archive)}
            check_row(records.pop(state+"/"+native_id), expected, "FDID:"+state+":"+native_id)
            counts["nfirs-incidents"] += 1
    assert not records

    # Independently reconcile the actual emitted provider receipts against
    # every linked native record. Held identities must not appear in receipts.
    provider_projection_counts=Counter()
    for state in states:
        receipt=read(d/("source-delivery-public-"+state+".json"))
        for route,entry in receipt["providers"].items():
            expected=expected_provider.pop((state,route),{})
            actual=entry.get("operationalNative",{})
            compare_native_projection(expected,actual)
            for group,rows in actual.items():
                assert len(rows)==entry["groupRows"][group]
                provider_projection_counts[group]+=len(rows)
    assert not expected_provider,"Linked native record lacks a canonical provider receipt"
    assert provider_projection_counts["nfirs-native-metrics"]==counts["nfirs-incidents:linked"]*2
    assert provider_projection_counts["neris-native-metrics"]==counts["neris-incidents:linked"]
    assert provider_projection_counts["neris-department-native"]==counts["neris-departments:linked"]

    # Separate station-native evidence from parent department measurements.
    native_stations = {}
    parents = set()
    for chunk in station_catalog_index["chunks"]:
        raw = same_bytes(original_root / "neris-stations" / chunk["file"], published_root / "neris-stations" / chunk["file"])
        assert digest(raw) == chunk["sha256"]
        departments = json.loads(raw)
        assert len(departments) == chunk["departmentCount"]
        assert sum(len(p["stations"]) for p in departments) == chunk["stationCount"]
        for p in departments:
            assert p["id"] not in parents and p["state"] == chunk["state"]
            parents.add(p["id"])
            for station in p["stations"]:
                assert station["parentId"] == p["id"] and station["id"] not in native_stations
                native_stations[station["id"]] = {**{k: station[k] for k in ("id","oid","name","parentId","address","coordinates","exportDate","sharedPoint","physicalStreetFormat","parentNameConflict")},
                    "parentName":p["name"],"parentState":p["state"]}
    map_index = json.loads(same_bytes(original_root / "neris-station-map/index.json", published_root / "neris-station-map/index.json"))
    assert map_index["parentIndexSha256"] == digest((original_root / "neris-stations/index.json").read_bytes())
    assert map_index["boundarySha256"] == digest((app / "public/data/us-counties-boundaries.json").read_bytes())
    station_scope_counts = Counter()
    for chunk in map_index["chunks"]:
        raw = same_bytes(original_root / "neris-station-map" / chunk["file"], published_root / "neris-station-map" / chunk["file"])
        assert digest(raw) == chunk["sha256"]
        rows = json.loads(raw)
        assert len(rows) == chunk["count"]
        assert sum(r["coordinates"] is not None for r in rows) == chunk["coordinates"]
        assert sum(r["countyFips"] is not None for r in rows) == chunk["countyLocated"]
        for row in rows:
            original = native_stations.pop(row["id"])
            assert {k: row[k] for k in original} == original, row["id"]
            assert row["address"][3] == chunk["state"], row["id"]
            if row["countyFips"]:
                assert county_state[row["countyFips"]] == chunk["state"] and row["countyBasis"] == "generalized-boundary"
            else:
                assert row["countyBasis"] != "generalized-boundary"
            station_scope_counts[row["countyBasis"]] += 1
            counts["stationRecords"] += 1
            counts["stationRecordsWithCoordinates"] += int(row["coordinates"] is not None)
            counts["stationRecordsWithCounty"] += int(row["countyFips"] is not None)
            counts["stationRecordsCrossStateParent"] += int(row["parentState"] != row["address"][3])
    assert not native_stations
    assert len(parents) == station_catalog_index["summary"]["eligibleDepartments"]
    assert counts["stationRecords"] == map_index["rowCount"]
    assert counts["stationRecordsWithCoordinates"] == map_index["coordinateCount"]
    assert dict(station_scope_counts) == map_index["countyOutcomes"]
    # Point-in-polygon regeneration is a separate geometry verification; this check proves
    # original station field conservation, published parity and same-state county scope.
    return {**dict(counts), "stationCountyBasisCounts": dict(station_scope_counts), "nativeProviderProjectionCounts":dict(provider_projection_counts)}
