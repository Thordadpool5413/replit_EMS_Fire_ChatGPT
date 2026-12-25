"""Independently check national reconciliation publication against built source shards."""
import argparse
from collections import Counter, defaultdict
import json
import hashlib
import gzip
import unicodedata
import re
from pathlib import Path

STATUS=("linked","geography_unresolved","identity_unresolved","ambiguous","identity_conflict","duplicate","excluded","review_required")
def read(path):
    return json.loads(path.read_text())
def read_compressed_asset(path):
    raw = path.read_bytes()
    with gzip.open(path.with_suffix(".json.gz"), "rb") as compressed:
        assert compressed.read() == raw, f"Published gzip asset differs from the original JSON: {path.name}"
    return json.loads(raw)
def typed_registered_row_digest(row, fields):
    # Reconstruct the canonical registry scalar paths independently from the
    # exact original row delivered to the geographic report.
    values=[]
    def walk(value, field="", path=""):
        if value is None or value=="":return
        if isinstance(value,list):
            for i,item in enumerate(value,1):walk(item,field+"[]",path+"["+str(i)+"]")
        elif isinstance(value,dict):
            for k,v in value.items():walk(v,field+"."+k if field else k,path+"."+k if path else k)
        elif field in fields:
            kind="boolean" if isinstance(value,bool) else "number" if isinstance(value,(int,float)) else "string"
            values.append([field,path,kind,value])
    walk(row)
    def compact(x):return json.dumps(x,ensure_ascii=False,separators=(",",":"))
    return hashlib.sha256(compact(sorted(values,key=lambda x:compact(x).encode("utf-16-be"))).encode("utf-8")).hexdigest()

def verify_workflow_research(d, states, physician_original, physician_expected, clinical_projection):
    """Independently reconstruct native clinician research eligibility and
    required operating-context dimensions from already validated retained records.
    Counts are build consumer receipts, not commercial opportunities or live use.
    """
    from urllib.parse import urlsplit
    patterns = {
        "aed": r"\b(aeds?|bystander cpr|defibrillation|cardiac arrest|rosc)\b",
        "monitor": r"\b(cardiac arrest|rosc|defibrillation|stemi|12.lead|ecg|ekg|cardiac monitoring)\b",
        "cpr": r"\b(cpr|rosc|resuscitation|chest compressions?|cardiac arrest)\b",
        "ventilator": r"\b(ventilat\w*|respiratory|capnograph\w*|etco2|airway|intubat\w*)\b",
    }
    def https(value):
        try:
            u = urlsplit(value)
            return u.scheme == "https" and bool(u.hostname) and not u.username and not u.password
        except (ValueError, TypeError):
            return False
    expected = defaultdict(lambda: defaultdict(list))
    native_candidates = Counter()
    expected_associations = Counter()
    for sid, row in physician_original.items():
        if row["kind"] not in ("procedures", "measures") or not https(row["sourceUrl"]):
            continue
        values = row["values"]
        text = str(values.get("HCPCS_Desc") or "") + " " + str(values.get("measure_title") or "")
        for family, pattern in patterns.items():
            if not re.search(pattern, text, re.I | re.ASCII):
                continue
            native_candidates[family] += 1
            for binding in physician_expected["physician-" + row["kind"]][sid]:
                roles = clinical_projection[binding]["roles"]
                ids = sorted({r["id"] for r in roles if r["person"].get("npi") == row["npi"]
                              and str(r["person"].get("name") or "").strip()
                              and str(r.get("role") or "").strip() and https(r["source"]["url"])})
                if ids:
                    expected[binding][family].append({"sourceId": sid, "roleIds": ids})
                    expected_associations[family] += 1
    dimensions = defaultdict(set)
    explicit_ems = set()
    count = lambda v: type(v) is int and v >= 0
    ems_keys = ("ems_only_career_ft", "ems_only_career_pt", "ems_only_volunteer")
    staffing_keys = ems_keys + ("firefighters_career_ft", "firefighters_career_pt", "firefighters_volunteer",
                              "civilians_career_ft", "civilians_career_pt", "civilians_volunteer")
    for dataset in ("neris-departments", "neris-incidents", "nfirs-incidents"):
        ledger = read(d / ("reconciliation-source-" + dataset + ".json"))
        for record in ledger["records"]:
            if record["status"] != "linked":
                continue
            original = record["operationalObservation"]["row"]
            for route in record["routes"]:
                binding = (route["state"], route["route"])
                if dataset == "neris-departments":
                    counts, capabilities = original["counts"], original["capabilities"]
                    if count(counts.get("unit_count")): dimensions[binding].add("fleet")
                    if count(counts.get("station_count")): dimensions[binding].add("stations")
                    if any(count(counts.get(k)) for k in staffing_keys): dimensions[binding].add("staffing")
                    if any(isinstance(capabilities.get(k), str) and capabilities[k].strip()
                           for k in ("ems_services", "fire_services")): dimensions[binding].add("services")
                    if any(count(counts.get(k)) for k in ems_keys) or re.search(
                        r"\b(ALS|BLS|AEMT|EMR|EMT|paramedic|EMS|transport|medical first response)\b",
                        str(capabilities.get("ems_services") or ""), re.I | re.ASCII):
                        explicit_ems.add(binding)
                else:
                    if count(original[0]): dimensions[binding].add("activity")
                    if dataset == "nfirs-incidents" and count(original[1]):
                        explicit_ems.add(binding)
    # Independently decode the native, edition-bound USFA counts (not the JS
    # projection). Compare every typed value and provider association.
    usfa_dir = d.parent.parent / "registry" / "usfa-operations"
    usfa_index = read(usfa_dir / "index.json")
    usfa_labels = ("Fire stations", "Career firefighters", "Volunteer firefighters",
                   "Paid-per-call firefighters", "Civilian support personnel",
                   "Volunteer support personnel")
    usfa_expected = {}
    usfa_geographic_original = {}
    for shard in {v["file"] for v in usfa_index["states"].values()}:
        with gzip.open(usfa_dir / shard, "rt") as handle:
            state_rows = json.load(handle)
        for state, rows in state_rows.items():
            for key, raw in rows.items():
                assert key.startswith("usfa:" + state + ":") and len(raw) == 7
                binding = (state, "registry/" + key)
                assert binding not in usfa_expected
                values = []
                for i, (label, value) in enumerate(zip(usfa_labels, raw[1:])):
                    if value is None: continue
                    assert count(value)
                    dimensions[binding].add("stations" if i == 0 else "staffing")
                    values.append({"registryKey": "FDID:" + key[5:], "label": label, "value": value,
                                   "source.label": "USFA National Fire Department Registry",
                                   "source.date": usfa_index["retrievedAt"],
                                   "source.url": "https://apps.usfa.fema.gov/registry/api/download/national"})
                usfa_expected[binding] = values
                usfa_geographic_original[binding] = raw[1:]
    # Compare the actual geographic operation-consumer payload against native
    # original measurements and the independently assembled directory membership.
    # State totals partition providers; a county may contain the same provider as
    # another county. Never interpret department counts as locations in a county.
    def summarize_usfa_geo(rows):
        rows = list(rows)
        totals = []
        for i, label in enumerate(usfa_labels):
            reported = [values[i] for values in rows if values[i] is not None]
            totals.append({"label": label, "reportedProfiles": len(reported),
                           "total": sum(reported) if reported else None})
        return {"sourceUrl": "https://apps.usfa.fema.gov/registry/api/download/national",
                "retrievedAt": usfa_index["retrievedAt"] if rows else None,
                "profilesWithEvidence": sum(any(v is not None for v in values) for values in rows),
                "metrics": totals}
    national_geo = read(d / "operations-reconciliation-national.json")["usfa"]
    matched = set()
    for state in sorted(states):
        directory = {r["ref"]["source"] + "/" + r["ref"]["id"]: r for r in read(d / (state + ".json"))}
        operations = read(d / ("operations-reconciliation-" + state + ".json"))
        assert set(operations["profiles"]) == set(directory), (state, "geographic operations route population")
        geographic_values = []
        for route, profile in operations["profiles"].items():
            original = usfa_geographic_original.get((state, route))
            row = directory[route]
            counties = sorted({p for p in [row.get("county"), *(place["county"] for place in row.get("otherPlaces", []))] if p})
            assert profile["counties"] == counties, (state, route, "geographic operational membership")
            if original is None:
                assert profile["usfa"] is None, (state, route, "unsupported USFA geographic observation")
                continue
            expected_row = {"registryKey": "FDID:" + route.removeprefix("registry/usfa:"),
                            "retrievedAt": usfa_index["retrievedAt"], "counts": original}
            assert profile["usfa"] == expected_row, (state, route, "native geographic values")
            matched.add((state, route))
            geographic_values.append(original)
        expected_state = summarize_usfa_geo(geographic_values)
        assert operations["usfa"] == national_geo["states"][state] == expected_state, (state, "USFA geographic subtotal")
    assert matched == set(usfa_geographic_original), "Native USFA geography observations missing from consumer"
    assert national_geo["national"] == summarize_usfa_geo(usfa_geographic_original.values()), "USFA national subtotal"
    totals = Counter()
    by_family = Counter()
    checked = set()
    for state in sorted(states):
        receipts = read(d / ("source-delivery-public-" + state + ".json"))["providers"]
        for route, receipt in receipts.items():
            binding = (state, route)
            checked.add(binding)
            usfa_values = receipt.get("usfaOperations", [])
            usfa_needed = usfa_expected.pop(binding, [])
            assert sorted(usfa_values, key=lambda r: r["label"]) == sorted(usfa_needed, key=lambda r: r["label"]), (binding, "USFA source value/identity mismatch")
            assert all(type(v["value"]) is int for v in usfa_values)
            if usfa_values:
                totals["usfaNativeProfiles"] += 1
                totals["usfaNativeMetrics"] += len(usfa_values)
                totals["usfaReportedZeros"] += sum(v["value"] == 0 for v in usfa_values)
            actual = receipt.get("clinicianResearch", {})
            needed = expected.pop(binding, {})
            assert set(actual) == set(needed), (binding, "clinician product scope mismatch")
            for family, rows in actual.items():
                assert sorted(rows, key=lambda r: r["sourceId"]) == sorted(needed[family], key=lambda r: r["sourceId"]), (binding, family, "native clinician relationship mismatch")
                totals["clinicianCandidateAssociations"] += len(rows)
                by_family[family] += len(rows)
            if actual:
                totals["profilesWithClinicianResearch"] += 1
            workflow = receipt.get("workflowResearch", {})
            assert set(workflow) <= set(patterns)
            for family in patterns:
                ids = workflow.get(family, [])
                assert len(ids) == len(set(ids)) and all(i.startswith(family + "/") for i in ids)
                assert (family + "/clinician-context" in ids) == (family in actual)
                op = {i.rsplit("/", 1)[-1] for i in ids if i.startswith(family + "/operations/")}
                assert op <= dimensions[binding], (binding, family, "unsupported operational dimension")
                if binding in explicit_ems:
                    assert op == dimensions[binding], (binding, family, "missing native EMS workflow dimension")
                totals["operationalWorkflowQuestions"] += len(op)
                totals["workflowQuestions"] += len(ids)
            if workflow: totals["profilesWithWorkflowResearch"] += 1
            totals["profilesChecked"] += 1
    assert not expected and explicit_ems <= checked
    assert not usfa_expected, ("USFA native source rows without canonical consumer", len(usfa_expected))
    totals["usfaGeographicProfiles"] = len(matched)
    totals["usfaGeographicStates"] = len(states)
    assert by_family == expected_associations
    return {**dict(totals), "nativeClinicianCandidatesByFamily": dict(native_candidates),
            "clinicianAssociationsByFamily": dict(by_family), "nativeEmsContextProfiles": len(explicit_ems),
            "scope": "Original retained clinician topics and exact reported role IDs; independently validated operational dimensions and build consumer receipts. Not agency outcomes, purchasing opportunities, device demand or live production certification."}

def verify_contact_projection_delivery(d, states, originals, ledger_routes):
    """Compare all provider receipts against checksum-verified native contacts.
    Role associations remain distinct; source identity is shared across roles.
    No contact payload is printed or copied into the verification report.
    """
    import hashlib
    def digest(value):
        return hashlib.sha256(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()
    def fields_for(value):
        fields = []
        for key, item in value.items():
            if isinstance(item, list):
                for i, v in enumerate(item, 1):
                    assert isinstance(v, str)
                    if v:
                        fields.append([key+"[]", key+"["+str(i)+"]", "string", v])
            elif item is not None and item != "":
                assert type(item) in (str, bool)
                fields.append([key, key, "boolean" if type(item) is bool else "string", item])
        return sorted(fields, key=lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")))
    result = Counter()
    seen_routes = set()
    linked = set()
    by_state = {}
    for state in sorted(states):
        contacts = read(d/("contacts-"+state+".json"))
        operations = read(d/("operations-reconciliation-"+state+".json"))["profiles"]
        delivery = read(d/("source-delivery-public-"+state+".json"))["providers"]
        assert set(operations)==set(delivery), (state, "contact population mismatch")
        local = Counter()
        for route, receipt in delivery.items():
            op = operations[route]
            operating = op["contactSourceKeys"]
            billing = op["billingContactSourceKeys"]
            assert len(set(operating))==len(operating) and len(set(billing))==len(billing)
            assert not set(operating)&set(billing), (state, route, "overlapping contact role")
            expected = {}
            for group, keys, billing_only in (("operating-contacts", operating, False), ("billing-contacts", billing, True)):
                if not keys:
                    continue
                rows = {}
                scope = "billing-organization" if billing_only else "provider"
                for key in keys:
                    original = originals[key]
                    assert (key,state,route) in ledger_routes
                    assert contacts[key]==original["contact"], (state, route, key, "contact shard differs from native archive")
                    if billing_only:
                        assert original["sourceKind"]=="nppes"
                    else:
                        assert original["contact"]["state"]==state
                    url = original["sourceUrl"]
                    original_fields = fields_for({"key":key, **original["contact"], "sourceUrl":url})
                    all_fields = fields_for({"key":key, **original["contact"], "sourceUrl":url, "billingOnly":billing_only})
                    source_id = "src:"+digest(["observation", ["archive-contacts", url, key]])
                    revision_id = "rev:"+digest([source_id, original_fields])
                    association_id = "assoc:"+digest([source_id, state+"/"+route, group, scope])
                    observation_id = "obs:"+digest([association_id, revision_id, all_fields])
                    rows[key] = {"key":key, "sourceUrl":url, "scope":scope, "sourceRecordId":source_id, "revisionId":revision_id, "associationId":association_id, "observationId":observation_id, "fieldCount":len(all_fields), "fieldsDigest":digest(all_fields)}
                    seen_routes.add((key,state,route))
                    linked.add(key)
                    local[group]+=1
                    local["originalFields"]+=len(all_fields)
                expected[group]=rows
            actual = receipt.get("contactObservations", {})
            assert set(actual)==set(expected), (state, route, "contact group coverage")
            for group, rows in actual.items():
                assert len(rows)==len(expected[group])
                assert {r["key"]:r for r in rows}==expected[group], (state, route, group, "native contact fields or identity mismatch")
            local["profilesChecked"]+=1
            if expected:
                local["profilesWithContacts"]+=1
        by_state[state]=dict(local)
        result.update(local)
    assert seen_routes==ledger_routes, "Retained linked contact missing from provider projection"
    return {**dict(result), "distinctLinkedSourceIdentities":len(linked), "nativeSourceRecords":len(originals), "byState":by_state, "scope":"Native retained values and existing canonical route associations; not new identity resolution, live directory status or production certification."}

def new_counts():
    return Counter(dict.fromkeys(("records","observations",*STATUS),0))
def add(c,row):
    c["records"]+=1
    c["observations"]+=row.get("observations",1)
    c[row["status"]]+=1

def scope_counts():
    return dict.fromkeys(('sourceOnly','routeOnly','both','neither'),0)

def bump_scope(counts, source, route):
    key='both' if source and route else 'sourceOnly' if source else 'routeOnly' if route else 'neither'
    counts[key]+=1

def validate_reviewed_geography(d, profiles, county_state):
    raw=read(Path("artifacts/ems-territory-intelligence/src/data/reviewedProviderGeographyCandidates.json"))
    # Independently reconstruct the new rows directly from both original research files.
    # These are historical review candidates, not accepted address or identity relationships.
    followups = (
        ("research/authoritative-geography-followup-2026-12-05.json", "observations"),
        ("research/authoritative-geography-followup-2-2026-12-05.json", "sourceNativeRecords"),
    )
    for filename, root in followups:
        for r in read(Path(filename))[root]:
            o = r["original"]
            assert r["sourceId"] == o["sourceId"] == o["verifiedProviderRoute"]
            assert r["status"] == o["authoritativeRecovery"]["recoveryStatus"] == "held_pending_additional_evidence"
            assert all(r[k] is False for k in ("exceptionClosed","countyAssignmentChanged","productionVerified"))
            assert o["exceptionClosed"] is False and o["countyAssignmentChanged"] is False
            assert o["authoritativeRecovery"]["exceptionClosed"] is False and o["authoritativeRecovery"]["productionVerified"] is False
            if "source" in r:
                s=r["source"]; reviewed=s["reviewedOn"]
                source={"label":s["label"],"url":s["url"],"date":"Observed "+reviewed}
                extra={"researchAddress":r["address"]}
            else:
                reviewed=r["reviewedOn"]; s=r["sources"][0]
                source={"label":s["scope"],"url":s["url"],"date":"Observed "+reviewed}
                extra={"researchSources":r["sources"]}
            row={
                "sourceId":r["sourceId"],"classification":o["classification"],
                "scope":"unresolved_address_identity_research","candidateCountyFips":[],
                "corroboratedAddress":None,"source":source,"limitations":r["limitation"],
                "baselineArtifactId":o["baselineArtifactId"],"baseRevision":o["baseRevision"],
                "status":"candidate_pending_reconciliation","exceptionClosed":False,"productionVerified":False,
                "sourceState":o["sourceState"],"verifiedProviderRoute":o["verifiedProviderRoute"],
                "sourceFiles":o["sourceFiles"],"reviewDate":reviewed,"existingDisposition":o["existingDisposition"],
                "action":o["action"],"countyAssignmentChanged":False,
                "researchName":r["name"],"researchStatus":r["status"],"researchFile":filename,
                "researchDataset":o["dataset"],"researchRecoveryStatus":o["authoritativeRecovery"]["recoveryStatus"],
                **extra,
            }
            if "locationStatus" in o: row["locationStatus"]=o["locationStatus"]
            if "nextAction" in r: row["researchNextAction"]=r["nextAction"]
            raw.append(row)
    receipt=read(d/"reviewed-geography-delivery-national.json")
    assert receipt["schemaVersion"]==1
    assert "no county assignments or exception closures" in receipt["scope"]
    group=next(g for g in read(Path("DATA_DISPLAY_MAPPING.json"))["fullStackLineage"]["groups"] if g["id"]=="reviewed-provider-geography")
    def leaves(v, field="", path=""):
        if v is None or v=="": return []
        if isinstance(v,list):
            return [x for i,item in enumerate(v,1) for x in leaves(item,field+"[]",path+"["+str(i)+"]")]
        if isinstance(v,dict):
            return [x for k,item in v.items() for x in leaves(item,field+"."+k if field else k,path+"."+k if path else k)]
        assert field in group["fields"], field
        return [{"field":field,"path":path,"value":v}]
    def norm(route):
        state,source,id=route.split("/")
        return state+"/"+source+"/"+(id.upper() if source=="registry" and id.startswith("usfa:"+state+":") else id)
    expected={norm(row["sourceId"]):row for row in raw}
    assert len(expected)==len(raw)==26
    assert len(receipt["rows"])==len(raw)
    assert sum('researchFile' in row for row in raw)==12
    seen=set()
    for result in receipt["rows"]:
        route=result["route"]
        key=norm(route)
        assert key in expected and key not in seen,key
        seen.add(key)
        source=expected[key]
        assert source["sourceId"]==source["verifiedProviderRoute"]
        assert source["status"]=="candidate_pending_reconciliation"
        assert all(source[k] is False for k in ("exceptionClosed","productionVerified","countyAssignmentChanged"))
        st,tail=route.split("/",1)
        assert st==source["sourceState"] and (st,tail) in profiles
        assert all(county_state.get(c)==st for c in source["candidateCountyFips"])
        encode=lambda x:json.dumps(x,sort_keys=True,ensure_ascii=False)
        assert sorted(map(encode,result["fields"]))==sorted(map(encode,leaves(source))),key
        lineage=read(d/("field-lineage-"+st+".json"))["providers"][tail]
        counts=Counter("reviewed-provider-geography:"+v["field"] for v in result["fields"])
        assert {k:v for k,v in lineage["mapped"].items() if k.startswith("reviewed-provider-geography:")}==dict(counts),key
        assert not any(k.startswith("reviewed-provider-geography:") for k in lineage["unmapped"]),key
    assert seen==set(expected)
    return {"retained":len(raw),"delivered":len(seen),"countyAssignmentsAuthorized":0,"exceptionClosuresAuthorized":0,"scope":receipt["scope"]}

def federal_archive_supplements(d, originals):
    import hashlib
    path=Path("artifacts/ems-territory-intelligence/build/data/federal-afg-archive-source.json")
    assert hashlib.sha256(path.read_bytes()).hexdigest()=="1cd97562e0239cbce6a22321b57b74021a9174211470d1f08c212a758c48d11a"
    raw=read(path);assert raw["schemaVersion"]==1 and raw["source"]=="USAspending official CSV"
    counties=read(Path("scripts/fixtures/census-2026-county-identities.json"))["counties"]
    county_state={c["GEOID"]:c["USPS"] for c in counties};state_code={k[:2]:v for k,v in county_state.items()}
    def name(x):return " ".join(x.upper().split())
    def geo(country,state_fips,county_fips):
        state=state_code.get(state_fips) if country=="USA" else None
        return state,county_fips if state and county_state.get(county_fips)==state else None
    expected={};keys=set();lines=set()
    for row in raw["records"]:
        v=row["values"];rid=row["sourceId"].rsplit("/",1)[-1];o=originals[rid]
        assert row["awardId"]==v["assistance_award_unique_key"] and row["nativeObservationKey"]==v["assistance_transaction_unique_key"] not in keys
        assert row["sourceRow"] not in lines
        assert o["awardNumber"]==v["award_id_fain"] and name(o["vendorName"])==name(v["recipient_name"]) and o["vendorState"]==v["recipient_state_code"]
        assert v["cfda_number"]=="97.044" and v["awarding_sub_agency_name"]=="Federal Emergency Management Agency" and v["action_date_fiscal_year"]=="2025"
        url="https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/"+rid
        assert row["femaSourceUrl"]==url
        rs,rc=geo(v["recipient_country_code"],v["prime_award_transaction_recipient_state_fips_code"],v["prime_award_transaction_recipient_county_fips_code"])
        ps,pc=geo(v["primary_place_of_performance_country_code"],v["prime_award_transaction_place_of_performance_state_fips_code"],v["prime_award_transaction_place_of_performance_county_fips_code"])
        assert (rs,rc,ps,pc)==(row["recipientState"],row["recipientCountyFips"],row["performanceState"],row["performanceCountyFips"])
        g=expected.setdefault(rid,{"femaSourceUrl":url,"awardNumber":o["awardNumber"],"recipient":o["vendorName"],"state":o["vendorState"],"recipientCountyFips":[],"archive":raw["archive"],"rows":[]})
        if rc and rc not in g["recipientCountyFips"]:g["recipientCountyFips"].append(rc)
        g["rows"].append(row);keys.add(row["nativeObservationKey"]);lines.add(row["sourceRow"])
    for g in expected.values():g["recipientCountyFips"].sort()
    edition=read(d/"federal-afg-archive.json")
    assert edition["schemaVersion"]==1 and edition["source"]=="USAspending official CSV"
    actual={g["femaSourceUrl"]:g for g in edition["records"]}
    assert len(actual)==len(edition["records"]) and actual=={g["femaSourceUrl"]:g for g in expected.values()}
    assert len(expected)==1370 and len(keys)==1376
    return expected

def federal_grant_supplements(d, originals, county_state):
    """Reconstruct the supplement from the original FEMA and federal observations."""
    import subprocess
    root=Path("artifacts/ems-territory-intelligence/build/data")
    raw=read(root/"federal-afg-award-detail-source.json")
    reviews=read(root/"federal-afg-purchase-reviews.json")["records"]
    by_review={r["awardNumber"]:r for r in reviews}
    assert len(by_review)==len(reviews)
    # The published digest is SHA256 of JavaScript's JSON.stringify payload.
    # Recompute that exact representation independently of the application loader.
    hashes=json.loads(subprocess.check_output(["node","-e",
        "const fs=require('node:fs'),c=require('node:crypto');const p=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(Object.fromEntries(p.records.map(r=>[r.sourceId,c.createHash('sha256').update(JSON.stringify(r.payload)).digest('hex')]))))",
        str(root/"federal-afg-award-detail-source.json")],text=True))
    prefixes={st:fips[:2] for fips,st in county_state.items()}
    def txt(v):return v if isinstance(v,str) and v.strip() else None
    def num(v):return v if type(v) in (int,float) else None
    def geo(v):
        v=v if isinstance(v,dict) else {}
        state=v.get("state_code") if v.get("location_country_code")=="USA" else None
        if state not in prefixes:return None,None
        code=v.get("county_code")
        fips=prefixes[state]+code if isinstance(code,str) and re.fullmatch(r"\d{3}",code) else None
        return state,fips if county_state.get(fips)==state else None
    expected={};ids=set();used_reviews=set()
    for item in raw["records"]:
        rid=item["sourceId"].rsplit("/",1)[-1];o=originals[rid];p=item["payload"];r=p["recipient"];period=p.get("period_of_performance") or {}
        state,county=geo(r["location"]);performance_state,performance_county=geo(p.get("place_of_performance"))
        assert rid not in expected and p["generated_unique_award_id"] not in ids
        assert o["programName"]=="Assistance to Firefighters Grants" and p["category"]=="grant" and p["fain"]==o["awardNumber"]
        assert " ".join(o["vendorName"].upper().split())==" ".join(r["recipient_name"].upper().split()) and o["vendorState"]==state
        assert p["awarding_agency"]["subtier_agency"]["name"]=="Federal Emergency Management Agency" and any(x["cfda_number"]=="97.044" for x in p["cfda_info"])
        assert item["femaSourceUrl"]=="https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/"+rid
        assert item["sourceUrl"]=="https://api.usaspending.gov/api/v2/awards/"+p["generated_unique_award_id"]+"/"
        assert item["operatingProviderVerified"] is False and item["exceptionClosed"] is False
        v={"id":p["generated_unique_award_id"],"femaSourceUrl":item["femaSourceUrl"],"sourceUrl":item["sourceUrl"],"observedOn":item["observedOn"],"payloadSha256":hashes[item["sourceId"]],"awardNumber":o["awardNumber"],"recipient":o["vendorName"],"recipientUei":txt(r.get("recipient_uei")),"recipientDuns":txt(r.get("recipient_unique_id")),"parentRecipient":txt(r.get("parent_recipient_name")),"parentUei":txt(r.get("parent_recipient_uei")),"state":state,"recipientCountyFips":county,"performanceState":performance_state,"performanceCountyFips":performance_county,"description":txt(p.get("description")),"startDate":txt(period.get("start_date")),"endDate":txt(period.get("end_date")),"lastModifiedDate":txt(period.get("last_modified_date")),"obligation":num(p.get("total_obligation")),"outlay":num(p.get("total_outlay")),"accountObligation":num(p.get("total_account_obligation")),"accountOutlay":num(p.get("total_account_outlay")),"nonFederalFunding":num(p.get("non_federal_funding")),"totalFunding":num(p.get("total_funding")),"assistanceListing":"97.044"}
        review=by_review.get(o["awardNumber"])
        if review:
            assert review["recipient"]==o["vendorName"] and review["recipientUei"]==v["recipientUei"]
            assert review["scope"]=="nonmedical-communications" and review["opportunityDisposition"]=="exclude-grant-from-medical-pipeline"
            assert {e["kind"] for e in review["evidence"]}=={"grant-purpose","solicitation-award","award-status","payment"}
            v["reviewedPurchase"]=review;used_reviews.add(o["awardNumber"])
        expected[rid]=v;ids.add(v["id"])
    assert used_reviews==set(by_review)
    edition=read(d/"federal-afg-award-details.json")
    assert edition["schemaVersion"]==1 and edition["source"]=="USAspending"
    by_id={x["id"]:x for x in edition["records"]}
    assert len(by_id)==len(edition["records"]) and by_id=={x["id"]:x for x in expected.values()}
    return expected

# Independent native-field inventory and original text comparison. The
# presence predicate mirrors the documented equipment mention vocabulary;
# it does not certify the semantic meaning or inferred manufacturer.
CONTRACT_MENTION_RULES = (
    "\\b(?:ZOLL\\s+)?AED\\s+Plus\\b",
    "\\b(?:ZOLL\\s+)?AED\\s+Pro\\b",
    "\\bZOLL\\s+AED\\s*3\\b",
    "\\bLIFEPAK[\\s-]*1000\\b",
    "\\bLIFEPAK[\\s-]*CR2\\b",
    "\\bLIFEPAK[\\s-]*CR\\s+Plus\\b",
    "\\b(?:Philips\\s+)?HeartStart\\s+FRx\\b",
    "\\b(?:Philips\\s+)?HeartStart\\s+FR3\\b",
    "\\b(?:Philips\\s+)?HeartStart\\s+OnSite\\b",
    "\\bPowerheart\\s+G5\\b",
    "\\bPowerheart\\s+G3\\b",
    "\\bZOLL\\s+X\\s+Series\\s+Advanced\\b",
    "\\bZOLL\\s+X[\\s-]+Series\\b",
    "\\bZOLL\\s+R\\s+Series\\b",
    "\\bZOLL\\s+Zenix\\b",
    "\\bLIFEPAK[\\s-]*15\\b",
    "\\bLIFEPAK[\\s-]*35s?\\b",
    "\\bLIFEPAK[\\s-]*12\\b",
    "\\b(?:Philips\\s+)?HeartStart\\s+MRx\\b",
    "\\b(?:Philips\\s+)?Tempus\\s+Pro\\b",
    "\\b(?:ZOLL\\s+)?AutoPulse\\s+NXT\\b",
    "\\b(?:ZOLL\\s+)?AutoPulse\\b",
    "\\bLUCAS[\\s-]*3\\b",
    "\\bLUCAS[\\s-]*2\\b",
    "\\b(?:ZOLL\\s+)?Z[\\s-]+Vent\\b",
    "\\bHamilton[\\s-]*T1\\b",
    "\\b(?:Dr[aä]ger\\s+)?Oxylog\\b",
    "\\b(?:WEINMANN\\s+)?MEDUMAT\\b",
    "\\bHamilton(?:\\s+Medical)?\\s+(?:transport\\s+)?ventilators?\\b",
    "\\bZOLL\\s+(?:transport\\s+)?ventilators?\\b",
    "\\bZOLL\\s+AEDs?\\b",
    "\\bPhilips\\s+AEDs?\\b",
    "\\bStryker\\s+AEDs?\\b",
    "\\bZOLL\\s+(?:cardiac\\s+)?monitors?(?:\\s*[/ -]\\s*defibrillators?)?\\b",
    "\\bLIFEPAK\\s+AEDs?\\b",
    "\\b(?:automated external defibrillators?|automatic external defibrillators?|AEDs?)\\b",
    "\\b(?:cardiac monitors?(?:\\s*[/ -]\\s*defibrillators?)?|monitor[\\s/-]+defibrillators?|manual defibrillators?)\\b",
    "\\bLUCAS\\s+(?:devices?|chest compression systems?)\\b",
    "\\b(?:mechanical CPR(?:\\s+devices?)?|mechanical chest compression(?:\\s+devices?)?)\\b",
    "\\b(?:(?:transport|mechanical|portable)\\s+)?ventilators?\\b",
)
CONTRACT_MENTION = re.compile("|".join("(?:"+p+")" for p in CONTRACT_MENTION_RULES),re.I)

def original_contract_narratives(app):
    base=app/"build/data"
    expected=defaultdict(dict)
    counts=Counter()
    def register(award,record,field,text,source,kind):
        counts["fieldsScanned"]+=1
        counts["scanned:"+kind]+=1
        if not isinstance(text,str) or not text.strip() or not CONTRACT_MENTION.search(text):return
        key=(record,field)
        assert key not in expected[award],key
        expected[award][key]=(text,source)
        counts["fieldsWithReferences"]+=1
        counts["references:"+kind]+=1
    for row in read(base/"federal-award-detail-source.json")["records"]:
        register(row["id"],row["id"],"federalAwardDetail.fields.description",row["payload"].get("description"),(row["observedOn"],row["sourceUrl"]),"detail")
    for row in read(base/"federal-award-geography-conflicts.json")["records"]:
        register(row["id"],row["id"],"heldFederalCountyConflict.description",row["payload"].get("description"),(row["observedOn"],row["sourceUrl"]),"held-detail")
    for history in read(base/"federal-award-transaction-source.json")["histories"]:
        for page in history["pages"]:
            for row in page["results"]:
                register(history["awardId"],row["id"],"federalAwardDetail.transactionHistory.rows[].description",row.get("description"),(row["action_date"],history["endpoint"]),"action")
    for row in read(base/"federal-contract-annual-source.json")["records"]:
        register(row["awardId"],row["nativeTransactionKey"],"federalAwardDetail.annualObservations[].values.transaction_description",row["values"].get("transaction_description"),(row["values"].get("action_date") or str(row["fiscalYear"]),row["source"]["fileUrl"]),"annual")
    return expected,counts

def verify_contract_narratives(row,expected):
    actual=row.get("equipmentNarratives",[])
    found={}
    for n in actual:
        key=(n["recordId"],n["reference"]["sourceField"])
        assert key in expected and key not in found,(row["id"],key)
        original,source=expected[key]
        assert n["originalText"]==original and (n["source"]["date"],n["source"]["url"])==source,key
        assert n["role"]=="contract-recipient" and n["reference"]["mentions"]
        assert n["key"]==key[0]+":"+key[1]
        encoded=original.encode("utf-16-le")
        last_end=0
        for m in n["reference"]["mentions"]:
            assert m["family"] in ("aed","monitor","cpr","ventilator")
            assert type(m["start"]) is int and type(m["end"]) is int and last_end<=m["start"]<m["end"]<=len(encoded)//2
            assert encoded[m["start"]*2:m["end"]*2].decode("utf-16-le")==m["matchedText"]
            last_end=m["end"]
        found[key]=n
    assert set(found)==set(expected),(row["id"],set(expected)-set(found))
    return len(found)

def validate(d):
    index=read(d/"reconciliation-national.json")
    assert index["schemaVersion"]==1
    states=index["states"]
    assert len(states)==51 and "DC" in states
    profiles={}
    county_state={}
    state_shards={}
    expected=Counter()
    station_bases=Counter()
    pa_recovered=0
    station_routes={}
    station_identity_expected={}
    station_identity_only=Counter()
    import zipfile
    import hashlib
    station_root=Path("scripts/data/evidence/primary-hifld-fire/2026-11-26")
    station_manifest=read(station_root/"manifest.json")
    station_bytes=(station_root/"original.zip").read_bytes()
    assert hashlib.sha256(station_bytes).hexdigest()==station_manifest["archiveSha256"]
    station_original={}
    station_points={}
    with zipfile.ZipFile(station_root/"original.zip") as archive:
        for name in archive.namelist():
            if not re.fullmatch(r"source/pages/\d+\.json",name):continue
            page=json.loads(archive.read(name))
            sr=page.get("spatialReference") or {}
            wgs84=page.get("geometryType")=="esriGeometryPoint" and sr.get("latestWkid",sr.get("wkid"))==4326
            for feature in page["features"]:
                record=feature["attributes"]
                key=record["STATE"]+"/"+str(record["OBJECTID"])
                assert key not in station_original,key
                station_original[key]=record
                geom=feature.get('geometry') or {}
                x,y=geom.get('x'),geom.get('y')
                if wgs84 and type(x) in (int,float) and type(y) in (int,float) and -180<=x<=180 and -90<=y<=90 and (x or y): station_points[key]=(x,y)
    assert len(station_original)==station_manifest["sourceCount"]
    def contact_archive(folder,member):
        base=Path("scripts/data/evidence")/folder/"2026-11-26"
        manifest=read(base/"manifest.json")
        with (base/"original.zip").open("rb") as file:
            assert hashlib.file_digest(file,"sha256").hexdigest()==manifest["archiveSha256"]
        with zipfile.ZipFile(base/"original.zip") as archive:
            raw=archive.read(member)
        assert hashlib.sha256(raw).hexdigest()==manifest["members"][member]["sha256"]
        return json.loads(raw)
    # Replay the unique native physical headquarters address and source
    # agency-name/FDID proof independently of the TypeScript association rule.
    fire=contact_archive("usfa-native-national","source/native-usfa.json")
    native_fire_rows={r["sourceRowNumber"]:r["native"] for r in fire["rows"]}
    def hq_words(v):return " ".join(re.findall(r"[a-z0-9]+",(v or "").lower()))
    def hq_address(street,city,state,postal):
        if not re.fullmatch(r"[A-Z]{2}",state or "") or not re.fullmatch(r"\d{5}(?:-\d{4})?",postal or "") or not re.match(r"^\d",street or "") or not hq_words(city) or not re.search(r"[a-z]",street,re.I):return None
        replacements={"road":"rd","avenue":"ave","street":"st","boulevard":"blvd","drive":"dr","highway":"hwy","north":"n","south":"s","east":"e","west":"w"}
        return (state," ".join(replacements.get(w,w) for w in hq_words(street).split()),hq_words(city),postal[:5])
    def hq_native_address(r):return hq_address(r["HQ addr1"],r["HQ city"],r["HQ state"],r["HQ zip"])
    hq_address_counts=Counter(k for r in native_fire_rows.values() if (k:=hq_native_address(r)))
    # Count every native row, including ones without a canonical route.
    # Keep telephone comparisons in memory. No phone values in audit logs.
    def operator_phone(raw):
        if not raw or re.search(r"[^0-9().+ \-]",raw):return None
        digits=re.sub(r"[^0-9]","",raw)
        if not re.fullmatch(r"1?[2-9]\d{2}[2-9]\d{6}",digits) or len(set(digits[-7:]))==1:return None
        return digits[-10:]
    def expand_place(name):
        name=re.sub(r"^the ","",name)
        name=re.sub(r"^ft ","fort ",re.sub(r"^mt ","mount ",re.sub(r"^st ","saint ",name)))
        name=re.sub(r"\btwp (?=fire )","township ",name,count=1)
        return re.sub(r" fire dist$"," fire district",re.sub(r" fire prot dist$"," fire protection district",name))
    def company_stem(name):
        return headquarters_stem(re.sub(r" fire company$"," fire department",name))
    def headquarters_stem(name):
        match=re.fullmatch(r"(.+) fire (?:department(?: rescue| ems)?|rescue(?: department| services?)?|protection district|district|services?|ems|emergency services?)",name)
        if not match or not re.search("[a-z]{3}",match[1]):return None
        if set(match[1].split()) & {"district","department","fire","company","station","rescue","authority","ems"}:return None
        return match[1]
    def operator_family(name):
        return re.sub(r" fire (?:department(?: rescue)?|rescue(?: department)?)$"," fire department",name)
    native_phone_counts=Counter(operator_phone(r["native"]["HQ phone"]) for r in fire["rows"])
    phone_operators=defaultdict(set)
    for record in station_original.values():
        if record["PHONELOC"]=="YES":
            phone_operators[record["STATE"],operator_phone(record["TELEPHONE"])].add(record["FDID"].strip())
    native_occupants=defaultdict(set)
    for company in native_fire_rows.values():
        key=hq_address(company["HQ addr1"],company["HQ city"],company["HQ state"],company["HQ zip"][:5])
        if key:native_occupants[key].add("FDID:"+company["HQ state"]+":"+company["FDID"])
    operator_sources={}
    station_gaps={}
    hq_accepted={}
    for link in fire["baselineReconciliation"]:
        if link["outcome"]!="exact-fdid-state-name-city-zip" or len(link["nativeSourceRowNumbers"])!=1:continue
        r=native_fire_rows[link["nativeSourceRowNumbers"][0]]
        assert link["primaryKey"]=="FDID:"+r["HQ state"]+":"+r["FDID"]
        operator_sources[link["primaryKey"]]=r
        k=hq_native_address(r)
        if k and hq_address_counts[k]==1 and not r["HQ addr2"].strip():hq_accepted[link["primaryKey"]]=r
    def hq_name(v):
        v=re.sub(r"^(city|town|village) of ","",hq_words(v))
        v=re.sub(r"\bdept\b","department",v)
        v=re.sub(r"\bvol\b","volunteer",v)
        v=" ".join(w for w in v.split() if w!="and")
        v=re.sub(r"\bfire co\b","fire company",v)
        v=re.sub(r"\bvfd\b","volunteer fire department",v)
        v=re.sub(r"\bfd\b","fire department",v)
        return re.sub(r"\s+(?:inc|incorporated)$","",v).strip()
    def historical_operator_form(value, historic=False):
        name=hq_name(value)
        if historic:
            compound=re.fullmatch(r"(.+?) (?:fire )?station (?:(?:no|number) )?[0-9]+[a-z]? (?:headquarters|main station|central station)",name)
            name=compound[1] if compound else re.sub(r" (?:fire )?(?:(?:main|central) station|(?:station|house|headquarters)(?: (?:no|number))?(?: [0-9]+[a-z]?)?)$","",name)
        name=re.sub(r" (?:inc|incorporated)$","",name)
        name=re.sub(r"\bemergency medical services\b","ems",name)
        name=re.sub(r"\bvolunteer fire\b","fire",name)
        return re.sub(r"\b(fire company|fire district|fire protection district) (?:no|number) (\d+)$",r"\1 \2",name)
    # Independently reconstruct only explicit fire/EMS wording variants and
    # numbered organizations. Do not translate a station number into a company.
    def explicit_operator_form(value):
        plain=re.fullmatch(r"(.+) fire (?:ems|ems department|department ems)",value)
        numbered=re.fullmatch(r"(.+) (fire(?: rescue)? (?:company|department)) (?:(?:number|no) )?(one|[1-9][0-9]*)",value)
        if not (plain or numbered):return None
        place=(plain or numbered)[1]
        if headquarters_stem(place+" fire department")!=place:return None
        if numbered:return (place,numbered[2],"1" if numbered[3]=="one" else numbered[3])
        return (place,"fire ems")
    def fire_place(label):
        match=re.match(r"(.+?) fire(?: |$)",expand_place(label))
        return match[1] if match else None
    historical_site_counts=Counter(hq_address(r["ADDRESS"],r["CITY"],r["STATE"],(r["ZIP"] or "")[:5]) for r in station_original.values())
    def site_index(state,folder):
        by_address=defaultdict(list)
        base=app_root/"public/registry"/folder
        metadata=[item for item in read(base/"index.json")["chunks"] if item["state"]==state]
        if not metadata:
            assert folder=="usfa-stations" and state in {"DC","HI"} and not (base/(state+".json")).exists()
            return by_address
        assert len(metadata)==1 and metadata[0]["file"]==state+".json"
        data=(base/metadata[0]["file"]).read_bytes()
        assert hashlib.sha256(data).hexdigest()==metadata[0]["sha256"]
        for parent in json.loads(data):
            for child in parent["stations"]:
                street,unit,city,region,postal=child["address"]
                if region!=state:continue
                if folder=="neris-stations" and (child["parentNameConflict"] or not child["physicalStreetFormat"]):continue
                address=hq_address(street,city,state,(postal or "")[:5])
                if address:by_address[address].append((parent,child))
        return by_address
    hq_neris_sites={}
    station_seen=set()
    station_delivery=Counter()
    funding_geography={}
    from urllib.parse import quote
    with gzip.open(Path("artifacts/ems-territory-intelligence/build/data/department-awards.json.gz"),"rt",encoding="utf-8") as f:
        afg_edition=json.load(f)
    afg_original={row["id"]:row for row in afg_edition["records"]}
    assert len(afg_original)==afg_edition["sourceRows"]
    afg_seen=set()
    afg_delivery_counts=Counter()
    with gzip.open(Path('artifacts/ems-territory-intelligence/build/data/fema-public-assistance-e.json.gz'),'rt',encoding='utf-8') as f:
        pa_edition=json.load(f)
    pa_original={r['id']:r for r in pa_edition['records']}
    assert len(pa_original)==len(pa_edition['records'])==pa_edition['uniqueSourceRows']
    pa_seen=set()
    pa_delivery_counts=Counter()
    county_names=defaultdict(set)
    county_fixture=read(Path('scripts/fixtures/census-2026-county-identities.json'))['counties']
    def county_label(value):return ' '.join(value.strip().lower().split())
    for item in county_fixture:
        if item['USPS'] not in states:continue
        full=county_label(item['NAME'])
        bare=re.sub(r' (county|parish|city|borough|census area|municipality|planning region)$', '', full)
        for label in {full,bare}:county_names[(item['USPS'],label)].add(item['GEOID'])
    # Reconstruct both exact federal supplements from their native source records
    # before evaluating any geographic destination; no provider route required.
    reference_counties={c["GEOID"]:c["USPS"] for c in county_fixture if c["USPS"] in states}
    federal_afg_expected=federal_grant_supplements(d,afg_original,reference_counties)
    federal_archive_expected=federal_archive_supplements(d,afg_original)
    afg_recipient_counties={}
    for rid in set(federal_afg_expected)|set(federal_archive_expected):
        counties=set(federal_archive_expected.get(rid,{}).get("recipientCountyFips",[]))
        recipient=federal_afg_expected.get(rid,{}).get("recipientCountyFips")
        if recipient:counties.add(recipient)
        if len(counties)==1:
            county=next(iter(counties))
            if reference_counties.get(county)==afg_original[rid]["vendorState"]:afg_recipient_counties[rid]=county
    reviewed_fema={r["recordId"]:r for r in read(Path("artifacts/ems-territory-intelligence/build/data/reviewed-fema-recipient-links.json"))["records"]}
    reviewed_fema_seen=set()
    afg_county_seen=set()
    funding_scope_counts=Counter()
    app_root=Path("artifacts/ems-territory-intelligence")
    state_ems_native=defaultdict(list)
    for filename in ("stateEmsAwardRecords.json","idahoEmsAwardRecords.json","idahoEmsaveVehicleAwardRecords.json","idahoEmsaveFy2027AwardRecords.json"):
        for native in read(app_root/"src/data"/filename):
            assert native["state"] in states
            state_ems_native[native["state"]].append(native)
    federal=read(app_root/"public/data/national-aed-procurement.json")
    assert set(federal["byState"])==set(states)
    with gzip.open(app_root/"build/data/texas-fire-grants.json.gz","rt",encoding="utf-8") as f:
        texas=json.load(f)
    original_other={}
    original_state_ems={}
    for st in states:
        other=[({"kind":"federal-contract","state":st,"snapshotThroughDate":federal["throughDate"],"snapshotFromYear":federal["fromYear"],"coverageStatus":federal["byState"][st]["status"],"record":r},"usaspending:"+r["id"]) for r in federal["byState"][st]["awards"]]
        if st=="TX":
            other.extend(({"kind":"texas-fire-grant","state":"TX","editionDate":e["date"],"editionUrl":e["url"],"record":r},"texas:"+e["date"]+":"+str(r["index"])+":"+str(r["page"])) for e in texas for r in e["rows"])
        for i,(native,source_id) in enumerate(other):
            original_other[f"{st}/{i}/{source_id}"]=native
        for i,native in enumerate(state_ems_native[st]):
            original_state_ems[f"{st}/{i}/{native['recordId']}"]=native
    other_seen=set()
    state_ems_seen=set()
    funding_original_counts=Counter()
    for st in states:
        rows=read(d/(st+".json"))
        state_shards[st]=read(d/("reconciliation-"+st+".json"))
        shard=state_shards[st]
        assert shard["state"]==st
        for c in shard["counties"]:
            assert c not in county_state
            county_state[c]=st
        for row in rows:
            ref=row["ref"]
            route=ref["source"]+"/"+ref["id"]
            key=(st,route)
            assert key not in profiles
            places={p["county"] for p in row.get("otherPlaces",[])}
            if row["county"]:places.add(row["county"])
            assert places<=set(shard["counties"])
            profiles[key]=places
        assert set(shard["providers"])=={r for s,r in profiles if s==st}
        links=read(d/("clinical-linkage-"+st+".json"))
        expected["provider-identities"]+=sum(len(v["sourceKeys"]) for v in links.values())
        expected["provider-facts"]+=sum(len(v["factCounts"]) for v in links.values())
        f=read(d/("funding-reconciliation-"+st+".json"))
        for a,b in {"afg":"funding-afg","publicAssistance":"funding-pa","other":"funding-other","stateEms":"funding-state-ems"}.items():
            expected[b]+=len(f["sources"][a])
            for i,row in enumerate(f["sources"][a]):
                label=row.get("sourceCounty")
                matches=county_names[(st,county_label(label))] if label else set()
                county=next(iter(matches)) if len(matches)==1 else None
                record_key=f"{st}/{i}/{row['sourceId']}"
                basis="Exact reported jurisdiction / Census county equivalent" if county else None
                if b=="funding-afg":
                    rid=row["sourceId"]
                    if rid in afg_recipient_counties:
                        assert label is None
                        county=afg_recipient_counties[rid]
                        assert county in shard["counties"],(st,rid)
                        basis="USAspending recipient-address county FIPS"
                    if rid in reviewed_fema:
                        review=reviewed_fema[rid];original=afg_original[rid]
                        group=federal_archive_expected[rid]
                        assert (original["awardNumber"],original["vendorName"],original["vendorState"])==(review["awardNumber"],review["recipient"],review["state"])
                        assert all(x["values"]["recipient_uei"]==review["uei"] and x["recipientCountyFips"]==review["county"] and x["values"]["recipient_city_name"].upper()==review["city"] for x in group["rows"])
                        routes={key:route for route,value in links.items() for key in value["sourceKeys"]}
                        assert routes[review["providerKey"]]==routes[review["nativeNerisKey"]]
                        assert row["status"]=="linked" and len(row["routes"])==1 and row["routes"][0]["route"]==routes[review["providerKey"]]
                        events=read(d/("awards-"+st+".json"))["byProvider"][review["providerKey"]]
                        delivered=[x for x in events if x.get("evidenceId")=="fema-afg:"+rid]
                        assert len(delivered)==1 and delivered[0]["documentId"]==rid and delivered[0]["identityReview"]["recordId"]==rid
                        assert delivered[0].get("amount")==original["awardAmount"] and delivered[0]["awardCode"]==original["awardNumber"]
                        reviewed_fema_seen.add(rid)
                if b=="funding-other":
                    original=original_other[record_key]
                    if original["kind"]=="federal-contract":
                        assert label is None
                        fips=original["record"]["county"]
                        county=fips if fips in shard["counties"] else None
                        basis="USAspending recipient-address county FIPS" if county else None
                funding_geography[(b,record_key)]=(label,county,basis)
        ops=read(d/("operations-reconciliation-"+st+".json"))
        expected["historical-stations"]+=len(ops["stationDispositions"])
        historical=read(d/("stations-"+st+".json"))
        native_routes={key:route for route,entry in links.items() for key in entry["sourceKeys"]}
        catalog_names={row["ref"]["source"]+"/"+row["ref"]["id"]:historical_operator_form(row["name"]) for row in rows}
        unique_operators=Counter(catalog_names.values())
        fire_places=Counter(fire_place(label) for label in catalog_names.values())
        place_stems=Counter(company_stem(expand_place(label)) for label in catalog_names.values())
        company_stems=Counter(company_stem(label) for label in catalog_names.values())
        headquarters_stems=Counter(headquarters_stem(label) for label in catalog_names.values())
        operator_families=Counter(operator_family(label) for label in catalog_names.values())
        registry_sites=site_index(st,"usfa-stations")
        current_sites=site_index(st,"neris-stations")
        emitted={}
        for provider,sites in historical.items():
            assert provider in native_routes,(st,provider)
            for site in sites:
                assert site["sourceId"] not in emitted
                emitted[site["sourceId"]]=(provider,site)
        dispositions=ops["stationDispositions"]
        assert len({v["sourceId"] for v in dispositions})==len(dispositions)
        assert set(emitted)=={v["sourceId"] for v in dispositions if v["status"]=="linked"}
        for entry in dispositions:
            if "stationReviewGap" in entry:
                assert entry["status"]=="identity_conflict" and entry["candidateKeys"]==[entry["claimedKey"]]
                assert entry["stationReviewGap"] in {"registry","operator","locality","site","line"}
                station_gaps[st+"/"+str(entry["sourceId"])]=entry["stationReviewGap"]
            if entry["status"] not in ("linked","no_historical_measure"):continue
            original=station_original[st+"/"+str(entry["sourceId"])]
            identity_only=entry["status"]=="no_historical_measure"
            if identity_only:
                provider=entry["providerKey"]
                assert provider in native_routes and entry["basis"]
                assert original["STATE"]==st
                digits=re.sub(r"\D","",original.get("TELEPHONE") or "")
                phone=original.get("PHONELOC")=="YES" and bool(re.fullmatch(r"(?:1)?[2-9]\d{2}[2-9]\d{6}",digits))
                assert not phone
                assert not any(isinstance(original.get(field),(int,float)) and not isinstance(original.get(field),bool) and original[field]>0 and original[field]<=9007199254740991 and int(original[field])==original[field] for field in ("NUMTRKS","NUMABUL","TOTAL_VEHI","FRST_MBRS","EMS_MBRS","TOTALPERS"))
                assert entry["sourceId"] not in emitted
                site={"identityBasis":entry["basis"],"stationId":entry.get("stationId"),"name":original["NAME"],"address":", ".join(v.strip() for v in (original["ADDRESS"],original["CITY"],original["STATE"],original["ZIP"]) if v and v.strip())}
                station_identity_only["records"]+=1
                station_identity_only["basis:"+entry["basis"]]+=1
            else:
                provider,site=emitted[entry["sourceId"]]
            expected_identity={"providerKey":provider,"basis":entry["basis"],"scope":"historical-site-identity-only" if identity_only else "historical-site-measures"}
            if entry.get("stationId"):expected_identity["stationId"]=entry["stationId"]
            station_identity_expected[st+"/"+str(entry["sourceId"])]=expected_identity
            assert provider==entry["providerKey"]
            assert site["identityBasis"]==entry["basis"]
            assert site.get("stationId")==entry.get("stationId")
            assert site["name"]==entry["sourceName"] and site["address"]==entry["sourceAddress"]
            if entry["basis"] in ("native_fdid_and_confirmed_alias","native_fdid_and_station_name_address"):
                assert entry["claimedKey"]==provider
                assert provider in entry["candidateKeys"]
                assert set(entry["candidateKeys"])=={provider}
            if entry["basis"] in {"fdid_operator_usfa_site","fdid_operator_usfa_station","operator_neris_site","archive_operator_line","archive_hq_line"}:
                # Reconstruct the full address independently of the candidate list.
                basis=entry["basis"]
                assert original["STATE"]==st and not (original.get("ADDRESS2") or "").strip()
                assert entry["candidateKeys"]==[provider] and not entry.get("stationId")
                address=hq_address(original["ADDRESS"],original["CITY"],st,original["ZIP"])
                assert address
                claimed=original["FDID"].strip()
                if claimed or basis!="operator_neris_site":
                    assert claimed and provider==entry["claimedKey"]=="FDID:"+st+":"+claimed
                label=historical_operator_form(original["NAME"],True)
                owner=catalog_names[native_routes[provider]]
                # A raw fire-station suffix can leave only a place after stripping.
                # Rebuild this special case from the source, never from a proposed route.
                station_form=re.fullmatch(r"(.+?) (?:volunteer )?fire station(?: (?:no |number )?[0-9]+[a-z]?)?",hq_name(original["NAME"]))
                station_pair=bool(station_form and station_form[1]==hq_words(original["CITY"]) and
                                  owner==station_form[1]+" fire department" and headquarters_stem(owner)==station_form[1])
                assert unique_operators[owner]==1
                if station_pair:
                    assert basis=="archive_hq_line"
                else:
                    assert "fire" in label.split()
                assert not set(label.split()).intersection({"engine","ladder","station","headquarters"})
                assert re.search("[a-z]",re.sub(r"\b(city|town|township|village|county|fire|protection|department|rescue|district|volunteer|station|ems|emergency|service|services|company|association|inc|of|the|no|number)\b","",label))
                usfa=registry_sites[address]
                current=current_sites[address]
                assert all(p["key"]==provider for p,c in usfa)
                assert all(p["state"]==st and native_routes.get("NERIS:"+p["id"])==native_routes[provider] for p,c in current)
                if basis in {"archive_operator_line","archive_hq_line"}:
                    contact=operator_sources[provider]
                    assert historical_operator_form(contact["Fire dept name"])==owner
                    if basis=="archive_hq_line":
                        stem=headquarters_stem(owner)
                        city=hq_words(original["CITY"])
                        if (explicit_operator_form(owner) and explicit_operator_form(owner)==explicit_operator_form(label)
                            and (owner.endswith(" fire ems department") or label.endswith(" fire ems department") or len(explicit_operator_form(owner))==3)):
                            assert owner!=label and fire_places[fire_place(owner)]==1
                            assert historical_site_counts[address]==1
                        elif station_pair:
                            qualifiers=("city","municipal","township","town","village","community","rural","area")
                            assert place_stems[expand_place(city)]+sum(place_stems[expand_place(city+" "+q)] for q in qualifiers)==1
                        elif stem and ((label==stem+" fire ems department" and owner==stem+" fire department") or
                                       (label==stem+" fire rescue district" and owner==stem+" fire district")):
                            assert headquarters_stems[stem]==1 and place_stems[expand_place(stem)]==1
                        elif label==city+" city fire department" and owner==city+" fire department":
                            assert len(city)>=3 and place_stems[expand_place(city)]==1
                            assert not place_stems[expand_place(city+" city")]
                        elif (city+" fire department" in {label,owner} and
                              any(city+" "+q+" fire department" in {label,owner} for q in ("city","municipal","township","town","village","community","rural","area"))):
                            qualifiers=("city","municipal","township","town","village","community","rural","area")
                            assert label!=owner and len(city)>=3 and re.match("[a-z]",city)
                            assert headquarters_stem(city+" fire department")
                            assert place_stems[expand_place(city)]+sum(place_stems[expand_place(city+" "+q)] for q in qualifiers)==1
                        elif expand_place(owner)==expand_place(label):
                            place=headquarters_stem(expand_place(owner))
                            assert place and place_stems[place]==1 and owner!=label
                        elif owner.endswith(" fire company") or label.endswith(" fire company"):
                            shared=company_stem(owner)
                            assert shared and company_stem(label)==shared and company_stems[shared]==1
                            assert {owner,label}=={shared+" fire company",shared+" fire department"}
                        else:
                            assert stem and stem==headquarters_stem(label) and headquarters_stems[stem]==1
                        assert operator_family(owner)!=operator_family(label)
                        assert hq_native_address(hq_accepted[provider])==address
                    else:
                        assert operator_family(owner)==operator_family(label)
                    assert operator_families[operator_family(owner)]==1
                    assert hq_words(original["COUNTY"]) and hq_words(original["COUNTY"])==hq_words(contact["County"])
                    assert address[2]==hq_words(contact["HQ city"]) and address[3]==contact["HQ zip"][:5]
                    assert re.fullmatch(r"\d{5}(?:-\d{4})?",contact["HQ zip"])
                    assert not native_occupants[address]-{provider}
                    assert not identity_only and original["PHONELOC"]=="YES"
                    line=operator_phone(original["TELEPHONE"])
                    assert line and line==operator_phone(contact["HQ phone"])==operator_phone(site["phone"])
                    assert native_phone_counts[line]==1 and phone_operators[st,line]=={claimed}
                elif basis=="fdid_operator_usfa_site":
                    native=hq_accepted[provider]
                    assert hq_native_address(native)==address and historical_operator_form(native["Fire dept name"])==owner
                    if owner!=label:
                        pattern=r"(.+) fire (?:department(?: rescue)?|rescue(?: department)?)"
                        a,b=re.fullmatch(pattern,label),re.fullmatch(pattern,owner)
                        assert a and b and a[1]==b[1]
                elif basis=="fdid_operator_usfa_station":
                    assert len(usfa)==1
                    parent,child=usfa[0]
                    assert not child["duplicateSourceFields"] and not (child["address"][1] or "").strip()
                    site=child["physicalAddressCandidate"]
                    assert hq_address(site["street"],site["city"],site["state"],site["zip"][:5])==address
                    assert label==owner==historical_operator_form(parent["name"])
                else:
                    assert len(current)==1
                    parent,child=current[0]
                    assert label==owner==historical_operator_form(parent["name"])
                    assert not (child["address"][1] or "").strip() and re.fullmatch(r"\d{5}(?:-\d{4})?",child["address"][4])
            if entry["basis"]=="native_fdid_name_verified_usfa_hq_address":
                assert entry["claimedKey"]==provider=="FDID:"+st+":"+original["FDID"].strip()
                assert entry["candidateKeys"]==[provider] and not entry.get("stationId") and not (original.get("ADDRESS2") or "").strip()
                native=hq_accepted[provider]
                address=hq_address(original["ADDRESS"],original["CITY"],original["STATE"],original["ZIP"])
                assert address and address==hq_native_address(native)
                name,reported=hq_name(native["Fire dept name"]),hq_name(original["NAME"])
                assert re.search(r"\b(?:fire|rescue|ems|emergency)\b",name)
                assert re.search(r"[a-z]",re.sub(r"\b(?:fire|department|rescue|district|volunteer|station|county|ems|emergency|services|service|city|town|township|village|company|of|the)\b","",name))
                assert reported==name or (reported.startswith(name+" ") and re.fullmatch(r"(?:fire )?(?:station|house|headquarters)(?: (?:no|number))?(?: [a-z0-9]+)?",reported[len(name)+1:]))
                if st not in hq_neris_sites:
                    physical=defaultdict(list)
                    for parent in read(app_root/"public/registry/neris-stations"/(st+".json")):
                        for child in parent["stations"]:
                            a=child["address"]
                            if child["parentNameConflict"] or not child["physicalStreetFormat"] or a[3]!=st:continue
                            # Match the historical site-key convention for
                            # vetoes even if the current postal text is malformed.
                            postal=a[4] or ""
                            k=hq_address(a[0],a[2],a[3],postal[:5])
                            if k:physical[k].append("NERIS:"+parent["id"])
                    hq_neris_sites[st]=physical
                assert all(native_routes.get(k)==native_routes[provider] for k in hq_neris_sites[st].get(address,[]))
            if entry["basis"]=="native_station_name_address_parent_retired_key":
                assert entry["claimedKey"]!=provider and entry["claimedKey"] not in native_routes
                assert set(entry["candidateKeys"])=={provider} and site.get("stationId")
            if entry["basis"]=="native_shared_address_unique_station_name":
                original=station_original[st+"/"+str(entry["sourceId"])]
                assert entry["candidateKeys"]==[provider] and site.get("stationId")
                if entry.get("claimedKey") in native_routes:assert native_routes[entry["claimedKey"]]==native_routes[provider]
                # Independently reconstruct the shared address from the retained
                # NERIS catalog; a same-address candidate is not by itself proof.
                def words(value):return re.sub(r"[^a-z0-9]+"," ",(value or "").lower()).strip()
                abbrev={"road":"rd","avenue":"ave","street":"st","boulevard":"blvd","drive":"dr","highway":"hwy","north":"n","south":"s","east":"e","west":"w"}
                def address_key(street,city,zip_code):
                    if not street or not re.match(r"^\d",street) or not city or not zip_code:return None
                    return (" ".join(abbrev.get(w,w) for w in words(street).split()),words(city),zip_code[:5])
                key=address_key(original["ADDRESS"],original["CITY"],original["ZIP"])
                assert key
                matches=[]
                for parent in read(app_root/"public/registry/neris-stations"/(st+".json")):
                    for child in parent["stations"]:
                        a=child["address"]
                        if child["parentNameConflict"] or not child["physicalStreetFormat"] or a[3]!=st:continue
                        if address_key(a[0],a[2],a[4])==key:matches.append((parent,child))
                assert len(matches)>1
                assert {native_routes.get("NERIS:"+p["id"]) for p,c in matches}=={native_routes[provider]}
                names=[c for p,c in matches if c.get("name") and words(c["name"])==words(original["NAME"])]
                assert len(names)==1 and names[0]["id"]==site["stationId"]
            if entry["basis"] in ("native_station_label_address_parent_unresolved_fdid","native_station_operator_form_ordinal_address"):
                operator_form=entry["basis"]=="native_station_operator_form_ordinal_address"
                if operator_form:
                    assert not entry.get("claimedKey") or entry["claimedKey"]==provider
                    assert entry["candidateKeys"]==[provider]
                else:
                    assert entry.get("claimedKey") and entry["claimedKey"] not in native_routes and entry["candidateKeys"]==[provider]
                assert original["STATE"]==st and re.fullmatch(r"\d{5}(?:-\d{4})?",original["ZIP"])
                def w(value):return re.sub(r"[^a-z0-9]+"," ",(value or "").lower()).strip()
                def op(value):
                    value=re.sub(r"^(city|town|village) of ","",w(value))
                    value=re.sub(r"\bdept\b","department",value)
                    value=re.sub(r"\bvol\b","volunteer",value)
                    return re.sub(r"\s+"," ",re.sub(r"\band\b"," ",value)).strip()
                abbrev={"road":"rd","avenue":"ave","street":"st","boulevard":"blvd","drive":"dr","highway":"hwy","north":"n","south":"s","east":"e","west":"w"}
                def address_key(street,city,zip_code):
                    if not street or not re.match(r"^\d",street) or not city or not zip_code:return None
                    return (" ".join(abbrev.get(part,part) for part in w(street).split()),w(city),zip_code[:5])
                k=address_key(original["ADDRESS"],original["CITY"],original["ZIP"])
                assert k
                matches=[]
                for parent in read(app_root/"public/registry/neris-stations"/(st+".json")):
                    for child in parent["stations"]:
                        a=child["address"]
                        if child["parentNameConflict"] or not child["physicalStreetFormat"] or a[3]!=st:continue
                        if address_key(a[0],a[2],a[4])==k:matches.append((parent,child))
                assert len(matches)==1
                parent,child=matches[0]
                assert native_routes.get("NERIS:"+parent["id"])==native_routes[provider] and child["id"]==entry["stationId"]
                owner=op(parent["name"]);source=op(original["NAME"]);current=op(child.get("name"))
                label=r"(?:fire )?station (?:(?:no|number) )?([0-9]+[a-z]?)"
                if operator_form:
                    assert parent["state"]==st and re.fullmatch(r"\d{5}(?:-\d{4})?",child["address"][4])
                    def stem(value):
                        match=re.fullmatch(r"(.+?) (?:volunteer )?fire(?: rescue)? (?:department|company|district)",re.sub(r"\s+(?:inc|incorporated)$","",value))
                        if not match:return None
                        candidate=match.group(1)
                        return candidate if re.search(r"[a-z]",re.sub(r"\b(city|town|township|village|county|fire|department|rescue|district|volunteer|station|ems|service|services|company|of|the)\b","",candidate)) else None
                    historical=re.fullmatch(r"(.+?) ("+label+r")",source)
                    current_label=re.fullmatch(label,w(child.get("name")))
                    assert historical and current_label and stem(historical.group(1)) and stem(historical.group(1))==stem(owner)
                    assert historical.group(3)==current_label.group(1)
                else:
                    assert re.search(r"\b(?:fire|rescue|ems)\b",owner) and re.search(r"[a-z]",re.sub(r"\b(city|town|township|village|county|fire|department|rescue|district|volunteer|station|ems|service|services|of|the)\b","",owner))
                    assert source.startswith(owner+" ")
                    a=re.fullmatch(label,source[len(owner)+1:])
                    b=re.fullmatch(label,current[len(owner)+1:] if current.startswith(owner+" ") else current)
                    assert a and b and a.group(1)==b.group(1)
            if not identity_only:station_bases[entry["basis"]]+=1
            station_routes[st+"/"+str(entry["sourceId"])]=(st,native_routes[provider])
        pa_recovered+=sum(row.get("reason")=="same_applicant_id_jurisdiction_and_exact_name_candidate" and row["status"]=="linked" for row in f["sources"]["publicAssistance"])
        expected["nfirs-incidents"]+=len(read(d/("nfirs-"+st+".json")))
    assert len(profiles)==index["profiles"]
    assert len(county_state)==index["countyCount"]==3144
    geography_review=validate_reviewed_geography(d, profiles, county_state)
    assert county_state==reference_counties
    assert reviewed_fema_seen==set(reviewed_fema)
    federal_afg_seen=set()
    federal_archive_seen=set()
    # Verify the complete public directory denominator independently of the equipment index.
    equipment_index = read_compressed_asset(d / "equipment-evidence-priority.json")
    equipment_population={}
    equipment_rows={}
    for p in equipment_index["population"]:
        ref=p["ref"]
        key=(ref["state"],ref["source"]+"/"+ref["id"])
        assert key not in equipment_population and key in profiles,key
        assert {c["fips"] for c in p["associatedCounties"]}==profiles[key],key
        assert all(county_state[c]==key[0] for c in profiles[key]),key
        equipment_population[key]=p
    assert set(equipment_population)==set(profiles)
    for p in equipment_index["providers"]:
        ref=p["ref"]
        key=(ref["state"],ref["source"]+"/"+ref["id"])
        assert key not in equipment_rows and key in equipment_population and p["equipment"],key
        assert p["serviceClassification"]==equipment_population[key]["serviceClassification"],key
        assert p.get("documentReferences")==equipment_population[key].get("documentReferences"),key
        assert p.get("purchasingEvidence")==equipment_population[key].get("purchasingEvidence"),key
        assert p.get("documentaryPurchasingRecords")==equipment_population[key].get("documentaryPurchasingRecords"),key
        equipment_rows[key]=p["equipment"]
    equipment_counts=Counter()
    portfolio_delivery=Counter()
    documentary_record_fields={g["id"]:set(g["fields"]) for g in read(Path("DATA_DISPLAY_MAPPING.json"))["fullStackLineage"]["groups"] if g["id"] in ("funding","procurement")}
    portfolio_states=Counter()
    portfolio_counties=set()
    asset_context_counts=Counter()
    asset_context_providers=set()
    category_counts=Counter()
    class_counts=Counter()
    for st in states:
        directory=read(d/(st+".json"))
        ops=read(d/("operations-reconciliation-"+st+".json"))["profiles"]
        source_receipts=read(d/("source-delivery-public-"+st+".json"))["providers"]
        for row in directory:
            route=row["ref"]["source"]+"/"+row["ref"]["id"]
            key=(st,route)
            p=equipment_population[key]
            assert p["name"]==row["name"] and p["kind"]==row["kind"] and p["city"]==row["city"],key
            assert p.get("countyFips")== (row["county"] or None),key
            observations=equipment_rows.get(key,[])
            assert len(observations)==ops[route]["equipmentRows"],key
            for c in {r["category"] for r in observations}:category_counts[c]+=1
            for equipment in observations:
                context=equipment.get("assetContext")
                if not context:continue
                assert context["scope"] in ("response-fleet","public-access","municipal-mixed","department-allocation","leased-assets","maintenance-scope","unresolved")
                assert context["quantityBasis"] in ("dated-inventory","purchase","authorized","requested","service-covered","allocation","ordered-bundles","leased-units","replacement","unresolved")
                asset_context_providers.add(key)
                asset_context_counts["observations"]+=1
                asset_context_counts["scope:"+context["scope"]]+=1
                for event in context.get("events",[]):
                    assert event["date"] and event["note"] and event["kind"] in (
                        "ordered", "received", "paid", "allocated", "installed", "in-service",
                        "lease-start", "right-to-use", "replacement-proposed",
                        "replacement-authorized", "replacement-reported",
                    ), (key, equipment["category"], event)
                    asset_context_counts["event:"+event["kind"]]+=1
                for allocation in context.get("allocations",[]):
                    assert allocation["kind"] in ("apparatus","apparatus-group","public-site","department","station") and allocation["label"]
                    assert "quantity" not in allocation or type(allocation["quantity"]) is int and allocation["quantity"]>=0
                    # A named apparatus or public site may never acquire a synthetic station assignment.
                    if allocation["kind"]!="station":assert not any(f in allocation for f in ("stationNumber","stationAddress","stationDirectoryUrl"))
                    asset_context_counts["allocation:"+allocation["kind"]]+=1
            for c in ("aed","monitor","cpr","ventilator"):
                selected=[r for r in observations if r["category"]==c]
                equipment_counts[c+":evaluated"]+=1
                equipment_counts[c+(":withEvidence" if selected else ":withoutEvidence")]+=1
                if any(r["status"]=="In service reported" for r in selected):equipment_counts[c+":inServiceReported"]+=1
            refs=p.get("documentReferenceFamilies",[])
            assert len(refs)==len(set(refs)) and set(refs)<={"aed","monitor","cpr","ventilator"},key
            documents=p.get("documentReferences",[])
            assert {r["family"] for r in documents}==set(refs),key
            receipt=source_receipts[route]["groupRows"]
            assert len(documents)==receipt.get("equipment-document-references",0),key
            if documents:
                portfolio_delivery["documentProfiles"]+=1
                portfolio_delivery["originalMentions"]+=len(documents)
                portfolio_states[st]+=len(documents)
                portfolio_counties.update(profiles[key])
                for doc in documents:
                    encoded=doc["originalText"].encode("utf-16-le")
                    assert type(doc["start"]) is int and type(doc["end"]) is int and 0<=doc["start"]<doc["end"]<=len(encoded)//2,key
                    assert encoded[doc["start"]*2:doc["end"]*2].decode("utf-16-le")==doc["matchedText"],key
                    assert doc["source"]["label"] and doc["source"]["date"] and doc["source"]["url"].startswith("https://"),key
                    assert doc["status"] and doc["role"] and doc["title"] and doc["sourceField"],key
                    for field in ("model","manufacturer","quantity","contractStartsOn","contractEndsOn"):
                        if field in doc:portfolio_delivery["mentionsWith:"+field]+=1
            groups=p.get("documentaryPurchasingRecords",[])
            claimed=set()
            original_ordinals=set()
            for g in groups:
                kind=g["kind"]
                ordinal=g["sourceIndex"]
                assert kind in ("funding","procurement") and type(ordinal) is int and 0<=ordinal<receipt.get(kind,0),key
                assert (kind,ordinal) not in original_ordinals,key
                original_ordinals.add((kind,ordinal))
                record=g["record"]
                digests=source_receipts[route]["documentaryPurchasingSourceDigests"][kind]
                assert len(digests)==receipt[kind],key
                assert typed_registered_row_digest(record,documentary_record_fields[kind])==digests[ordinal],(key,kind,ordinal)
                assert g["referenceIndexes"],key
                for i in g["referenceIndexes"]:
                    assert type(i) is int and 0<=i<len(documents) and i not in claimed,key
                    claimed.add(i)
                    doc=documents[i]
                    if kind=="procurement":
                        assert doc["recordId"]==record["evidenceId"] and doc["source"]==record["source"],key
                        assert doc["originalText"]==record[doc["sourceField"].removeprefix("procurement.")],key
                    elif doc["sourceField"]==(record.get("equipmentSource") or {}).get("field") or doc["sourceField"]=="funding.title":
                        assert doc["source"]==record["source"],key
                        assert doc["originalText"]==((record.get("equipmentSource") or {}).get("text") or record["title"]),key
                portfolio_delivery["originalDocumentary:"+kind]+=1
                if record.get("amount") is not None:portfolio_delivery["originalDocumentary:"+kind+":amount"]+=1
                if kind=="funding" and not record.get("transactionId"):portfolio_delivery["originalDocumentary:funding:noTransactionId"]+=1
            assert claimed==set(range(len(documents))),key
            purchasing=p.get("purchasingEvidence")
            if purchasing:
                assert set(purchasing)<={"registryKey","registryName","funding","procurement"},key
                assert purchasing["registryKey"] and purchasing["registryName"] and (observations or documents),key
                assert len(purchasing.get("procurement",[]))==receipt.get("procurement",0),key
                assert len(purchasing.get("funding",[]))<=receipt.get("funding",0),key
                portfolio_delivery["purchasingContextProfiles"]+=1
                portfolio_delivery["fundingTransactionRows"]+=len(purchasing.get("funding",[]))
                portfolio_delivery["procurementRows"]+=len(purchasing.get("procurement",[]))
                for transaction in purchasing.get("funding",[])+purchasing.get("procurement",[]):
                    assert transaction["transactionId"] and transaction["source"]["url"].startswith("https://"),key
            elif observations or documents:
                assert not receipt.get("procurement",0),key
            for c in refs:equipment_counts[c+":documentReferences"]+=1
            for c in refs:
                if not any(r["category"]==c for r in observations):equipment_counts[c+":documentOnly"]+=1
            svc=p["serviceClassification"]
            obs=svc["observations"]
            assert set(svc["clinical"])=={v for o in obs for v in o.get("clinical",[])},key
            assert set(svc["transport"])=={v for o in obs for v in o.get("transport",[])},key
            assert svc["noMedicalReported"]==any(o.get("noMedical",False) for o in obs),key
            assert svc["conflictingMedicalScope"]==(svc["noMedicalReported"] and bool(svc["clinical"] or svc["transport"] or svc["communityParamedicine"])),key
            for level in svc["clinical"]:class_counts["clinical:"+level]+=1
            for level in svc["transport"]:class_counts["transport:"+level]+=1
            if not svc["clinical"]:class_counts["clinical:unknown"]+=1
            if not svc["transport"]:class_counts["transport:unknown"]+=1
    assert equipment_index["providerCount"]==len(equipment_rows)
    assert equipment_index["equipmentRecordCount"]==sum(map(len,equipment_rows.values()))
    assert equipment_index["categoryProviderCounts"]=={c:category_counts[c] for c in ("aed","monitor","cpr","ventilator","supplies")}
    asset_context_counts["providers"]=len(asset_context_providers)
    print("Retained asset lifecycle observations: "+json.dumps(dict(asset_context_counts)))
    equipment_population_verification={"portfolioOriginalDelivery":{**dict(portfolio_delivery),"statesWithMentions":dict(portfolio_states),"directoryCountiesWithMentions":len(portfolio_counties)},"assetLifecycle":dict(asset_context_counts),"providers":len(equipment_population),"evaluations":len(equipment_population)*4,"equipmentCounts":dict(equipment_counts),"reportedServiceCounts":dict(class_counts)}
    print("National canonical equipment population and service segmentation: "+json.dumps(equipment_population_verification))
    expected["provider-geography"]=len(profiles)
    # Explicitly authorized public candidate identity allowlist; state-only scope.
    # Exact equality prohibits extra identity, license, source and affiliation fields.
    clinical_coverage=read(d/"clinical-coverage-national.json")
    candidate_source=read(Path("research/clinical-intelligence/physician-npi-candidates-2026-12-02.json"))
    candidate_states=Counter();candidate_rows=[]
    for candidate in candidate_source["rows"]:
        assert candidate["identityStatus"]=="candidate_pending_independent_license_and_affiliation_corroboration"
        assert candidate["observedOn"]==candidate_source["observedOn"] and candidate["state"] in clinical_coverage["states"]
        candidate_states[candidate["state"]]+=1
        assert type(candidate["registryName"]) is str and candidate["registryName"].strip()
        assert type(candidate["npi"]) is str and len(candidate["npi"])==10 and candidate["npi"].isascii() and candidate["npi"].isdigit()
        candidate_rows.append({k:candidate[k] for k in ("state","registryName","npi","identityStatus")})
    physician_candidate_scope_receipt={"schemaVersion":2,"scope":"state-only-unconfirmed-candidate-rows","observedOn":candidate_source["observedOn"],"candidateRows":len(candidate_source["rows"]),"states":dict(candidate_states),"rows":candidate_rows}
    assert clinical_coverage["physicianCandidateCoverage"]==physician_candidate_scope_receipt, "Authorized candidate value, count, or restricted-field publication mismatch"
    physician_ledger=clinical_coverage["physicianReconciliation"]["byNpi"]
    expected["physician-cms"]=len(physician_ledger)
    raw_dir=Path("artifacts/ems-territory-intelligence/src/data")
    original=read(raw_dir/"providerPhysicianCmsSnapshot.json")
    extra=read(raw_dir/"providerSupplementalPhysicianCmsSnapshot.json")
    assert original["sources"]==extra["sources"]
    raw_physicians=dict(original["physicians"])
    for npi,value in extra["physicians"].items():
        assert npi not in raw_physicians or raw_physicians[npi]==value
        raw_physicians[npi]=value
    from physician_api_edition import reviewed_physician_api
    api_records=reviewed_physician_api(raw_dir,original)
    assert not set(api_records)&set(raw_physicians)
    raw_physicians.update(api_records)
    assert set(raw_physicians)==set(physician_ledger)
    physician_expected={}
    clinical_projection={(p['ref']['state'],p['ref']['source']+'/'+p['ref']['id']):p for p in read(d/'clinical-coverage-national.json')['clinicalProfiles']}
    clinical_facts_expected={}
    for (state,route),p in clinical_projection.items():
        if p['roles']:clinical_facts_expected[state+'/'+route+'/people']={'kind':'medical-oversight','roles':p['roles']}
        if p['quality']:clinical_facts_expected[state+'/'+route+'/quality']={'kind':'quality','metrics':p['quality']}
    clinical_facts_seen=set()
    physician_original={}
    physician_api=read(raw_dir/'providerReviewedPhysicianCmsApi.json')['providers']
    physician_values_verified=Counter()
    physician_native_fields=0
    physician_source_geography=Counter()
    for kind in ("annual","procedures","measures","scores"):
        dataset="physician-"+kind
        expected_rows={}
        for npi,record in raw_physicians.items():
            data=record.get(kind)
            rows=data if isinstance(data,list) else [data] if data is not None else []
            for i,row in enumerate(rows,1):
                source_id=f"{npi}/{kind}/{i}"
                expected_rows[source_id]={(r["state"],r["route"]) for r in physician_ledger[npi]["routes"]}
                source=original["sources"][kind]
                q=physician_api.get(npi,{}).get(kind)
                obs={"sourceId":source_id,"npi":npi,"kind":kind,"sourceRow":i,"reportingYear":source["year"],"dataset":source["dataset"],"sourceUrl":source["url"],"sourceSha256":source["sha256"],"values":row}
                if q:
                    api_row=q["rows"][i-1]
                    obs.update(sourceUrl=api_row["sourceUrl"],nativeRecordId=api_row["recordId"],sourceAcquisition="official-api",reportingPeriod=q["reportingPeriod"],publicationDate=q["publicationDate"])
                physician_original[source_id]=obs
        expected[dataset]=len(expected_rows)
        physician_expected[dataset]=expected_rows
    contract=read(Path("DATA_DISPLAY_MAPPING.json"))["relationshipDestinations"]["datasets"]
    assert set(contract)==set(index["datasets"])
    assert all(index["datasets"][k]["destination"]==v for k,v in contract.items())
    billing_snapshot=read(d/"billing-reconciliation-national.json")
    billing_ledger=billing_snapshot["byNpi"]
    expected["organization-billing"]=len(billing_ledger)
    # Compare all actually shipped source values against the retained editions, not only counts.
    billing_app=Path("artifacts/ems-territory-intelligence")
    billing_refs={}
    billing_source_states={}
    ground_payer_npis=set()
    positive_medicaid_npis=set()
    billing_original_counts=Counter()
    for digit in range(10):
        name=f"medicare-2024-{digit}.json"
        with gzip.open(billing_app/"build/data"/(name+".gz"),"rt",encoding="utf-8") as f:
            original_medicare=json.load(f)
        assert read(d/name)==original_medicare,("Medicare published source mismatch",digit)
        assert original_medicare["dataset"]=="92396110-2aed-4d63-a6a2-5d6207d46a29"
        for npi,provider in original_medicare["providers"].items():
            assert npi[1]==str(digit) and npi not in billing_refs
            assert len(provider)==5
            rows=provider[4]
            assert all(len(r)==8 and r[1] in ("F","O") and r[0] in original_medicare["codes"] for r in rows)
            assert len({(r[0],r[1]) for r in rows})==len(rows)
            billing_refs[npi]={"npi":npi,"medicare":{"shard":"data/providers/"+name,"dataset":original_medicare["dataset"],"checked":original_medicare["checked"],"rowCount":len(rows)}}
            billing_source_states[npi]=provider[2]
            if provider[3]=='Ambulance Service Provider' and any(r[0] in {'A0427','A0429','A0433'} and (r[3] or 0)>0 for r in rows):ground_payer_npis.add(npi)
            billing_original_counts["medicareNpis"]+=1
            billing_original_counts["medicareServiceRows"]+=len(rows)
            billing_original_counts["medicarePackedFieldOccurrences"]+=sum(len(r) for r in rows)+4
    for prefix in range(10,20):
        name=str(prefix)+".json"
        original_medicaid=read(billing_app/"public/data/medicaid"/name)
        assert read(d.parent/"medicaid"/name)==original_medicaid,("Medicaid published source mismatch",prefix)
        for npi,years in original_medicaid.items():
            assert npi[:2]==str(prefix)
            ref=billing_refs.setdefault(npi,{"npi":npi})
            assert "medicaid" not in ref
            assert all(re.fullmatch(r"\d{4}",year) and len(row)==2 and all(type(v)==int and abs(v)<=9007199254740991 for v in row) for year,row in years.items())
            ref["medicaid"]={"shard":"data/medicaid/"+name,"years":sorted(years)}
            if any(v[0]>0 for v in years.values()):positive_medicaid_npis.add(npi)
            billing_original_counts["medicaidNpis"]+=1
            billing_original_counts["medicaidAnnualRows"]+=len(years)
            billing_original_counts["medicaidNumericFieldOccurrences"]+=2*len(years)
    assert set(billing_refs)==set(billing_ledger)
    reciprocal_root=Path("scripts/data/evidence/primary-nppes-phone-dba-identity/2026-11-26")
    reciprocal_zip=(reciprocal_root/"original.zip").read_bytes()
    assert hashlib.sha256(reciprocal_zip).hexdigest()=="cdcf7a2906f271c997d4699a0fe8b9a807c6ee304ba3579cfa19a32edd00eb1f"
    with zipfile.ZipFile(reciprocal_root/"original.zip") as archive:
        assert archive.namelist()==["report.json"]
        reciprocal_raw=archive.read("report.json")
    reciprocal_sha=hashlib.sha256(reciprocal_raw).hexdigest()
    assert reciprocal_sha=="1d3cef364553555c883bfa9646814a9e5c6afccbcf82452387cef17ff034dc4d"
    pairs=json.loads(reciprocal_raw)["candidatePairs"]
    recovery=billing_snapshot["reciprocalRecovery"]
    assert recovery["sourceReportSha256"]==reciprocal_sha and recovery["sourcePairs"]==len(pairs)==307
    decisions={r["npi"]:r for r in recovery["decisions"]}
    assert len(decisions)==len(recovery["decisions"])==len(pairs)
    target_counts=Counter(p["donorPrimaryKey"] for p in pairs)
    normalized=lambda v: re.sub(r"[^A-Z0-9]","",unicodedata.normalize("NFKD",v or "").upper())
    registry_cache={}
    directory_cache={}
    link_cache={}
    for p in pairs:
        npi=p["key"][4:];decision=decisions[npi];state=p["state"];target=p["donorPrimaryKey"]
        assert decision["state"]==state and decision["target"]==target and decision["nameRule"]==p["nameBasis"]["rule"]
        native=p["cmsNativeRecord"]["native"]
        taxonomies={v for k,v in native.items() if re.fullmatch(r"Healthcare Provider Taxonomy Code_\d+",k)}
        ground=bool(taxonomies & {"341600000X","3416L0300X"})
        basis="ground-emergency-medicare" if ground and npi in ground_payer_npis and billing_source_states.get(npi)==state else "positive-medicaid-land-taxonomy" if "3416L0300X" in taxonomies and npi not in billing_source_states and npi in positive_medicaid_npis else "none"
        assert decision["payerBasis"]==basis,npi
        assert (decision["status"]=="no-retained-payer")== (npi not in billing_refs),npi
        if decision["status"]!="linked":continue
        assert basis!="none" and target_counts[target]==1 and p["nameBasis"]["rule"]=="normalized-complete-native-name",npi
        assert native["NPI"]==npi and native["Entity Type Code"]=="2",npi
        assert p["reciprocalPhoneOwners"]=={"cmsType2AmbulanceOrganizations":1,"usfaNativeDepartments":1},npi
        if state not in registry_cache:
            registry_cache[state]={r[0]:r for r in read(billing_app/"public/registry/national"/(state+".json"))}
            directory_cache[state]={r["ref"]["source"]+"/"+r["ref"]["id"]:r for r in read(d/(state+".json"))}
            link_cache[state]=read(d/("billing-links-"+state+".json"))
        raw=registry_cache[state]["nppes:"+npi]
        donor=registry_cache[state]["usfa:"+target[5:]]
        route="registry/usfa:"+target[5:]
        assert decision["route"]=={"state":state,"route":route},npi
        assert raw[1]=="NPPES" and raw[3]==state and not raw[9] and normalized(raw[2])==normalized(p["primaryName"])==normalized(p["cmsNativeRecord"]["name"]),npi
        assert donor[1]=="USFA" and donor[3]==state and normalized(donor[2])==normalized(p["donorOriginalName"]),npi
        native_address=p["cmsNativeRecord"]["primaryAddress"];native_fire=p["usfaNativeRecord"]["native"]
        assert native_address["state"]==state and native_address["country"] in ("","US") and normalized(raw[4])==normalized(native_address["city"]) and raw[5][:5]==native_address["postalCode"][:5],npi
        assert normalized(donor[4])==normalized(native_fire["HQ city"]) and donor[5][:5]==native_fire["HQ zip"][:5],npi
        provider=directory_cache[state][route]
        assert normalized(provider["name"])==normalized(donor[2]) and provider["county"]==p["nativeCountyBinding"]["countyFips"],npi
        assert link_cache[state][target]=={"npi":npi,"sourceUrl":"https://npiregistry.cms.hhs.gov/provider-view/"+npi,"matchBasis":"Reciprocal CMS and USFA source identity","corroborationUrl":"https://apps.usfa.fema.gov/registry/api/download/national"},npi
        assert [(t["state"],t["route"]) for t in billing_ledger[npi]["routes"]]==[(state,route)],npi
    reciprocal_counts=Counter(r["status"] for r in decisions.values())
    print("Nationwide retained native billing identity recovery: "+json.dumps(dict(reciprocal_counts),sort_keys=True))
    billing_seen=set()
    billing_original_counts["distinctBillingNpis"]=len(billing_refs)
    practice_ledger=read(d/"practice-reconciliation-national.json")
    expected["nppes-practices"]=practice_ledger["sourceRows"]
    practice_links={row["sourceKey"]:row for row in practice_ledger["rows"]}
    app=Path("artifacts/ems-territory-intelligence")
    reviewed_practices=read(app/"src/data/reviewedPracticeCountyEvidence.json")
    assert reviewed_practices
    reviewed_seen=set()
    raw_practices={row["sourceKey"]:row for prefix in range(10,20) for row in read(app/"public/registry/nppes-secondary"/(str(prefix)+".json"))}
    raw_geocodes={row["sourceKey"]:row for prefix in range(10,20) for row in read(app/"public/registry/nppes-secondary-geocode"/(str(prefix)+".json"))}
    assert len(raw_practices)==len(raw_geocodes)==len(practice_links)==expected["nppes-practices"]
    assert set(raw_practices)==set(raw_geocodes)==set(practice_links)
    assert set(reviewed_practices)<=set(raw_practices)
    with gzip.open(app/"build/data/single-county-zcta.json.gz","rt",encoding="utf-8") as f:
        zip_counties=json.load(f)
    with gzip.open(app/"build/data/provider-locality-counties.json.gz","rt",encoding="utf-8") as f:
        locality_index=json.load(f)["zipLocalities"]
    # Independent reconstruction from the original WGS84 archive and current
    # bundled cartographic county reference. This is source geography only.
    station_boundaries=defaultdict(list)
    seen_boundary_ids=set()
    for feature in read(app/"public/data/us-counties-boundaries.json")["features"]:
        code=feature["id"]
        if code not in county_state:continue
        assert code not in seen_boundary_ids and county_state[code]==feature["properties"]["STATE_CODE"]
        seen_boundary_ids.add(code)
        station_boundaries[county_state[code]].append(feature)
    assert seen_boundary_ids==set(county_state)
    def ring_contains(x,y,ring):
        inside=False
        for (a,b),(c,d) in zip(ring,ring[-1:]+ring[:-1]):
            if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a:inside=not inside
        return inside
    def point_county(point,state):
        x,y=point
        matches=[]
        for feature in station_boundaries[state]:
            west,south,east,north=feature["properties"]["BBOX"]
            if not(west<=x<=east and south<=y<=north):continue
            geometry=feature["geometry"]
            polygons=[geometry["coordinates"]] if geometry["type"]=="Polygon" else geometry["coordinates"]
            if any(ring_contains(x,y,poly[0]) and not any(ring_contains(x,y,h) for h in poly[1:]) for poly in polygons):
                matches.append(feature["id"])
        return matches[0] if len(matches)==1 else None
    def extra_station_county(key,original):
        st=original["STATE"]
        code=original.get("FIPS")
        point=station_points.get(key)
        postal=(original.get("ZIP") or "").strip()
        city="".join(c for c in unicodedata.normalize("NFKD",original.get("CITY") or "").lower() if c in "abcdefghijklmnopqrstuvwxyz0123456789")
        precision=original.get("GEOPREC")
        if not point or not isinstance(code,str) or not re.fullmatch(r"[0-9]{5}",code) or county_state.get(code)!=st or st not in states:return None,None
        if precision not in ("ONENTITY","BLOCKFACE") or not re.fullmatch(r"[0-9]{5}(?:-[0-9]{4})?",postal) or not city or not re.match(r"^[0-9]+\s+\S",(original.get("ADDRESS") or "").strip()):return None,None
        z=postal[:5]
        if z in zip_counties or st+":"+city+":"+z in locality_index:return None,None
        if point_county(point,st)!=code:return None,None
        return code,"HIFLD historical reported county FIPS and "+("on-entity" if precision=="ONENTITY" else "blockface")+" point agree with bundled county boundary"
    practice_scope_counts=Counter()
    for key,source in raw_practices.items():
        geo=raw_geocodes[key]
        address=source["address"]
        assert geo["parentNpi"]==source["parentNpi"] and geo["address"]==address
        city="".join(c for c in unicodedata.normalize("NFKD",address["city"]).lower() if c in "abcdefghijklmnopqrstuvwxyz0123456789")
        zipcode=address["zip"][:5]
        street=geo["censusCountyAsReported"]
        zip_county=zip_counties.get(zipcode)
        locality=locality_index.get(address["state"]+":"+city+":"+zipcode)
        county=street if street is not None else zip_county if zip_county is not None else locality
        basis="Census street-range match" if street is not None else "Census 2020 ZIP area" if zip_county is not None else "USGS and Census locality match"
        reviewed_evidence=None
        if county is None and key in reviewed_practices:
            reviewed=reviewed_practices[key]
            assert reviewed["address"]==address and reviewed["sourceRow"]==raw_practices[key]["sourceRow"],key
            county=reviewed["county"]
            assert county_state.get(county)==address["state"],key
            basis="Reviewed authoritative base address"
            reviewed_evidence=reviewed["evidence"]
            assert reviewed_evidence["url"].startswith("https://") and reviewed_evidence["limitation"],key
            reviewed_seen.add(key)
        if not county or county_state.get(county)!=address["state"]:county,basis=None,None
        link=practice_links[key]
        assert link.get("sourceCountyEvidence")==reviewed_evidence,key
        assert link.get("sourceCounty")==county and link.get("sourceCountyBasis")==basis,key
        if link.get("ref"):assert link.get("county")==county,key
        else:
            assert not link.get("county"),key
            if county:practice_scope_counts["held_with_source_county"]+=1
        if county:practice_scope_counts["source_county_total"]+=1
        candidates=link.get("candidateRefs",[])
        if link["status"]=="ambiguous_billing_identity":
            assert len(candidates)>1 and len({(r["state"],r["source"],r["id"]) for r in candidates})==len(candidates)
            practice_scope_counts["ambiguous_with_candidates"]+=1
        else:assert not candidates,key
    funding=read(d/"funding-reconciliation-national.json")
    expected["funding-afg"]+=len(funding["outsideDirectory"]["afg"])
    expected["funding-pa"]+=len(funding["outsideDirectory"]["publicAssistance"])
    ops=read(d/"operations-reconciliation-national.json")
    expected["historical-stations"]+=len(ops["outsideStationRows"])
    expected["archive-contacts"]=ops["archiveContacts"]["eligibleRecords"]
    # Read independently from the two checksum-pinned original public
    # organization archives, without relying on the contact projection.
    contact_original={}
    contact_localities={}
    source_rows=native_fire_rows
    for link in fire["baselineReconciliation"]:
        if link["outcome"]!="exact-fdid-state-name-city-zip" or len(link["nativeSourceRowNumbers"])!=1:continue
        r=source_rows[link["nativeSourceRowNumbers"][0]]
        key=link["primaryKey"]
        assert key=="FDID:"+r["HQ state"]+":"+r["FDID"] and key not in contact_original
        contact={"agency":r["Fire dept name"],"state":r["HQ state"],"label":"USFA National Fire Department Registry","date":"2026-11-26"}
        for out,field in (("phone","HQ phone"),("fax","HQ fax"),("website","Website"),("organization","Organization Type"),("emergencyManagement","Primary agency for emergency mgmt")):
            if r.get(field):contact[out]=r[field]
        mail=", ".join(r[field] for field in ("Mail addr1","Mail addr2","Mail PO box","Mail city","Mail state","Mail zip") if r.get(field))
        if mail:contact["mailing"]=mail
        contact_original[key]={"sourceKey":key,"sourceKind":"usfa","sourceUrl":"https://apps.usfa.fema.gov/registry/api/download/national","contact":contact}
        contact_localities[key]=("USFA reported headquarters",r["HQ state"],r.get("HQ city",""),r.get("HQ zip",""))
    del fire,source_rows
    from datetime import datetime
    cms=contact_archive("primary-nppes-native","source/native-primary.json")
    def native_date(value):
        if not value:return None
        return datetime.strptime(value,"%m/%d/%Y").date()
    for r in cms["records"]:
        key=r["key"]
        native=r["native"]
        assert key=="NPI:"+r["npi"] and native["NPI"]==r["npi"] and native["Entity Type Code"]=="2"
        deact=native_date(r["deactivationDate"])
        react=native_date(r["reactivationDate"])
        if deact and (not react or deact>=react):continue
        assert key not in contact_original
        contact={"agency":r["name"],"state":r["primaryAddress"]["state"],"label":"CMS NPPES business practice record","date":cms["sourceDate"]}
        if r.get("telephone"):contact["phone"]=r["telephone"]
        licenses=[]
        for i in range(1,16):
            if not native.get("Healthcare Provider Taxonomy Code_"+str(i),"").startswith("3416"):continue
            identifier=native.get("Provider License Number_"+str(i))
            state=native.get("Provider License Number State Code_"+str(i))
            if identifier and not re.fullmatch(r"(?:n/?a|none|unknown|<unavail>)",identifier,re.I):
                value=" · ".join(v for v in (identifier,state) if v)
                if value not in licenses:licenses.append(value)
        if licenses:contact["licenses"]=licenses
        for target,field in (("reportedOtherName","Provider Other Organization Name"),("reportedOtherNameTypeCode","Provider Other Organization Name Type Code"),("registryLastUpdated","Last Update Date")):
            if native.get(field):contact[target]=native[field]
        taxonomy_codes=[native["Healthcare Provider Taxonomy Code_"+str(i)] for i in range(1,16) if native.get("Healthcare Provider Taxonomy Code_"+str(i))]
        if taxonomy_codes:contact["reportedTaxonomyCodes"]=taxonomy_codes
        contact_original[key]={"sourceKey":key,"sourceKind":"nppes","sourceUrl":"https://npiregistry.cms.hhs.gov/provider-view/"+r["npi"],"contact":contact}
        a=r["primaryAddress"]
        if a["country"] in ("","US"):contact_localities[key]=("NPPES reported business practice",a["state"],a["city"],a["postalCode"])
    del cms
    assert len(contact_original)==expected["archive-contacts"]
    # Independently reconstruct native locality scope from the original
    # archives and pinned Census/USGS reference tables. No route or provider
    # county is used to determine the source address county.
    contact_counties={}
    for key,(role,state,city,postal) in contact_localities.items():
        normalized="".join(c for c in unicodedata.normalize("NFKD",city).lower() if c in "abcdefghijklmnopqrstuvwxyz0123456789")
        postal=postal.strip()
        if state not in states or state!=contact_original[key]["contact"]["state"] or not normalized or not re.fullmatch(r"\d{5}(?:-?\d{4})?",postal):continue
        zipcode=postal[:5]
        zip_county=zip_counties.get(zipcode)
        locality_county=locality_index.get(state+":"+normalized+":"+zipcode)
        if zip_county and locality_county and zip_county!=locality_county:continue
        county=zip_county or locality_county
        if county and county_state.get(county)==state:
            contact_counties[key]=(county,role+" locality; "+("Census 2020 ZIP area" if zip_county else "USGS and Census locality match"))
    contact_seen=set()
    contact_route_bindings=set()
    contact_delivery=Counter()
    contact_county_seen=set()
    official=read(d/"official-eligibility-reconciliation.json")
    expected["official-enrollment"]=official["sourceRows"]
    expected["official-credential"]=official["credentialRows"]
    # Reconstruct the original eligibility values from the retained source files,
    # not from the emitted provider projections or eligibility association ledger.
    eligibility_root=Path("research/clinical-intelligence")
    pecos_root=eligibility_root/"pecos-q4-2026"
    pecos_manifest=read(pecos_root/"manifest.json")
    native_enrollment={}
    for state,n in pecos_manifest["stateRows"].items():
        original_rows=read(pecos_root/(state+".json"))
        assert len(original_rows)==n
        for fields in original_rows:
            assert len(fields)==len(pecos_manifest["columns"])
            values=dict(zip(pecos_manifest["columns"],fields))
            assert values["MULTIPLE_NPI_FLAG"] in ("Y","N")
            key=state+"/"+values["ENRLMT_ID"]
            assert key not in native_enrollment
            native_enrollment[key]={"kind":"enrollment","state":state,"extractDate":pecos_manifest["extractDate"],
                "sourceUrl":pecos_manifest["sourceCsvUrl"],"values":values}
    mo=read(eligibility_root/"mo-operating-credentials-2026-12-02.json")
    native_credentials={}
    for source in mo["sources"]:
        assert len(source["rows"])==source["count"]
        field=source["identifierField"]
        for values in source["rows"]:
            key="MO/"+source["scope"]+":"+values[field]
            assert key not in native_credentials
            native_credentials[key]={"kind":"credential","scope":source["scope"],"observedOn":mo["observedOn"],
                "sourceUrl":source["url"],"identifierField":field,"values":values}
    assert len(native_enrollment)==pecos_manifest["sourceRows"]==official["sourceRows"]
    assert len(native_credentials)==official["credentialRows"]
    eligibility_original={"official-enrollment":native_enrollment,"official-credential":native_credentials}
    eligibility_seen=defaultdict(set)
    eligibility_counts=Counter()
    eligibility_dispositions={}
    for state,entries in official["states"].items():
        for entry in entries:
            dataset="official-enrollment" if entry["type"]=="enrollment" else "official-credential"
            key=(dataset,state+"/"+entry["id"])
            assert key not in eligibility_dispositions
            eligibility_dispositions[key]=entry
    for entry in official["outsideDirectory"]:
        key=("official-enrollment",entry["state"]+"/"+entry["id"])
        assert key not in eligibility_dispositions
        eligibility_dispositions[key]=dict(entry,candidates=[])
    assert len(eligibility_dispositions)==len(native_enrollment)+len(native_credentials)
    wa=read(d/"wa-ambulance-rate-reconciliation.json")
    wa_native=read(Path("research/financial-intelligence/wa-ground-ambulance-locally-set-rates-2026-12-02.json"))
    assert wa_native["count"]==len(wa_native["rows"])==643
    wa_expected={"wa-rates":{str(i):r for i,r in enumerate(wa_native["rows"],1)},
                 "wa-contractors":{str(i):r for i,r in enumerate(wa_native["rows"],1) if r["rate_type"]=="contract1"}}
    wa_audits={"wa-rates":{str(r["sourceRow"]):r for r in wa["audit"]},"wa-contractors":{str(r["sourceRow"]):r for r in wa["contractorAudit"]}}
    assert len(wa_expected["wa-contractors"])==101
    for dataset,records in wa_expected.items():
        assert set(wa_audits[dataset])==set(records)
        expected[dataset]=len(records)
    wa_county_index={v["NAME"].removesuffix(" County").strip().lower():v["GEOID"] for v in county_fixture if v["USPS"]=="WA"}
    wa_delivered=Counter()
    wa_county_associations=Counter()
    root=d.parent.parent/"registry"
    for dataset,folder,field in [("neris-incidents","neris-incidents","departments"),("neris-departments","neris-department-facts","sourceRows")]:
        expected[dataset]=sum(s[field] for s in read(root/folder/"index.json")["states"].values())
    assert set(expected)==set(index["datasets"])==set(index["national"])
    assert len(funding_geography)==sum(expected[k] for k in ("funding-afg","funding-pa","funding-other","funding-state-ems"))-len(funding["outsideDirectory"]["afg"])-len(funding["outsideDirectory"]["publicAssistance"])
    provider_counts=defaultdict(Counter)
    practice_original_seen=set()
    equipment_reference_counts=Counter()
    contract_narratives_expected,contract_narrative_counts=original_contract_narratives(app)
    contract_narrative_awards=set()
    equipment_reference_geography=Counter()
    equipment_reference_providers=set()
    verified_equipment_award_projections=0
    equipment_award_shards={}
    equipment_source_delivery_shards={}
    equipment_native_seen=set()
    scoped_delivery=Counter()
    for dataset,expected_count in expected.items():
        ledger=read_compressed_asset(d/("reconciliation-source-"+dataset+".json"))
        assert ledger["dataset"]==dataset and ledger["schemaVersion"]==1
        rows=ledger["records"]
        # NFIRS may include records from outside state/DC; retain those rows as well.
        if dataset=="nfirs-incidents":assert len(rows)>=expected_count
        else:assert len(rows)==expected_count,(dataset,len(rows),expected_count)
        assert len({row["id"] for row in rows})==len(rows)
        if dataset in physician_expected:
            actual={r["id"]:{(t["state"],t["route"]) for t in r.get("routes",[])} for r in rows}
            assert actual==physician_expected[dataset],dataset
        if dataset=="historical-stations":
            actual={r["id"]:(r["routes"][0]["state"],r["routes"][0]["route"]) for r in rows if r["status"]=="linked"}
            assert actual==station_routes
        totals=new_counts()
        state_totals=defaultdict(new_counts)
        county_totals=defaultdict(new_counts)
        scope_national=scope_counts()
        scope_state=defaultdict(scope_counts)
        scope_county=defaultdict(scope_counts)
        expected_state_rows=defaultdict(list)
        for row in rows:
            assert row["status"] in STATUS and row["reason"]
            original_contract=row.get("otherFundingObservation")
            if dataset=="funding-other" and original_contract and original_contract["kind"]=="federal-contract":
                award=original_contract["record"]["id"]
                expected_narratives=contract_narratives_expected.get(award,{})
                count=verify_contract_narratives(row,expected_narratives)
                if count:
                    assert award not in contract_narrative_awards,award
                    contract_narrative_awards.add(award)
                    contract_narrative_counts["awardsWithNarratives"]+=1
                    contract_narrative_counts["deliveredFields"]+=count
                    if not row.get("routes"):
                        contract_narrative_counts["unlinkedAwardsWithNarratives"]+=1
                        contract_narrative_counts["unlinkedDeliveredFields"]+=count
                    if row.get("sourceCounty"):
                        contract_narrative_counts["sourceCountyAwardsWithNarratives"]+=1
            else:assert not row.get("equipmentNarratives"),row["id"]
            # Reconstruct text from independently validated original-source fields.
            source_field=None
            source_text=None
            if row.get("stateEmsObservation"):
                source_field="stateEmsObservation.purpose"
                source_text=row["stateEmsObservation"]["purpose"]
            elif row.get("paObservation"):
                source_field="paObservation.projectTitle"
                source_text=row["paObservation"]["projectTitle"]
            elif row.get("otherFundingObservation"):
                original=row["otherFundingObservation"]
                field="description" if original["kind"]=="federal-contract" else "purpose"
                source_field="otherFundingObservation.record."+field
                source_text=original["record"][field]
            if source_field:
                equipment_reference_counts["sourceRecordsScanned"]+=1
                equipment_reference_counts["scanned:"+dataset]+=1
            reference=row.get("equipmentReferences")
            if reference:
                assert source_field and reference["sourceField"]==source_field and source_text
                assert reference["mentions"],(dataset,row["id"])
                encoded=source_text.encode("utf-16-le")
                last_end=0
                equipment_reference_counts["recordsWithReferences"]+=1
                equipment_reference_counts["records:"+dataset]+=1
                equipment_reference_counts["providerLinkedRecords" if row.get("routes") else "providerUnlinkedRecords"]+=1
                for target in row.get("routes",[]):
                    key=(target["state"],target["route"])
                    equipment_reference_providers.add(key)
                    state,route=key
                    if row.get("stateEmsObservation"):
                        native=row["stateEmsObservation"]
                        if state not in equipment_award_shards:equipment_award_shards[state]=read(d/("awards-"+state+".json"))
                        # All generated state award rows use exact native IDs.
                        matched=[f for entries in equipment_award_shards[state]["byProvider"].values() for f in entries if f.get("evidenceId")==native["recordId"]]
                        assert len(matched)==1,(dataset,row["id"],key)
                        fund=matched[0]
                        assert fund["equipmentSource"]=={"recordId":native["recordId"],"field":source_field,"text":source_text,"role":"grant-recipient"},row["id"]
                        assert fund["identityReview"]["recordId"]==native["recordId"]
                        # Validate target against native provider key, not merely a matching award somewhere in the state.
                        route_kind,target_id=route.split("/",1)
                        if route_kind=="registry" and target_id.startswith("usfa:"+state+":"):
                            provider_key="FDID:"+target_id.removeprefix("usfa:")
                        elif route_kind=="registry" and re.fullmatch(r"nppes:\d{10}",target_id):
                            provider_key="NPI:"+target_id.removeprefix("nppes:")
                        elif route_kind=="neris" and re.fullmatch(r"FD\d{8}",target_id):
                            provider_key="NERIS:"+target_id
                        elif route_kind=="state-ems":
                            provider_key="STATE-EMS:"+state+(":license:" if state in ("FL","MA") else ":agency-code:")+target_id
                        else:
                            raise AssertionError(("Unsupported native grant destination",key))
                        assert fund["identityReview"]["providerKey"]==provider_key,(row["id"],key)
                        assert {m["family"] for m in reference["mentions"]}<=set(equipment_population[key].get("documentReferenceFamilies",[])),key
                        if state not in equipment_source_delivery_shards:equipment_source_delivery_shards[state]=read(d/("source-delivery-public-"+state+".json"))
                        receipt=equipment_source_delivery_shards[state]["providers"][route]
                        assert receipt["groupRows"].get("equipment-document-references",0)>=len(reference["mentions"]),key
                        assert native["recordId"] not in equipment_native_seen
                        equipment_native_seen.add(native["recordId"])
                        verified_equipment_award_projections+=1
                for state in row.get("sourceScopeStates",[]):equipment_reference_geography["sourceState:"+state]+=1
                if row.get("sourceCounty"):equipment_reference_geography["sourceCountyRecords"]+=1
                for m in reference["mentions"]:
                    assert m["family"] in ("aed","monitor","cpr","ventilator")
                    assert type(m["start"]) is int and type(m["end"]) is int and last_end<=m["start"]<m["end"]<=len(encoded)//2
                    assert encoded[m["start"]*2:m["end"]*2].decode("utf-16-le")==m["matchedText"]
                    last_end=m["end"]
                    equipment_reference_counts["mentions:"+m["family"]]+=1
                    assert m["context"] in ("equipment reference","accessory, service or program reference")
                    if m.get("model"):equipment_reference_counts["namedModelMentions"]+=1
                    if "quantity" in m:
                        assert m["context"]=="equipment reference" and type(m["quantity"]) is int and 1<=m["quantity"]<=999
                        assert str(m["quantity"])==m["quantityText"]
                        prefix=encoded[:m["start"]*2].decode("utf-16-le")
                        suffix=encoded[m["end"]*2:].decode("utf-16-le")
                        if m["quantityPosition"]=="before":
                            assert re.search(r"(?:^|\s)(?:\("+re.escape(m["quantityText"])+r"\)|"+re.escape(m["quantityText"])+r")\s+(?:x\s+)?$",prefix,re.I)
                        else:
                            assert m["quantityPosition"]=="after" and re.match(r"^\s*\("+re.escape(m["quantityText"])+r"\)(?=\s*(?:$|[;,.)]))",suffix,re.I)
                        equipment_reference_counts["literalQuantityMentions"]+=1
                    else:assert "quantityText" not in m and "quantityPosition" not in m
            if dataset=="archive-contacts":
                key=row["id"]
                assert key not in contact_seen
                contact_seen.add(key)
                original=contact_original[key]
                assert row["contactObservation"]==original,key
                assert row["label"]==original["contact"]["agency"] and row["sourceState"]==original["contact"]["state"],key
                county,basis=contact_counties.get(key,(None,None))
                assert row.get("sourceCounty")==county and row.get("sourceCountyBasis")==basis,key
                if county:
                    contact_county_seen.add(key)
                    contact_delivery["county:"+original["sourceKind"]]+=1
                    if not row.get("routes"):contact_delivery["held_county:"+original["sourceKind"]]+=1
                assert row["status"]==("linked" if row.get("routes") else "identity_unresolved"),key
                for binding in row.get("routes", []):
                    contact_route_bindings.add((key,binding["state"],binding["route"]))
                contact_delivery[original["sourceKind"]]+=1
                if not row.get("routes"):contact_delivery["held:"+original["sourceKind"]]+=1
            else:assert "contactObservation" not in row,dataset
            if dataset in eligibility_original:
                key=row["id"]
                original=eligibility_original[dataset][key]
                assert key not in eligibility_seen[dataset],key
                eligibility_seen[dataset].add(key)
                assert row["eligibilityObservation"]==original,(dataset,key)
                edition_state=original["state"] if dataset=="official-enrollment" else "MO"
                assert row["sourceState"]==edition_state,key
                assert row["reason"]==eligibility_dispositions[(dataset,key)]["status"],key
                disposition=eligibility_dispositions[(dataset,key)]
                expected_routes={(edition_state,r) for r in disposition["candidates"]}
                if disposition["status"].startswith("mapped_"):
                    assert {(r["state"],r["route"]) for r in row.get("routes",[])}==expected_routes,key
                    assert not row.get("candidates"),key
                else:
                    assert not row.get("routes"),key
                    assert {(r["state"],r["route"]) for r in row.get("candidates",[])}==expected_routes,key
                if dataset=="official-credential":
                    values=original["values"]
                    assert row["label"]==values["service_name"],key
                    label=values.get("service_county") or None
                    assert row.get("sourceCountyReported")==label,key
                    matches=county_names[("MO",county_label(label))] if label and values.get("service_state")=="MO" else set()
                    county=next(iter(matches)) if len(matches)==1 else None
                    assert row.get("sourceCounty")==county,key
                    if county:
                        assert county_state.get(county)=="MO",key
                        assert row.get("sourceCountyBasis")=="Missouri directory reported credential address county; unique Census county equivalent",key
                        eligibility_counts["credential_source_counties"]+=1
                        if not row.get("routes"):eligibility_counts["credential_held_source_counties"]+=1
                    if original["scope"]=="air":assert not row.get("routes"),key
                else:
                    assert row["label"]==original["values"]["ORG_NAME"],key
                    assert not row.get("sourceCounty") and not row.get("sourceCountyReported"),key
                    if edition_state not in states:assert row["status"]=="excluded" and not row.get("routes"),key
                eligibility_counts[dataset]+=1
                if not row.get("routes"):eligibility_counts[dataset+":without_provider_route"]+=1
            else:assert "eligibilityObservation" not in row,dataset
            if dataset=="organization-billing":
                npi=row["id"]
                assert npi not in billing_seen
                billing_seen.add(npi)
                ref=billing_refs[npi]
                assert row["billingReference"]==ref,npi
                entry=billing_ledger[npi]
                assert row.get("sourceState")==billing_source_states.get(npi),npi
                assert not row.get("sourceCounty"),npi
                assert {(t["state"],t["route"]) for t in row.get("routes",[])}=={(t["state"],t["route"]) for t in entry["routes"]},npi
                assert row["status"]==("linked" if entry["routes"] else "identity_unresolved"),npi
                review=decisions.get(npi)
                candidate=review.get("route") if review and not entry["routes"] and review["status"] not in {"linked","existing-relationship"} else None
                assert row.get("candidates",[])==([candidate] if candidate else []),npi
                assert row["observations"]==ref.get("medicare",{}).get("rowCount",0)+len(ref.get("medicaid",{}).get("years",[])),npi
            else:assert "billingReference" not in row,dataset
            if dataset in physician_expected:
                obs=physician_original[row["id"]]
                assert row["physicianObservation"]==obs,row["id"]
                source_state=obs["values"].get("Rndrng_Prvdr_State_Abrvtn")
                assert row.get("sourceState")== (source_state if source_state in states else None),row["id"]
                assert not row.get("sourceCounty"),row["id"]
                physician_values_verified[obs["kind"]]+=1
                physician_native_fields+=len(obs["values"])
                if source_state in states:physician_source_geography[source_state]+=1
            else:assert "physicianObservation" not in row,dataset
            if dataset=="provider-facts" and row["id"] in clinical_facts_expected:
                assert row["clinicalFact"]==clinical_facts_expected[row["id"]],row["id"]
                clinical_facts_seen.add(row["id"])
            else:assert "clinicalFact" not in row,dataset
            if dataset=="historical-stations":
                key=row["id"]
                original=station_original[key]
                assert key not in station_seen,key
                station_seen.add(key)
                assert row["sourceState"]==original["STATE"]
                assert row["stationObservation"]=={
                    "name":original["NAME"],"street":original["ADDRESS"],"city":original["CITY"],"state":original["STATE"],"zip":original["ZIP"],
                    **{key:original[field] for key,field in (("emsFlag","EMS"),("serviceLevel","LEVEL_"),("emsLicense","EMSLICENSE"),("specialty","SPECIALTY")) if (original.get(field) or "").strip()},
                    "reportedFdid":original["FDID"],"contactDateAsReported":original.get("CONTDATE"),
                    "measurements":{field:original.get(field) for field in ("NUMTRKS","NUMABUL","TOTAL_VEHI","FRST_MBRS","EMS_MBRS","TOTALPERS")},
                    "sourceUrl":station_manifest["sourceUrl"]+"/"+str(original["OBJECTID"]),
                    "archiveCollectionDate":station_manifest["collectionDate"],
                },key
                city="".join(c for c in unicodedata.normalize("NFKD",original["CITY"] or "").lower() if c in "abcdefghijklmnopqrstuvwxyz0123456789")
                zipcode=(original["ZIP"] or "")[:5]
                zip_county=zip_counties.get(zipcode)
                locality=locality_index.get(original["STATE"]+":"+city+":"+zipcode) if re.fullmatch(r"\d{5}",zipcode) and city else None
                county=zip_county if zip_county is not None else locality
                basis="Census 2020 ZIP area" if zip_county is not None else "USGS and Census locality match"
                if not county or county_state.get(county)!=original["STATE"] or original["STATE"] not in states:county,basis=None,None
                raw_county=original.get("FIPS")
                assert row.get("sourceCountyReported")== (raw_county if isinstance(raw_county,str) and raw_county.strip() else None),key
                if county is None:
                    county,basis=extra_station_county(key,original)
                    if county:
                        station_delivery["additional_native_county"]+=1
                        if row["status"] in ("identity_unresolved","identity_conflict","ambiguous"):station_delivery["additional_held_native_county"]+=1
                assert row.get("sourceCounty")==county and row.get("sourceCountyBasis")==basis,key
                assert row.get("stationIdentity")==station_identity_expected.get(key),key
                assert row.get("stationReviewGap")==station_gaps.get(key),key
                candidates=row.get("candidates",[])
                direct="registry/usfa:"+original["STATE"]+":"+original["FDID"].strip()
                same_department=(row["status"]=="identity_conflict" and len(candidates)==1 and
                    candidates[0]["state"]==original["STATE"] and candidates[0]["route"]==direct)
                assert same_department==(key in station_gaps),key
                if same_department:station_delivery["review:"+station_gaps[key]]+=1
                station_delivery[row["status"]]+=1
                if row.get("stationIdentity",{}).get("scope")=="historical-site-identity-only":station_delivery["identity_only"]+=1
                if county:
                    station_delivery["source_county_total"]+=1
                    if row["status"] in ("identity_unresolved","identity_conflict","ambiguous"):station_delivery["held_with_source_county"]+=1
            else:assert "stationObservation" not in row,dataset
            if dataset=="funding-afg":
                native_id=row["id"].split("/",2)[2]
                original=afg_original[native_id]
                assert native_id not in afg_seen,native_id
                afg_seen.add(native_id)
                assert row["label"]==original["vendorName"] and row["sourceState"]==original["vendorState"],native_id
                expected_afg={
                    "awardNumber":original["awardNumber"],"fiscalYear":original["fiscalYear"],"awardAmount":original["awardAmount"],
                    "programName":original["programName"],"observedOn":afg_edition["checked"],
                    "sourceUrl":"https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/"+quote(native_id,safe="~()*!.'"),
                }
                if native_id in federal_afg_expected:
                    expected_afg["federalGrantDetail"]=federal_afg_expected[native_id]
                    federal_afg_seen.add(native_id)
                if native_id in federal_archive_expected:
                    expected_afg["federalGrantArchive"]=federal_archive_expected[native_id]
                    federal_archive_seen.add(native_id)
                assert row["fundingObservation"]==expected_afg,native_id
                if native_id in afg_recipient_counties:
                    assert row.get("sourceCounty")==afg_recipient_counties[native_id] and row.get("sourceCountyBasis")=="USAspending recipient-address county FIPS",native_id
                    afg_county_seen.add(native_id)
                    afg_delivery_counts["recipient_county_delivered"]+=1
                    if not row.get("routes"):afg_delivery_counts["recipient_county_without_provider"]+=1
                afg_delivery_counts[row["status"]]+=1
            else:assert "fundingObservation" not in row,dataset
            if dataset=="funding-pa":
                native_id=row["id"].split("/",2)[2]
                original=pa_original[native_id]
                assert native_id not in pa_seen,native_id
                pa_seen.add(native_id)
                fields=("id","applicantId","applicantName","stateAbbreviation","county","projectTitle","damageCategoryCode","disasterNumber","pwNumber","versionNumber","dateObligated","federalShareObligated","fundingStatus","eligibilityStatus","paCloseoutStatus")
                expected_pa={k:original[k] for k in fields if k in original}
                expected_pa.update(retrievedAt=pa_edition["retrievedAt"],datasetFieldsLastRefresh=pa_edition["datasetFieldsLastRefresh"],sourceUrl="https://www.fema.gov/openfema-data-page/public-assistance-grant-award-activities-v2")
                assert row["paObservation"]==expected_pa,native_id
                assert row["sourceState"]==original["stateAbbreviation"] and row["label"]==original["applicantName"],native_id
                if original["stateAbbreviation"] in states:
                    assert row.get("sourceCountyReported")== (original.get("county") or None),native_id
                else:assert row["status"]=="excluded" and not row.get("routes"),native_id
                if row["status"]=="linked":assert original["damageCategoryCode"]=="E - Buildings and Equipment" and original["eligibilityStatus"]=="E" and original["fundingStatus"]=="O",native_id
                pa_delivery_counts[row["status"]]+=1
            else:assert "paObservation" not in row,dataset
            if dataset=="funding-other":
                native=original_other[row["id"]]
                assert row["id"] not in other_seen
                other_seen.add(row["id"])
                assert row["otherFundingObservation"]==native,row["id"]
                assert row["sourceState"]==native["state"] and row["label"]==native["record"]["recipient"],row["id"]
                funding_original_counts[native["kind"]]+=1
            else:assert "otherFundingObservation" not in row,dataset
            if dataset=="funding-state-ems":
                native=original_state_ems[row["id"]]
                assert row["id"] not in state_ems_seen
                state_ems_seen.add(row["id"])
                assert row["stateEmsObservation"]==native,row["id"]
                assert row["sourceState"]==native["state"] and row["label"]==native["recipient"],row["id"]
                funding_original_counts["state-ems"]+=1
            else:assert "stateEmsObservation" not in row,dataset
            if (dataset,row["id"]) in funding_geography:
                reported,county,basis=funding_geography[(dataset,row["id"])]
                assert row.get("sourceCountyReported")==reported,(dataset,row["id"])
                assert row.get("sourceCounty")==county,(dataset,row["id"],county)
                if county:
                    assert row.get("sourceCountyBasis")==basis,(dataset,row["id"])
                    funding_scope_counts[dataset]+=1
                    if row["status"] in ("identity_unresolved","ambiguous","review_required","identity_conflict"):funding_scope_counts[dataset+":held"]+=1
            if dataset=="nppes-practices":
                native=raw_practices[row["id"]]
                fields=("sourceKey","parentNpi","parentName","parentState","parentSourceDate","parentMappingStatus","sourceRow","address","addressLine1AsReported","addressLine2AsReported","countryCodeAsReported","postalCodeAsReported","crossState","sharedAddressAcrossNpis","stationIdentityEstablished","publicationEligible","endUserValidationRequired")
                original={k:native[k] for k in fields if k in native}
                original["sourceUrl"]="https://download.cms.gov/nppes/NPPES_Data_Dissemination_November_2026_V2.zip"
                assert original==row["practiceObservation"],row["id"]
                assert original["stationIdentityEstablished"] is False and original["publicationEligible"] is False and original["endUserValidationRequired"] is True
                assert row["id"] not in practice_original_seen
                practice_original_seen.add(row["id"])
                link=practice_links[row["id"]]
                assert row.get("sourceCounty")==link.get("sourceCounty") and row.get("sourceCountyBasis")==link.get("sourceCountyBasis"),row["id"]
                expected_candidates={(r["state"],r["source"]+"/"+r["id"]) for r in link.get("candidateRefs",[])}
                assert expected_candidates=={(r["state"],r["route"]) for r in row.get("candidates",[])},row["id"]
                if not link.get("ref"):assert not row.get("routes"),row["id"]
            else:assert "practiceObservation" not in row,dataset
            if dataset in wa_expected:
                original=wa_expected[dataset][row["id"]]
                role="rate-setting" if dataset=="wa-rates" else "contractor"
                assert row["waRateObservation"]=={"role":role,"row":dict(original,sourceRow=int(row["id"])),"observedOn":wa_native["observedOn"],"sourceUrl":wa_native["sourceUrl"]},(dataset,row["id"])
                counties=sorted({wa_county_index[label.strip().lower()] for label in original["service_counties"].split(",") if label.strip()})
                assert row["sourceState"]=="WA" and row["sourceCounties"]==counties and not row.get("sourceCounty"),(dataset,row["id"])
                audit=wa_audits[dataset][row["id"]]
                assert row["reason"]==audit["disposition"]
                if row["status"]=="linked":
                    assert row["routes"]==[{"state":"WA","route":r} for r in audit["candidates"]] and not row.get("candidates")
                else:
                    assert not row.get("routes") and row.get("candidates",[])==[{"state":"WA","route":r} for r in audit["candidates"]]
                wa_delivered[dataset]+=1
                wa_county_associations[dataset]+=len(counties)
            else:
                assert "waRateObservation" not in row and "sourceCounties" not in row,dataset
            targets={(r["state"],r["route"]) for r in row.get("routes",[])}
            candidates={(r["state"],r["route"]) for r in row.get("candidates",[])}
            assert targets|candidates<=profiles.keys()
            assert bool(targets)==(row["status"] in ("linked","geography_unresolved"))
            add(totals,row)
            state_set={s for s,r in targets}
            if row.get("sourceState") in states:state_set.add(row["sourceState"])
            county_set=set().union(*(profiles[r] for r in targets))
            if row.get("sourceCounty") in county_state:
                county_set.add(row["sourceCounty"])
                state_set.add(county_state[row["sourceCounty"]])
            for county in row.get('sourceCounties',[]):
                assert county_state[county]==row['sourceState']
                county_set.add(county)
                state_set.add(county_state[county])
            # Reconstruct independent scopes from native source geography and verified canonical routes, not the emitted scope arrays.
            route_states={s for s,r in targets}
            route_counties=set().union(*(profiles[r] for r in targets))
            source_counties={row['sourceCounty']} if row.get('sourceCounty') in county_state else set()
            source_counties.update(row.get('sourceCounties',[]))
            source_states={row['sourceState']} if row.get('sourceState') in states else set()
            source_states.update(county_state[c] for c in source_counties)
            assert row['sourceScopeStates']==sorted(source_states),(dataset,row['id'])
            assert row['verifiedRouteCounties']==sorted(route_counties),(dataset,row['id'])
            bump_scope(scope_national,bool(source_states or source_counties),bool(targets))
            for st in state_set:bump_scope(scope_state[st],st in source_states,st in route_states)
            for c in county_set:bump_scope(scope_county[c],c in source_counties,c in route_counties)
            assert sorted(county_set)==row["counties"]
            for st in state_set:
                add(state_totals[st],row)
                expected_state_rows[st].append(row)
            for c in county_set:add(county_totals[c],row)
            for target in targets:provider_counts[target][dataset]+=1
        assert dict(totals)==index["national"][dataset],dataset
        assert scope_national==index['geographyScope']['national'][dataset],dataset
        assert sum(scope_national.values())==totals['records'],dataset
        for st,shard in state_shards.items():
            path=d/("reconciliation-scope-"+st+"-"+dataset+".json.gz")
            with gzip.open(path,"rt",encoding="utf-8") as f:
                scoped=json.load(f)
            assert scoped=={"schemaVersion":1,"dataset":dataset,"state":st,"records":expected_state_rows[st]},("Original state scoped ledger differs",dataset,st)
            assert not path.with_suffix("").exists(),("Unexpected uncompressed scoped asset",path.name)
            scoped_delivery["verifiedStateDatasetAssets"]+=1
            scoped_delivery["stateSourceAssociations"]+=len(scoped["records"])
            scoped_delivery["compressedBytes"]+=path.stat().st_size
            assert shard["counts"].get(dataset,{})==states[st].get(dataset,{})
            assert dict(state_totals[st])==shard["counts"].get(dataset,dict(new_counts())),(st,dataset)
            assert scope_state[st]==shard['geographyScope']['state'].get(dataset,scope_counts())==index['geographyScope']['states'][st].get(dataset,scope_counts()),(st,dataset)
            assert sum(scope_state[st].values())==state_totals[st]['records'],(st,dataset)
            for county,counts in shard["counties"].items():
                assert dict(county_totals[county])==counts.get(dataset,dict(new_counts())),(county,dataset)
                assert scope_county[county]==shard['geographyScope']['counties'][county].get(dataset,scope_counts()),(county,dataset)
                assert sum(scope_county[county].values())==county_totals[county]['records'],(county,dataset)
    for (st,route) in profiles:
        assert dict(provider_counts[(st,route)])==state_shards[st]["providers"][route],(st,route)
    assert sum(physician_values_verified.values())==len(physician_original)
    print('Retained physician original values: '+json.dumps({'rows':dict(physician_values_verified),'nativeFields':physician_native_fields,'sourceStateRows':dict(physician_source_geography)}))
    assert contact_seen==set(contact_original)
    assert contact_county_seen==set(contact_counties),"Missing original contact locality delivery"
    contact_delivery["sourceCountyRecords"]=len(contact_county_seen)
    contact_delivery["distinctSourceCounties"]=len({value[0] for value in contact_counties.values()})
    contact_delivery["distinctSourceStates"]=len({contact_original[key]["contact"]["state"] for key in contact_county_seen})
    contact_projection=verify_contact_projection_delivery(d,states,contact_original,contact_route_bindings)
    print('Retained native contact provider projection delivery: '+json.dumps(contact_projection))
    print('Retained public organization contact original values: '+json.dumps(dict(contact_delivery)))
    for dataset,original in eligibility_original.items():assert eligibility_seen[dataset]==set(original),dataset
    print('Retained official eligibility original values: '+json.dumps(dict(eligibility_counts)))
    assert clinical_facts_seen==set(clinical_facts_expected)
    print('Retained canonical clinical fact categories: '+str(len(clinical_facts_seen)))
    from validate_operational_delivery import validate_operational_delivery
    operational_delivery=validate_operational_delivery(d,states,county_state)
    print('Retained operational source and station delivery: '+json.dumps(operational_delivery))
    workflow_research=verify_workflow_research(d,states,physician_original,physician_expected,clinical_projection)
    print('National clinician and operational workflow research: '+json.dumps(workflow_research))
    assert billing_seen==set(billing_refs)
    print('Retained organization billing original value delivery: '+json.dumps(dict(billing_original_counts)))
    assert other_seen==set(original_other)
    assert state_ems_seen==set(original_state_ems)
    print('Retained state EMS, Texas and federal original value delivery: '+json.dumps(dict(funding_original_counts)))
    assert practice_original_seen==set(raw_practices)
    assert station_seen==set(station_original)
    assert station_delivery["identity_only"]==station_identity_only["records"]
    print("Retained historical station identity-only delivery: "+json.dumps(dict(station_identity_only)))
    assert sum(station_delivery[k] for k in STATUS)==len(station_original)
    print("Retained historical station original value delivery: "+json.dumps(dict(station_delivery)))
    assert pa_seen==set(pa_original)
    print('Retained FEMA PA original value delivery: '+json.dumps(dict(pa_delivery_counts)))
    assert dict(wa_delivered)=={dataset:len(rows) for dataset,rows in wa_expected.items()}
    print('Retained Washington rate source values and service county associations: '+json.dumps({'rows':dict(wa_delivered),'countyAssociations':dict(wa_county_associations)}))
    assert afg_seen==set(afg_original)
    assert federal_afg_seen==set(federal_afg_expected),"Missing exact federal grant supplements"
    assert federal_archive_seen==set(federal_archive_expected),"Missing original FEMA archive supplements"
    assert afg_county_seen==set(afg_recipient_counties),"Missing original FEMA recipient county delivery"
    print("Exact AFG recipient county delivery: "+json.dumps({"awards":len(afg_county_seen),"counties":len(set(afg_recipient_counties.values())),"states":len({afg_original[rid]["vendorState"] for rid in afg_county_seen}),"withoutProvider":afg_delivery_counts["recipient_county_without_provider"],"exactReviewedAwards":len(reviewed_fema_seen)}))
    print("Independently verified FEMA archive source relationships:",len(federal_archive_seen))
    print("Independently verified original federal grant supplement values:",len(federal_afg_seen))
    print("Retained AFG original value delivery: "+json.dumps(dict(afg_delivery_counts)))
    print("Retained practice source geography delivery: "+json.dumps(dict(practice_scope_counts)))
    print("Retained funding county delivery: "+json.dumps(dict(funding_scope_counts)))
    equipment_reference_counts["uniqueLinkedProviderRoutes"]=len(equipment_reference_providers)
    equipment_reference_counts["stateAwardNativeProviderAndConsumerReceipts"]=verified_equipment_award_projections
    assert contract_narrative_awards==set(contract_narratives_expected)
    assert contract_narrative_counts["deliveredFields"]==contract_narrative_counts["fieldsWithReferences"]
    print("Native contract equipment narrative delivery: "+json.dumps(dict(contract_narrative_counts),sort_keys=True))
    print("Retained equipment text references (not inventory): "+json.dumps(dict(equipment_reference_counts)))
    print("Retained relationship recovery: "+json.dumps({"historicalStationIdentityBases":dict(station_bases),"femaApplicantAnchorRows":pa_recovered}))
    assert scoped_delivery["verifiedStateDatasetAssets"]==len(states)*len(expected)
    print("Exact state-scoped source ledger delivery: "+json.dumps(dict(scoped_delivery)))
    return {"stateScopedSourceDelivery":dict(scoped_delivery),"schemaVersion":1,"profiles":len(profiles),"counties":len(county_state),"datasets":len(expected),"equipmentPopulationVerification":equipment_population_verification,"retainedEquipmentTextRecovery":dict(equipment_reference_counts),"nativeContractEquipmentNarrativeDelivery":dict(contract_narrative_counts),"retainedEquipmentReferenceGeography":dict(equipment_reference_geography),"geographyResearchCandidates":geography_review,"independentGeographyScope":index["geographyScope"]["national"],"practiceOriginalValuesVerified":len(practice_original_seen),"waOriginalValuesVerified":dict(wa_delivered),"waSourceCountyAssociations":dict(wa_county_associations),"paOriginalValuesVerified":len(pa_seen),"paDeliveryByDisposition":dict(pa_delivery_counts),"retainedFundingOriginalValuesVerified":dict(funding_original_counts),"physicianOriginalValuesVerified":dict(physician_values_verified),"workflowResearchVerification":workflow_research,"retainedUnconfirmedPhysicianCandidateRows":physician_candidate_scope_receipt["candidateRows"],"physicianNativeFieldOccurrences":physician_native_fields,"physicianSourceStateRows":dict(physician_source_geography),"clinicalFactCategoriesVerified":len(clinical_facts_seen),"retainedOrganizationBillingValuesVerified":dict(billing_original_counts),"retainedOperationalValuesVerified":operational_delivery,"retainedOfficialEligibilityValuesVerified":dict(eligibility_counts),"retainedPublicOrganizationContactsVerified":dict(contact_delivery),"retainedContactProjectionDelivery":contact_projection,"historicalStationIdentityBases":dict(station_bases),"historicalStationIdentityOnly":dict(station_identity_only),"national":index["national"],"scope":index["scope"]}
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path)
    args=parser.parse_args()
    result=validate(Path("artifacts/ems-territory-intelligence/dist/public/data/providers"))
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,indent=2)+"\n")
        # Retain the exact build receipt only after the independent value comparisons pass.
        receipt=Path("artifacts/ems-territory-intelligence/dist/public/data/providers/reviewed-geography-delivery-national.json")
        (args.output.parent/"reviewed-geography-delivery-national.json").write_bytes(receipt.read_bytes())
    print(json.dumps(result,indent=2))
