"""Reconcile every retained UEI to a review queue without automatically assigning providers."""
import argparse, json, re, hashlib
from collections import defaultdict, Counter
from pathlib import Path
ROOT=Path("artifacts/ems-territory-intelligence")
def read(p):return json.loads(p.read_text(encoding="utf-8"))
def normalized(v):
    return " ".join(re.sub(r"[^A-Z0-9 ]"," ",v.upper()).split())
def native(ref):return ref["source"]+"/"+ref["id"]
GENERIC={"FIRE","DEPARTMENT","COMPANY","CITY","COUNTY","VOLUNTEER","OF","THE","TOWN","CO","INC","DISTRICT"}
HELD={"identity_unresolved","identity_conflict","ambiguous","geography_unresolved","review_required"}
def distinctive(name):
    return set(name.split())-GENERIC
class RecipientCandidateIndex:
    """Research-only index. An exact name or locality is not identity proof.
    Missing counties never qualify as equivalent geographic observations."""
    def __init__(self,state,providers):
        self.state=state
        self.rows={}
        self.by_name=defaultdict(set)
        self.by_local_token=defaultdict(set)
        for p in providers:
            assert p["ref"]["state"]==state
            route=native(p["ref"])
            assert route not in self.rows
            self.rows[route]=p
            names={normalized(a) for a in [p["name"],*p.get("aliases",[])]}
            names.discard("")
            for name in names:self.by_name[name].add(route)
            county=p.get("county")
            city=normalized(p.get("city") or "")
            if isinstance(county,str) and re.fullmatch(r"[0-9]{5}",county) and city:
                for token in set().union(*(distinctive(n) for n in names)):
                    self.by_local_token[(county,city,token)].add(route)
    def match(self,recipient,county=None,city=None):
        name=normalized(recipient)
        city=normalized(city or "")
        county=county if isinstance(county,str) and re.fullmatch(r"[0-9]{5}",county) else None
        exact=self.by_name.get(name,set())
        matches=set(exact)
        if county and city:
            for token in distinctive(name):matches.update(self.by_local_token.get((county,city,token),()))
        out=[]
        for route in matches:
            p=self.rows[route]
            out.append({"route":route,"name":p["name"],"county":p.get("county"),"city":p.get("city"),"exactName":route in exact,
                        "sameCounty":bool(county and p.get("county")==county),"sameCity":bool(city and normalized(p.get("city") or "")==city)})
        return sorted(out,key=lambda x:(not x["exactName"],not x["sameCounty"],not x["sameCity"],x["route"]))

def native_award_review(row,archive_rows,index):
    """Bind only exact native award observations; never propagate a UEI or
    a candidate name across other awards. Conflicts suppress locality hints."""
    observation=row["fundingObservation"]
    st=row.get("sourceState")
    rid=row["id"].rsplit("/",1)[-1]
    assert observation["sourceUrl"].endswith("/"+rid)
    legal=row["label"]
    for a in archive_rows:
        v=a["values"]
        assert a["sourceId"].rsplit("/",1)[-1]==rid
        assert a["femaSourceUrl"]==observation["sourceUrl"]
        assert a["recipientState"]==st and v["award_id_fain"]==observation["awardNumber"]
        assert normalized(v["recipient_name"])==normalized(legal)
    detail=observation.get("federalGrantDetail")
    if detail:
        assert detail["femaSourceUrl"]==observation["sourceUrl"] and detail["awardNumber"]==observation["awardNumber"] and detail["state"]==st
    ueis={a["values"]["recipient_uei"] for a in archive_rows if a["values"]["recipient_uei"]}
    if detail and detail.get("recipientUei"):ueis.add(detail["recipientUei"])
    # Only complete, mutually consistent native recipient-address evidence
    # permits a locality-token candidate lookup. Never use performance county.
    counties={a["recipientCountyFips"] for a in archive_rows}
    if detail and detail.get("recipientCountyFips"):counties.add(detail["recipientCountyFips"])
    cities={normalized(a["values"]["recipient_city_name"]) for a in archive_rows}
    locality_ok=bool(archive_rows and len(counties)==len(cities)==1 and None not in counties and "" not in cities and len(ueis)<=1 and next(iter(counties))==row.get("sourceCounty"))
    county=next(iter(counties)) if locality_ok else None
    city=next(iter(cities)) if locality_ok else None
    candidates=index.match(legal,county,city) if index else []
    return {
        "sourceId":row["id"],"awardNumber":observation["awardNumber"],"sourceUrl":observation["sourceUrl"],
        "recipient":legal,"state":st,"fiscalYear":observation["fiscalYear"],"currentDisposition":row["status"],
        "verifiedRoutes":row.get("routes",[]),"retainedCandidateRoutes":row.get("candidates",[]),
        "recipientUeis":sorted(ueis),"nativeTransactions":[a["nativeObservationKey"] for a in archive_rows],
        "nativeAwardDetailId":detail["id"] if detail else None,
        "nativeIdentityConflict":len(ueis)>1 or len(counties-{None})>1 or len(cities-{""})>1,
        "supportedRecipientCounty":row.get("sourceCounty"),"localityCandidateBasis":locality_ok,
        "indexedCandidateCount":len(candidates),"indexedCandidates":candidates[:25],
        "resolutionState":"external_corroboration_required" if candidates or ueis or row.get("candidates") else "native_identity_evidence_required",
        "scope":"Research only; no new provider relationship, award beneficiary, purchase or active opportunity."
    }

def full_held_review(national,ledger,indices,archive,out):
    """All held awards, not only the subset with a retained CSV transaction.
    Emit bounded state worklists and a compact conservation receipt."""
    assert ledger["dataset"]=="funding-afg"
    records=ledger["records"]
    assert len({r["id"] for r in records})==len(records)
    counts=Counter(r["status"] for r in records)
    expected=national["national"]["funding-afg"]
    assert len(records)==expected["records"]
    assert all(counts[k]==expected[k] for k in counts)
    assert all(counts[k]==expected.get(k,0) for k in HELD)
    by_award=defaultdict(list)
    for a in archive:by_award[a["sourceId"].rsplit("/",1)[-1]].append(a)
    assert set(by_award)<={r["id"].rsplit("/",1)[-1] for r in records}
    worklists=defaultdict(list)
    metrics=Counter()
    for row in records:
        if row["status"] not in HELD:continue
        rid=row["id"].rsplit("/",1)[-1]
        state=row.get("sourceState")
        r=native_award_review(row,by_award.get(rid,[]),indices.get(state))
        worklists[state if state in indices else "national-only"].append(r)
        metrics["heldRecords"]+=1
        metrics["withRetainedUei"]+=bool(r["recipientUeis"])
        metrics["withRetainedNativeTransaction"]+=bool(r["nativeTransactions"])
        metrics["withRetainedAwardDetail"]+=bool(r["nativeAwardDetailId"])
        metrics["withIndependentCounty"]+=bool(r["supportedRecipientCounty"])
        metrics["withIndexedCandidate"]+=r["indexedCandidateCount"]>0
        metrics["withUniqueIndexedCandidate"]+=r["indexedCandidateCount"]==1
        metrics["withMultipleIndexedCandidates"]+=r["indexedCandidateCount"]>1
        metrics["withNativeIdentityConflict"]+=r["nativeIdentityConflict"]
        metrics["withLocalityCandidateBasis"]+=r["localityCandidateBasis"]
    assert metrics["heldRecords"]==sum(expected.get(k,0) for k in HELD)
    assert sum(map(len,worklists.values()))==metrics["heldRecords"]
    directory=out/"held-award-worklists"
    directory.mkdir(parents=True,exist_ok=True)
    for state,rows in sorted(worklists.items()):
        with (directory/(state+".jsonl")).open("w",encoding="utf-8") as f:
            for row in sorted(rows,key=lambda r:r["sourceId"]):f.write(json.dumps(row,separators=(",",":"),ensure_ascii=False)+"\n")
    result={"schemaVersion":1,"sourceRecords":len(records),"byDisposition":{k:counts[k] for k in sorted(HELD)},
            "heldByState":{k:len(v) for k,v in sorted(worklists.items())},"metrics":dict(metrics),
            "newProviderRelationships":0,"scope":"Complete held FEMA award population; indexed candidate and original native identity review only. No candidate is promoted."}
    (out/"national-held-award-review-summary.json").write_text(json.dumps(result,indent=2)+"\n")
    print("National indexed FEMA held award review "+json.dumps(result,sort_keys=True))
    return result

def main(d,out):
    source=ROOT/"build/data/federal-afg-archive-source.json"
    raw=read(source);assert hashlib.sha256(source.read_bytes()).hexdigest()=="1cd97562e0239cbce6a22321b57b74021a9174211470d1f08c212a758c48d11a"
    states=sorted({r["recipientState"] for r in raw["records"]})
    national=read(d/"reconciliation-national.json")
    indices={s:RecipientCandidateIndex(s,read(d/(s+".json"))) for s in sorted(national["states"])}
    funding={s:{x["sourceId"]:x for x in read(d/("funding-reconciliation-"+s+".json"))["sources"]["afg"]} for s in states}
    by_uei=defaultdict(list);status=Counter();candidate_status=Counter()
    for row in raw["records"]:
        v=row["values"];sid=row["sourceId"];rid=sid.rsplit("/",1)[-1];st=row["recipientState"]
        disposition=funding[st][rid]
        assert disposition["recipient"]==v["recipient_name"] or normalized(disposition["recipient"])==normalized(v["recipient_name"])
        matches=indices[st].match(v["recipient_name"],row["recipientCountyFips"],v["recipient_city_name"])
        candidate_status["has_candidate" if matches else "no_candidate"]+=1
        status[disposition["status"]]+=1
        by_uei[v["recipient_uei"]].append({"sourceId":sid,"awardNumber":v["award_id_fain"],"nativeTransactionKey":row["nativeObservationKey"],"actionDate":v["action_date"],"legalRecipient":v["recipient_name"],"historicalDuns":v["recipient_duns"],"parentUei":v["recipient_parent_uei"],"parentName":v["recipient_parent_name"],"recipientState":st,"recipientCountyFips":row["recipientCountyFips"],"recipientCity":v["recipient_city_name"],"performanceState":row["performanceState"],"performanceCountyFips":row["performanceCountyFips"],"sourceUrl":row["femaSourceUrl"],"currentDisposition":disposition["status"],"currentRoutes":disposition["routes"],"candidateRoutes":matches[:25],"candidateCount":len(matches),"candidateScope":"Research only; exact names and geography do not prove municipal beneficiary, operating provider, purchasing authority or current opportunity."})
    assert len(by_uei)==1280 and sum(map(len,by_uei.values()))==1376
    identities=[]
    for u,rows in sorted(by_uei.items()):
        names=sorted({r["legalRecipient"] for r in rows});geos=sorted({r["recipientState"] for r in rows})
        identities.append({"uei":u,"legalNames":names,"states":geos,"observations":rows,"multipleReportedNames":len(names)>1,"multipleReportedStates":len(geos)>1,"reviewRequired":any(r["currentDisposition"]!="linked" for r in rows)})
    out.mkdir(parents=True,exist_ok=True)
    summary={"uniqueUeis":len(identities),"sourceRows":len({r["sourceId"] for rows in by_uei.values() for r in rows}),"transactions":sum(map(len,by_uei.values())),"jurisdictions":len(states),"dispositionsAtTransactionGrain":dict(status),"candidateCoverageAtTransactionGrain":dict(candidate_status),"identitiesRequiringReview":sum(x["reviewRequired"] for x in identities),"multipleReportedNames":sum(x["multipleReportedNames"] for x in identities),"multipleReportedStates":sum(x["multipleReportedStates"] for x in identities),"scope":"Historical source identifiers and candidate review, not automatic operating relationships or sales opportunities."}
    (out/"fema-recipient-identity-worklist.json").write_text(json.dumps(identities,indent=2)+"\n")
    (out/"fema-recipient-identity-summary.json").write_text(json.dumps(summary,indent=2)+"\n")
    print(json.dumps(summary,sort_keys=True))
    return full_held_review(national,read(d/"reconciliation-source-funding-afg.json"),indices,raw["records"],out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--dist",type=Path,default=ROOT/"dist/public/data/providers");p.add_argument("--output",type=Path,required=True);a=p.parse_args();main(a.dist,a.output)
