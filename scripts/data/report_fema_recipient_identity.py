"""Reconcile every retained UEI to a review queue without automatically assigning providers."""
import argparse, json, re, hashlib
from collections import defaultdict, Counter
from pathlib import Path
ROOT=Path("artifacts/ems-territory-intelligence")
def read(p):return json.loads(p.read_text(encoding="utf-8"))
def normalized(v):
    return " ".join(re.sub(r"[^A-Z0-9 ]"," ",v.upper()).split())
def native(ref):return ref["source"]+"/"+ref["id"]
def main(d,out):
    source=ROOT/"build/data/federal-afg-archive-source.json"
    raw=read(source);assert hashlib.sha256(source.read_bytes()).hexdigest()=="1cd97562e0239cbce6a22321b57b74021a9174211470d1f08c212a758c48d11a"
    states=sorted({r["recipientState"] for r in raw["records"]})
    providers={s:read(d/(s+".json")) for s in states}
    funding={s:{x["sourceId"]:x for x in read(d/("funding-reconciliation-"+s+".json"))["sources"]["afg"]} for s in states}
    by_uei=defaultdict(list);status=Counter();candidate_status=Counter()
    for row in raw["records"]:
        v=row["values"];sid=row["sourceId"];rid=sid.rsplit("/",1)[-1];st=row["recipientState"]
        disposition=funding[st][rid]
        assert disposition["recipient"]==v["recipient_name"] or normalized(disposition["recipient"])==normalized(v["recipient_name"])
        city=normalized(v["recipient_city_name"]);name=normalized(v["recipient_name"])
        matches=[]
        for p in providers[st]:
            aliases=[p["name"],*p.get("aliases",[])]
            exact_name=any(normalized(a)==name for a in aliases)
            same_county=p.get("county")==row["recipientCountyFips"]
            same_city=bool(city) and normalized(p.get("city",""))==city
            if exact_name or (same_county and same_city and any(len(set(normalized(a).split()) & set(name.split())-{"FIRE","DEPARTMENT","COMPANY","CITY","COUNTY","VOLUNTEER","OF","THE","TOWN","CO","INC","DISTRICT"})>=1 for a in aliases)):
                matches.append({"route":native(p["ref"]),"name":p["name"],"county":p.get("county"),"city":p.get("city"),"exactName":exact_name,"sameCounty":same_county,"sameCity":same_city})
        matches.sort(key=lambda x:(not x["exactName"],not x["sameCounty"],not x["sameCity"],x["route"]))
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
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--dist",type=Path,default=ROOT/"dist/public/data/providers");p.add_argument("--output",type=Path,required=True);a=p.parse_args();main(a.dist,a.output)
