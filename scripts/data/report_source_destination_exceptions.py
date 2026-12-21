"""Create the next actionable exception worklist from existing verified build artifacts.

No database, network fetch, new source acquisition or automatic identity assignment.
Use source-native ids and canonical routes; do not publish private data or payload values.
"""
from collections import Counter, defaultdict
from pathlib import Path
import json

HELD = {
    "identity_unresolved": "Find exact retained native identifier or corroborated operating identity",
    "identity_conflict": "Resolve contradictory source identity; do not override without corroboration",
    "ambiguous": "Resolve competing canonical candidates with source-native evidence",
    "geography_unresolved": "Retain verified provider relationship; resolve source geography independently",
    "review_required": "Review source eligibility, transformation and destination before attaching",
}
ROOT=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
OUT=Path("generated-artifacts/provider-intelligence")

def read(path):
    return json.loads(path.read_text())

def write(path,value):
    path.write_text(json.dumps(value,indent=2,sort_keys=True)+"\n")

REGISTRY=Path("artifacts/ems-territory-intelligence/public/registry")

class RetainedGeographyEvidence:
    """Review exact source-native evidence without promoting a county assignment.

    Source jurisdiction, mailing location, address point and operating area are
    separate. The result supplements the existing held-record disposition.
    """
    def __init__(self,root,states,county_state):
        self.root=root
        self.states=set(states)
        self.county_state=county_state
        self.cache={}

    def load(self,relative):
        if relative not in self.cache:
            try:
                self.cache[relative]=read(self.root/relative)
            except FileNotFoundError:
                self.cache[relative]=None
        return self.cache[relative]

    @staticmethod
    def unique(rows,key,value):
        if rows is None:
            return None
        matches=[r for r in rows if r.get(key)==value]
        assert len(matches)<=1,('Duplicate retained geography key',key,value)
        return matches[0] if matches else None

    def assess(self,dataset,row):
        routes=row.get('routes',[])
        if row.get('status')!='geography_unresolved' or not routes:
            return None
        if dataset not in ('provider-geography','nppes-practices'):
            return None
        def result(code,action,paths,**extra):
            return dict(classification=code,action=action,sourceFiles=paths,
                        countyAssignmentChanged=False,**extra)
        if len(routes)!=1:
            return result('multiple_provider_routes','Review all verified provider relationships independently',[])
        route=routes[0]; state=route['state']; key=route['route']
        assert state in self.states and '/' in key
        kind,identifier=key.split('/',1)
        if dataset=='nppes-practices':
            source_id=row['id']; parts=source_id.split(':')
            assert len(parts)==4 and parts[0]=='NPI' and parts[1].isdigit() and len(parts[1])==10 and parts[2]=='secondary'
            prefix=parts[1][:2]; paths=['nppes-secondary/'+prefix+'.json','nppes-secondary-geocode/'+prefix+'.json']
            source=self.unique(self.load(paths[0]),'sourceKey',source_id)
            geocode=self.unique(self.load(paths[1]),'sourceKey',source_id)
            if source is None or geocode is None:
                return result('practice_source_unavailable','Recover the exact retained practice and geocode rows',paths)
            assert source['parentNpi']==geocode['parentNpi']==parts[1]
            assert source['address']==geocode['address'] and source['address']['state']==row.get('sourceState')
            county=geocode.get('censusCountyAsReported')
            if county and self.county_state.get(county)==source['address']['state']:
                return result('practice_county_candidate','Verify geocode and county transformation; do not use provider headquarters',paths,sourceAddressState=source['address']['state'],candidateCounty=county,geocodeStatus=geocode['geocodeStatus'])
            return result('practice_no_supported_county','Seek an independently supported exact practice address county; preserve the operating or billing relationship',paths,sourceAddressState=source['address']['state'],geocodeStatus=geocode['geocodeStatus'],reportedCounty=county)
        if kind=='registry' and identifier.startswith(('nppes:','usfa:')):
            native='NPI:'+identifier[6:] if identifier.startswith('nppes:') else 'FDID:'+identifier[5:]
            path='locations/'+state+'.json'
            entry=self.unique(self.load(path),'key',native)
            if entry is None:
                return result('registry_location_missing','Recover the source-native location or establish why it is not in the retained location edition',[path,'national/'+state+'.json'],nativeKey=native)
            assert entry['state']==state
            source_county=entry.get('sourceCounty') or None; located=entry.get('countyFips') or None
            status=entry['status']; details=dict(nativeKey=native,locationStatus=status,registryCounty=source_county,locatedCounty=located)
            if status=='mapped' and source_county and located and source_county!=located:
                return result('conflicting_county_evidence','Corroborate the exact physical address independently; keep registry and street-match counties distinct',[path],**details)
            if status=='mapped' and located and self.county_state.get(located)==state:
                return result('registry_county_candidate','Trace the county into canonical geography and verify its evidence before promotion',[path],**details)
            if status=='historical':
                return result('historical_location','Confirm current operating status and effective-period geography; do not promote historical information',[path],**details)
            if status=='not-eligible':
                return result('location_not_eligible','Review source address eligibility before any geographic assignment',[path],**details)
            return result('registry_no_supported_county','Seek exact authoritative address or county evidence; do not infer from ZIP or nearby provider',[path],**details)
        if kind=='regional-ems' and state=='TX' and identifier.startswith('TX-DSHS:license:'):
            path='state-ems-review/TX-review.json'; catalog=self.load(path)
            entry=self.unique(catalog['records'] if catalog else None,'sourceKey',identifier)
            if entry is None:
                return result('roster_source_unavailable','Recover the exact Texas license record',[path])
            address_state=entry.get('state'); details=dict(nativeKey=identifier,licensingState=state,mailingState=address_state,mailingCounty=entry.get('mailingCounty'))
            if address_state in self.states and address_state!=state:
                return result('out_of_jurisdiction_mailing','Preserve Texas license and out-of-state mailing context separately; seek Texas operating sites rather than assigning a Texas county',[path],**details)
            return result('texas_mailing_county_unresolved','Find independently supported mailing geography and operating locations; do not infer one from the other',[path],**details)
        if kind=='state-ems' and state in ('OH','MA'):
            path='state-ems/'+state+'.json'; catalog=self.load(path)
            entry=self.unique(catalog['records'] if catalog else None,'identifier',identifier)
            if entry is None:
                return result('roster_source_unavailable','Recover the exact state roster record',[path])
            code='city_only_roster' if state=='OH' else 'retained_street_address_without_county'
            return result(code,'Corroborate the source-native roster location using authoritative physical address evidence; do not infer county from roster code or city alone',[path],nativeKey=identifier)
        if kind=='neris':
            paths=['neris-stations/'+state+'.json','neris-station-map/'+state+'.json']
            entry=self.unique(self.load(paths[0]),'id',identifier); station_map=self.load(paths[1])
            if entry is None or station_map is None:
                return result('neris_source_unavailable','Recover the exact department and station-map source',[*paths],nativeKey=identifier)
            stations=[s for s in station_map if s.get('parentId')==identifier and not s.get('parentNameConflict')]
            if stations and all(s.get('countyBasis')=='outside-reported-state-boundaries' for s in stations):
                return result('outside_reported_jurisdiction','Preserve source jurisdiction and out-of-boundary station evidence; do not assign a domestic county',[*paths],nativeKey=identifier,stationRecords=len(stations))
            address=entry.get('address') or []; street=address[0] if address else None
            if not street or street.strip().isdigit():
                return result('incomplete_primary_address','Recover a verified physical street address; source ZIP or generalized point does not establish the location',[*paths],nativeKey=identifier)
            return result('neris_county_unresolved','Review source department and station evidence separately',[*paths],nativeKey=identifier)
        return result('unsupported_geography_source','Trace this source-native geography pathway without guessing',[])

def report(root,out,contract,registry=REGISTRY):
    out.mkdir(parents=True,exist_ok=True)
    field=read(root/"field-lineage-national.json")
    supplemental=read(out/"integration-verification.json")
    reconciliation=read(root/"reconciliation-national.json")
    inventory=read(out/"full-stack-inventory.json")
    states=sorted(reconciliation["states"])
    assert set(states)==set(field["states"]) and len(states)==51
    assert field["national"]["profiles"]==supplemental["profiles"]==reconciliation["profiles"]
    declared={}
    for g in contract["fullStackLineage"]["groups"]:
        for f in g["fields"]:
            key=g["id"]+":"+f
            assert key not in declared,key
            declared[key]={"group":g["id"],"field":f,"source":g["storage"],"consumer":g["consumer"],"route":g["route"]}
    mapped=Counter(field["national"]["mapped"])
    mapped.update(supplemental["mappedPaths"])
    assert set(mapped)<=set(declared)
    assert sum(supplemental["mappedPaths"].values())==supplemental["mapped"]
    unknown=Counter(field["national"]["unmapped"])
    unknown.update(supplemental["reviewPaths"])
    observed_groups=Counter(declared[k]["group"] for k,n in mapped.items() if n)
    fields=[dict(v,key=k,occurrences=mapped[k],status="observed_mapped" if mapped[k] else "declared_not_observed",
                 projectionClassification="observed" if mapped[k] else "field_not_observed_in_populated_group" if observed_groups[v["group"]] else "group_not_observed",
                 rawSourceAvailability="not_determined_by_projection" if not mapped[k] else "projected_value_observed",
                 presentationVerification="not_established_by_field_counts") for k,v in sorted(declared.items())]
    from federal_field_investigation import audit_federal_field_paths, classify_unobserved
    federal_audit=audit_federal_field_paths(root,states,field,declared)
    geographic_receipt=out/"federal-geographic-field-receipt.json"
    geographic=None
    if geographic_receipt.exists():
        from verify_federal_geographic_receipt import verify_federal_geographic_receipt
        geographic=verify_federal_geographic_receipt(root,read(geographic_receipt),declared,inventory['provenance']['gitHead'])
        for key,trace in federal_audit['paths'].items():
            path=declared[key]['field']
            trace['geographicOriginalValueOccurrences']=geographic['populatedPaths'].get(path,0)+geographic['heldPopulatedPaths'].get(path,0)
            assert geographic['populatedPaths'].get(path,0)==trace['independentEditionOccurrences'],key
            assert geographic['heldPopulatedPaths'].get(path,0)==trace['heldArchiveOccurrences'],key
        geographic['unobservedProviderPathsWithVerifiedGeographicValues']=sum(not mapped[key] and trace['geographicOriginalValueOccurrences']>0 for key,trace in federal_audit['paths'].items())
        federal_audit['geographicDelivery']=geographic
    write(out/"federal-field-path-verification.json",federal_audit)
    investigations=[dict(v,**classify_unobserved(v,federal_audit["paths"].get(v["key"]))) for v in fields if not v["occurrences"]]
    from retained_delivery_review import investigate_inputs, HeldDelivery
    investigate_inputs(root, out, inventory["provenance"]["gitHead"], investigations)
    write(out/"unobserved-field-investigation.json",{
        "scope":"Every unobserved field; independent federal edition and attached value counts where supported. No inference of raw-source absence or verified rendering.",
        "counts":dict(Counter(v["projectionClassification"] for v in investigations)),
        "investigationCounts":dict(Counter(v["investigationStatus"] for v in investigations)),
        "paths":investigations
    })
    write(out/"source-destination-field-report.json",{
        "scope":"Built public projection including supplemental sources. Occurrences may repeat original observations; not raw-source or browser completeness.",
        "definedPaths":len(declared),"observedPaths":sum(bool(mapped[k]) for k in declared),
        "declaredNotObserved":sum(not mapped[k] for k in declared),
        "mappedOccurrences":sum(mapped.values()),"reviewOccurrences":sum(unknown.values()),
        "fields":fields,"unknownPaths":dict(unknown)})
    observed_unknown=Counter()
    provider_count=0
    with (out/"source-destination-provider-field-exceptions.jsonl").open("w") as target:
        for state in states:
            brief=read(root/("field-lineage-"+state+".json"))["providers"]
            extra=read(root/("integration-verification-"+state+".json"))["providers"]
            assert set(brief)==set(extra)
            provider_count+=len(brief)
            for route in sorted(brief):
                counts=Counter(brief[route]["unmapped"])
                counts.update(extra[route]["reviewPaths"])
                observed_unknown.update(counts)
                for path,n in sorted(counts.items()):
                    target.write(json.dumps({"state":state,"route":route,"fieldPath":path,"occurrences":n,"action":"Map and validate actual source field, or explicitly classify its intentional nonpublication"})+"\n")
    assert observed_unknown==unknown and provider_count==reconciliation["profiles"]
    counts=defaultdict(Counter)
    scopes=defaultdict(Counter)
    state_set=set(states)
    county_state={}
    for state in states:
        for county in read(root/("reconciliation-"+state+".json"))["counties"]:
            assert county not in county_state
            county_state[county]=state
    held_delivery=HeldDelivery(root,states,county_state)
    geography=RetainedGeographyEvidence(registry,state_set,county_state)
    geography_counts=Counter()
    geography_reviewed=0
    identity_review_groups=defaultdict(lambda:{'records':0,'statuses':Counter(),'candidateRoutes':set(),'sampleSourceIds':[]})
    identity_review_counts=Counter()
    with (out/"source-destination-record-exceptions.jsonl").open("w") as target:
        for dataset,meta in sorted(reconciliation["datasets"].items()):
            ledger=read(root/("reconciliation-source-"+dataset+".json"))
            assert ledger["dataset"]==dataset
            held_delivery.verify(dataset,ledger["records"],HELD)
            assert len({r["id"] for r in ledger["records"]})==len(ledger["records"])
            for row in ledger["records"]:
                status=row["status"]
                if status not in HELD:
                    continue
                counts[dataset][status]+=1
                source_state=row.get("sourceState")
                source_county=row.get("sourceCounty")
                verified_routes=row.get("routes",[])
                # Scope associations are evidence of routing, not proof of
                # actual browser rendering or provider ownership.
                has_state=source_state in state_set or source_county in county_state
                source_counties=sorted({c for c in row.get("sourceCounties",[]) if c in county_state}|({source_county} if source_county in county_state else set()))
                has_county=bool(source_counties)
                has_state=has_state or has_county
                has_provider=bool(verified_routes)
                scope_key=("provider" if has_provider else "no_provider")+("_county" if has_county else "_state" if has_state else "_no_source_geography")
                scopes[dataset][scope_key]+=1
                geographic_review=geography.assess(dataset,row)
                if geographic_review is not None:
                    geography_counts[geographic_review["classification"]]+=1
                    geography_reviewed+=1
                # Public retained identity fields, not personal contact
                # payloads, inferred relationships or automatic promotions.
                review=None
                if dataset=="funding-afg":
                    o=row["fundingObservation"]
                    review={"type":"native-award-review","recipient":row["label"],"awardNumber":o["awardNumber"],"fiscalYear":o["fiscalYear"],"sourceUrl":o["sourceUrl"],"requiredEvidence":"Exact native award / recipient identifier corroborated to canonical operating identity; awardee is not necessarily purchaser"}
                    group_key=(dataset,source_state or "",row["label"])
                elif dataset=="historical-stations":
                    o=row["stationObservation"]
                    review={"type":"native-historical-station-review","reportedFdid":o["reportedFdid"],"siteName":o["name"],"sourceStreet":o["street"],"sourceCity":o["city"],"sourceZip":o["zip"],"sourceUrl":o["sourceUrl"],"requiredEvidence":"Corroborate retained historical operator, exact named physical site and native identifiers; never assign current station ownership from location alone"}
                    group_key=(dataset,source_state or "",(o["reportedFdid"] or "").strip() or row["id"])
                if review is not None:
                    g=identity_review_groups[group_key]
                    g["records"]+=1;g["statuses"][status]+=1
                    g["candidateRoutes"].update((x["state"],x["route"]) for x in row.get("candidates",[]))
                    if len(g["sampleSourceIds"])<5:g["sampleSourceIds"].append(row["id"])
                    identity_review_counts[dataset]+=1
                target.write(json.dumps({
                    **({"retainedIdentityReview":review} if review is not None else {}),
                    "dataset":dataset,"sourceId":row["id"],"source":meta["source"],
                    "grain":meta["grain"],"status":status,"reason":row["reason"],
                    "sourceState":row.get("sourceState"),"sourceCounty":row.get("sourceCounty"),"sourceCounties":source_counties,"sourceCountyReported":row.get("sourceCountyReported"),"sourceCountyBasis":row.get("sourceCountyBasis"),
                    "verifiedRoutes":row.get("routes",[]),"candidateRoutes":row.get("candidates",[]),
                    "destination":meta.get("destination"),"action":geographic_review["action"] if geographic_review else HELD[status],
                    **({"retainedGeographyEvidence":geographic_review} if geographic_review else {}),
                    "independentDelivery":{"sourceStateSupported":has_state,"sourceCountySupported":has_county,
                        "verifiedProviderSupported":has_provider,"scopeClassification":scope_key,
                        "associatedCounties":row.get("counties",[]),
                        "providerRouteStates":sorted({route["state"] for route in verified_routes}),
                        "deliveryStage":"reconciliation_projection_only","renderedVerified":False},
                },sort_keys=True)+"\n")
            for status in HELD:
                assert counts[dataset][status]==reconciliation["national"][dataset][status],(dataset,status)
    identity_groups=[{"dataset":k[0],"state":k[1],"reviewKey":k[2],"records":v["records"],"statuses":dict(v["statuses"]),"candidateRoutes":[{"state":s,"route":r} for s,r in sorted(v["candidateRoutes"])],"sampleSourceIds":v["sampleSourceIds"]} for k,v in sorted(identity_review_groups.items())]
    assert sum(g["records"] for g in identity_groups)==sum(identity_review_counts.values())
    for dataset in ("funding-afg","historical-stations"):
        assert identity_review_counts[dataset]==sum(counts[dataset].values())
    write(out/"retained-identity-review-groups.json",{"schemaVersion":1,"scope":"Exact source-state and recipient string or reported FDID work groups only. Not unique organizations, accepted identities or automatic promotions.","recordsByDataset":dict(identity_review_counts),"groups":identity_groups})
    assert geography_reviewed==sum(geography_counts.values())
    held=sum(sum(v.values()) for v in counts.values())
    for dataset,totals in counts.items():
        assert sum(scopes[dataset].values())==sum(totals.values()),dataset
    scope_totals=Counter()
    for values in scopes.values():scope_totals.update(values)
    assert sum(scope_totals.values())==held
    write(out/"independent-delivery-scope-summary.json",{
        "schemaVersion":1,"heldRecords":held,"totals":dict(scope_totals),"byDataset":{k:dict(v) for k,v in scopes.items()},
        "scope":"Non-overlapping classification of held source records by independently supported source geography and verified provider routes; not actual rendered delivery."
    })
    summary={
        "schemaVersion":1,"profiles":provider_count,"states":len(states),"counties":reconciliation["countyCount"],
        "definedPaths":len(declared),"observedPaths":sum(bool(mapped[k]) for k in declared),
        "mappedOccurrences":sum(mapped.values()),"reviewOccurrences":sum(unknown.values()),
        "heldDeliveryChecks":dict(held_delivery.totals),
        "heldSourceRecords":held,"retainedIdentityReview":{"records":sum(identity_review_counts.values()),"groups":len(identity_groups),"byDataset":dict(identity_review_counts),"scope":"Original retained review evidence and exact grouping; not identity resolution"},"heldByDataset":{k:dict(v) for k,v in counts.items()},"heldIndependentScopes":dict(scope_totals),
        "providerLinkedGeographyReview":{"records":geography_reviewed,"byClassification":dict(geography_counts),"scope":"Retained exact-source assessment; not a county assignment or exception closure"},
        "unobservedFieldInvestigation":dict(Counter(v["investigationStatus"] for v in investigations)),
        "federalFieldPathVerification":{"editionRecords":federal_audit["editionRecords"],"attachedUniqueRecords":federal_audit["attachedUniqueRecords"],"independentGeographicDelivery":None if geographic is None else {k:v for k,v in geographic.items() if k not in {'populatedPaths','heldPopulatedPaths','unregisteredPaths'}}},
        "retainedDatasetInventory":len(inventory["datasets"]),
        "retainedDatasetFileScope":inventory["datasetInventory"],
        "staticInventoryProvenance":inventory["provenance"],
        "declaredDatabaseTables":len(inventory["tables"]),
        "staticEndpointDeclarations":len(inventory["endpoints"]),
        "staticDependencyTrace":{"modules":len(inventory["dependencyTrace"]["nodes"]),
            "edges":len(inventory["dependencyTrace"]["edges"]),
            "reviewSites":len(inventory["dependencyTrace"]["reviewSites"]),
            "entrypoints":inventory["dependencyTrace"]["entrypaths"],
            "modulesWithoutStaticEntryPath":sum(not n["reachableFrom"] for n in inventory["dependencyTrace"]["nodes"]),
            "pythonModulesRequiringReview":len(inventory["pythonModules"]),
            "scope":"Static import and re-export paths only; no unused or runtime delivery claims"},"dynamicDeclarations":len(inventory["dynamic"]),
        "stages":{"public_catalog":"verified by preceding build checks","public_field_projection":"accounted; unknowns explicitly reported",
                  "retained_relationships":"held rows individually queued",
                  "external_upstream_runtime":"not verified by this report",
                  "private_database_runtime":"not verified by this report",
                  "business_calculations":"not fully verified by this report",
                  "deployed_browser":"not verified by this report"},
    }
    # Reuse the existing native award review in the normal national verification
    # environment, where the complete built ledgers already reside.
    from report_fema_recipient_identity import main as build_fema_review
    summary["nationalFemaHeldReview"]=build_fema_review(root,out/"fema-recipient-review")
    from intelligence_completion_matrix import build_completion_matrix
    summary["completionMatrix"]=build_completion_matrix(root,out,contract,reconciliation,inventory)
    from equipment_lifecycle_worklist import write_worklist
    summary["assetLifecycleRecovery"]=write_worklist(root,out,fields,provider_count)
    write(out/"source-destination-exception-summary.json",summary)
    print("Source destination exceptions "+json.dumps({k:v for k,v in summary.items() if k!="heldByDataset"}))
    # Technical contract paths only: keep the actionable field inventory visible
    # in the verification log even when the full artifact cannot be downloaded.
    # Never log source record values, candidate names, credentials or raw rows.
    for status in sorted(set(v["investigationStatus"] for v in investigations)):
        print("Unobserved contract paths ["+status+"] "+json.dumps(sorted(v["key"] for v in investigations if v["investigationStatus"]==status)))
    return summary

if __name__=="__main__":
    report(ROOT,OUT,read(Path("DATA_DISPLAY_MAPPING.json")))
    from provider_field_dispositions import validate
    validate(read(OUT/'unobserved-field-investigation.json')['paths'])
