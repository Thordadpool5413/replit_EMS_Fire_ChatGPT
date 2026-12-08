"""Read-only live evidence verification, bound to an independently approved revision.

No synthetic records, no authentication, no production writes. The public
browser checks are distinct from the saved-workspace tests in normal CI.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import Request, urlopen
from datetime import datetime, timezone

ORIGIN="https://territory-intelligence-ems-fire.replit.app"
BASE=Path("artifacts/ems-territory-intelligence/build/data")
EXPECTED="1568b192882d6f8d6499bf8046190d1d3cde92af"
TIMEOUT=60000
def require(ok,message):
    if not ok:raise AssertionError(message)
def get_json(path):
    with urlopen(Request(ORIGIN+path,headers={"Accept":"application/json","Cache-Control":"no-cache","User-Agent":"TerritoryIntelligenceReleaseVerification/1.0"}),timeout=60) as response:
        require(response.status==200 and urlsplit(response.geturl()).hostname==urlsplit(ORIGIN).hostname and "application/json" in response.headers.get("Content-Type",""),"Unexpected published response: "+path)
        raw=response.read(10_000_001)
        require(len(raw)<=10_000_000,"Published response exceeds bound")
        return json.loads(raw),hashlib.sha256(raw).hexdigest()
def index(items,key):
    result={x[key]:x for x in items}
    require(len(result)==len(items),"Duplicate native identifiers")
    return result
def file_json(name):return json.loads((BASE/name).read_text())
def verify_data(expected):
    revision,rev_hash=get_json("/source-revision.json")
    require(revision.get("sourceCommitSha")==expected,"Published source revision mismatch")
    health,_=get_json("/api/healthz");ready,_=get_json("/api/readyz")
    require(health=={"status":"ok"} and ready=={"status":"ready"},"Published readiness failed")
    contracts,c_hash=get_json("/data/providers/federal-award-details.json")
    grants,g_hash=get_json("/data/providers/federal-afg-award-details.json")
    raw_contracts=index(file_json("federal-award-detail-source.json")["records"],"id")
    raw_histories=index(file_json("federal-award-transaction-source.json")["histories"],"awardId")
    raw_grants={x["payload"]["generated_unique_award_id"]:x["payload"] for x in file_json("federal-afg-award-detail-source.json")["records"]}
    c=index(contracts["records"],"id");g=index(grants["records"],"id")
    require(set(c)==set(raw_contracts) and set(g)==set(raw_grants),"Published native population differs")
    history_ids=set();tx_ids=set()
    for key,row in c.items():
        raw=raw_contracts[key]["payload"];f=row["fields"]
        require(f["recipientName"]==raw["recipient"]["recipient_name"] and f["totalObligation"]==raw.get("total_obligation"),"Published contract value differs: "+key)
        if "transactionHistory" in row:
            h=row["transactionHistory"];original=raw_histories[key];history_ids.add(key)
            source_rows=[t for p in original["pages"] for t in p["results"]]
            source_index=index(source_rows,"id");pub_index=index(h["rows"],"id")
            require(set(source_index)==set(pub_index) and h["status"]==original["status"],"Published transaction history differs: "+key)
            for native,t in pub_index.items():
                require(native not in tx_ids and t["obligation"]==source_index[native]["federal_action_obligation"] and t["actionDate"]==source_index[native]["action_date"],"Published transaction value differs: "+native)
                tx_ids.add(native)
    require(history_ids==set(raw_histories),"Published history population differs")
    for key,row in g.items():
        raw=raw_grants[key]
        require(row["awardNumber"]==raw["fain"] and row["recipientUei"]==raw["recipient"].get("recipient_uei") and row["obligation"]==raw.get("total_obligation") and row["outlay"]==raw.get("total_outlay"),"Published grant value differs: "+key)
    held=contracts["heldCountyConflicts"];require(len(held)==1 and held[0]["id"] not in c and (held[0]["originalCountyFips"],held[0]["reportedCountyFips"],held[0]["performanceCountyFips"])==("12105","12097","36085"),"Published county conflict altered")
    require(contracts["retainedContractRows"]==len(c)+len(held),"Published source population not conserved")
    require(any(x.get("reviewedPurchase",{}).get("opportunityDisposition")=="exclude-grant-from-medical-pipeline" for x in g.values()),"Missing medical opportunity exclusion")
    return {"revision":expected,"sourceRevisionSha256":rev_hash,"contractSha256":c_hash,"grantSha256":g_hash,"contractDetails":len(c),"heldCountyConflicts":len(held),"transactionHistories":len(history_ids),"nativeTransactions":len(tx_ids),"grants":len(g),"publicDataVerified":True}
def route(**params):return ORIGIN+"/?"+urlencode(params)
def profile(topic):return route(profile="FL/registry/nppes:1649261744")+"#"+topic
def render_checks(output):
    from playwright.sync_api import sync_playwright
    results=[]
    def check(name,url,callback):
        with browser.new_context(viewport={"width":1366,"height":900},service_workers="block") as ctx:
            blocked=[];failed=[];errors=[]
            def guard(r):
                u=urlsplit(r.request.url)
                if r.request.method not in ("GET","HEAD") or u.scheme!="https" or u.hostname!=urlsplit(ORIGIN).hostname:
                    blocked.append({"method":r.request.method,"path":u.path,"sameOrigin":u.hostname==urlsplit(ORIGIN).hostname});r.abort()
                else:r.continue_()
            ctx.route("**/*",guard)
            page=ctx.new_page()
            page.on("pageerror",lambda e:errors.append(str(e)[:600]))
            page.on("requestfailed",lambda req:failed.append({"path":urlsplit(req.url).path,"type":req.resource_type,"failure":req.failure}))
            page.on("response",lambda res:failed.append({"path":urlsplit(res.url).path,"type":res.request.resource_type,"httpStatus":res.status}) if res.status>=400 and urlsplit(res.url).hostname==urlsplit(ORIGIN).hostname else None)
            result={"name":name,"url":url,"mode":"fresh public context, service worker blocked, no writes"}
            try:
                page.goto(url,wait_until="domcontentloaded",timeout=TIMEOUT)
                page.wait_for_function("document.querySelector('main') || document.body.innerText.includes('An app file could not load')",timeout=TIMEOUT)
                splash=page.locator(".opening-splash__skip")
                if splash.count():
                    try:splash.click(timeout=10000)
                    except Exception:pass
                page.locator(".opening-splash").wait_for(state="hidden",timeout=TIMEOUT)
                callback(page)
                require(not page.get_by_text("An app file could not load",exact=True).count() and not page.get_by_text("This view could not load",exact=True).count(),"Application error boundary")
                require(not errors,"Unhandled browser exception")
                require(not any(x.get("sameOrigin") and x["method"] not in ("GET","HEAD") for x in blocked),"Application attempted a same-origin write")
                result["status"]="passed"
            except Exception as exc:
                result.update(status="failed",error=str(exc)[:800])
            finally:
                result.update(pageErrors=errors,failedRequests=failed[:100],blockedRequests=blocked[:100])
                try:page.screenshot(path=str(output/(name+".png")),timeout=15000)
                except Exception:pass
                results.append(result);print(json.dumps(result,sort_keys=True),flush=True)
                (output/"browser-results.json").write_text(json.dumps(results,indent=2)+"\n")
    def reveal(p,locator):
        locator.wait_for(state="attached",timeout=TIMEOUT)
        locator.evaluate("(node)=>{for(let x=node;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true;}")
        locator.wait_for(state="visible",timeout=TIMEOUT)
    def scope(p,state,county=""):
        sel='[data-testid="national-reconciliation"][data-reconciliation-state="'+state+'"][data-reconciliation-county="'+county+'"]'
        if county:
            # Follow the same read-only disclosure entry used by the local CI.
            p.wait_for_function("document.querySelector('.county-reference-sources details.cv-note') || document.querySelector("+json.dumps(sel)+")",timeout=TIMEOUT)
            p.locator(".county-reference-sources details.cv-note").evaluate_all("(nodes)=>nodes.forEach(x=>x.open=true)")
        else:
            p.locator("details.cv-note").evaluate_all("(nodes)=>nodes.forEach(x=>x.open=true)")
        reveal(p,p.locator(sel).first)
    def national(p):
        p.locator("[data-testid='button-national-intelligence']").wait_for(state="attached",timeout=TIMEOUT)
        button=p.locator("[data-testid='button-national-intelligence']")
        if not button.is_visible():
            p.locator(".home-map-browse-toggle").click(timeout=10000)
        button.click(timeout=TIMEOUT);scope(p,"all")
    def grant(p,award):
        item=p.get_by_test_id("retained-federal-grant-detail").filter(has_text=award).first
        reveal(p,item);require(award in item.inner_text(),"Exact grant was not visible")
    def conflict(p):
        item=p.get_by_test_id("retained-federal-county-conflict").filter(has_text="PXAGPANKFC98").first
        reveal(p,item);txt=item.inner_text()
        require(all(k in txt for k in ("12105","12097","36085")),"Conflict geography omitted")
    def provider_source(p):
        item=p.locator('[data-testid="national-reconciliation"][data-reconciliation-route="registry/nppes:1649261744"]').first
        reveal(p,item)
        # The account preparation evidence is a separate consumer.
        panel=p.locator('[aria-label="Provider source context"]').first
        reveal(p,panel)
        require(panel.locator("[data-source-context-item]").count()>0,"Provider source context empty")
    def equipment(p):
        p.get_by_text(re.compile("St Lucie County Fire District",re.I)).first.wait_for(state="attached",timeout=TIMEOUT)
        grant(p,"EMW-2019-FG-01165");grant(p,"EMW-2022-FG-00033")
        require("ZOLL" in p.locator("main").inner_text(),"Documented equipment manufacturer not visible")
    def discovery(p):
        room=p.locator(".discovery-room").first;reveal(p,room)
        p.wait_for_function("document.querySelector('.discovery-room select option[value]:not([value=\"\"])')",timeout=TIMEOUT)
        # Use only a public, source-bound local selection. No AI request or save.
        count=room.locator("select option").count()
        require(count>1,"No available source choices in Discovery")
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(headless=True,args=["--no-sandbox"])
        try:
            check("national",ORIGIN+"/",national)
            check("fl-state",route(state="FL"),lambda p:(scope(p,"FL"),grant(p,"EMW-2022-FG-00033")))
            check("fl-st-lucie-county",route(state="FL",county="St. Lucie County"),lambda p:(scope(p,"FL","12111"),grant(p,"EMW-2022-FG-00033")))
            check("fl-polk-conflict",route(state="FL",county="Polk County"),lambda p:(scope(p,"FL","12105"),conflict(p)))
            check("fl-osceola-conflict",route(state="FL",county="Osceola County"),lambda p:(scope(p,"FL","12097"),conflict(p)))
            check("ny-richmond-conflict",route(state="NY",county="Richmond County"),lambda p:(scope(p,"NY","36085"),conflict(p)))
            check("st-lucie-equipment",profile("equipment"),equipment)
            check("st-lucie-source-context",profile("sources"),provider_source)
            check("st-lucie-discovery",profile("discovery"),discovery)
        finally:browser.close()
    return results
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--expected",default=EXPECTED)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args();require(re.fullmatch(r"[a-f0-9]{40}",a.expected),"Exact revision required")
    a.output.mkdir(parents=True,exist_ok=True)
    data=verify_data(a.expected)
    (a.output/"published-data.json").write_text(json.dumps(data,indent=2)+"\n")
    print(json.dumps(data,sort_keys=True),flush=True)
    results=render_checks(a.output)
    revision,_=get_json("/source-revision.json")
    require(revision["sourceCommitSha"]==a.expected,"Deployment changed during verification")
    summary={"verifiedAt":datetime.now(timezone.utc).isoformat(),"revision":a.expected,"publicData":data,"passed":sum(x["status"]=="passed" for x in results),"failed":sum(x["status"]=="failed" for x in results),"privateTpsCoaching":"not tested; authenticated role and approved records required","productionRecovery":"not certified by browser verification","scope":"Representative public smoke tests, not exhaustive national or authenticated delivery."}
    (a.output/"summary.json").write_text(json.dumps(summary,indent=2)+"\n");print(json.dumps(summary,sort_keys=True))
    require(summary["failed"]==0,"One or more published public browser checks failed")
if __name__=="__main__":main()
