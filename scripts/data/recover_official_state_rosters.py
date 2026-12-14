"""Recover official Utah and Michigan institutional identity evidence.

Michigan: complete production FDID/county report. Utah: exact FDID and NERIS
tables, retaining every parsed institutional row independently. No personal
contacts are persisted, no fuzzy merges or inferred service territories.
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import time

APP = Path("artifacts/ems-territory-intelligence")
UT_URL = "https://firemarshal.utah.gov/services/fire-department-resources/fire-department-list-and-fdids/"
MI_URL = "https://fireservicedirectory.apps.lara.state.mi.us/Home/CrossRefReport"
OUT = APP / "src/data/officialStateRosterEvidence.json"

def read(path):
    return json.loads(path.read_text(encoding="utf8"))

def sha(data):
    return hashlib.sha256(data).hexdigest()

def compact(s):
    return " ".join(s.split())

def name_key(s):
    s = re.sub(r"[^a-z0-9]+", " ", s.casefold()).strip()
    equivalents = {"fd":"fire department","vfd":"volunteer fire department",
                   "dept":"department","dist":"district","twp":"township",
                   "vol":"volunteer","co":"county"}
    return " ".join(equivalents.get(word, word) for word in s.split())

class Tables(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows, self.visible, self.stack = [], [], []
        self.table = 0
        self.cell = None
        self.row = None
        self.ordinal = 0
        self.ignored = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.ignored += 1
        if self.ignored:
            return
        if tag == "table":
            if self.stack:
                raise ValueError("Nested tables require source review")
            self.table += 1
            self.ordinal = 0
            self.stack.append(self.table)
        elif self.stack and tag == "tr":
            self.row = []
            self.ordinal += 1
        elif self.row is not None and tag in ("td","th"):
            self.cell = []
        elif self.cell is not None and tag == "br":
            self.cell.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script","style"):
            self.ignored = max(0,self.ignored-1)
        if self.ignored:
            return
        if tag in ("td","th") and self.cell is not None:
            self.row.append(compact("".join(self.cell)))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.rows.append((self.table,self.ordinal,self.row))
            self.row = None
        elif tag == "table" and self.stack:
            self.stack.pop()

    def handle_data(self, value):
        if self.ignored:
            return
        self.visible.append(value)
        if self.cell is not None:
            self.cell.append(value)

def parse(data):
    parser = Tables()
    parser.feed(data.decode("utf-8-sig"))
    parser.close()
    return parser

def fetch(url, output):
    subprocess.run(["curl","--fail","--location","--proto","=https","--proto-redir","=https",
                    "--connect-timeout","15","--max-time","60","--max-filesize","8388608",
                    "--retry","2","--silent","--show-error","--output",str(output),url],check=True)
    data=output.read_bytes()
    if not data or len(data)>8388608:
        raise ValueError("Invalid response length")
    return data

def michigan_page(data, page):
    p = parse(data)
    text = compact(" ".join(p.visible))
    display = re.search(r"Displaying\s+([\d,]+)\s*-\s*([\d,]+)\s+of\s+([\d,]+)\s+item",text,re.I)
    pages = re.search(r"Page\s+(\d+)\s+of\s+(\d+)",text,re.I)
    if not display or not pages or int(pages[1]) != page:
        raise ValueError("Missing exact Michigan pagination receipt")
    start,end,total = map(lambda value:int(value.replace(",","")),display.groups())
    result=[]
    for table,ordinal,cells in p.rows:
        if len(cells)!=3:
            continue
        # The production site's responsive cells contain literal hidden labels:
        # "Departmente ID:", "Departmente Name:", and "County:". Strip only
        # these source-specific labels, not arbitrary department text.
        fdid=re.sub(r"^Departmente?\s+ID:\s*","",cells[0],flags=re.I)
        name=re.sub(r"^Departmente?\s+Name:\s*","",cells[1],flags=re.I)
        county=re.sub(r"^County:\s*","",cells[2],flags=re.I)
        if re.fullmatch(r"[0-9A-Z]{5}",fdid) and name:
            result.append({"kind":"fdid","fdid":fdid,"departmentName":name,
                "reportedCounty":county,"page":page,"table":table,"row":ordinal,
                "sourceUrl":MI_URL+"?page="+str(page)})
    if len(result)!=end-start+1 or start<1 or end>total:
        raise ValueError(f"Michigan page {page}: expected {end-start+1} rows, parsed {len(result)}; report total {total}")
    return result,(start,end,total,int(pages[2]))

def utah_rows(data):
    p=parse(data)
    fdids,neris=[],[]
    for table,ordinal,cells in p.rows:
        if len(cells)==2 and re.fullmatch(r"\d{5}",cells[1]) and cells[0]:
            fdids.append({"kind":"fdid","fdid":cells[1],"departmentName":cells[0],
                          "reportedCounty":"","page":1,"table":table,"row":ordinal,"sourceUrl":UT_URL})
        elif len(cells)==11 and cells[0] and cells[0].casefold()!="department":
            # Only institutional columns. Deliberately exclude names, personal
            # contact numbers and mailing addresses from persisted data.
            neris.append({"kind":"neris","nerisId":cells[10],"departmentName":cells[0],
                "reportedPhysicalAddress":cells[4],"city":cells[5],"reportedState":cells[6],
                "zip":cells[7],"reportedCounty":cells[9],"page":1,"table":table,
                "row":ordinal,"sourceUrl":UT_URL})
    if len(fdids)<150 or len(neris)<150:
        raise ValueError("Utah institutional tables incomplete or changed")
    return fdids,neris

def reconcile(state, fdids, neris, registry, native_neris, aliases, sites, counties):
    old={r[0].split(":")[-1]:r for r in registry
         if r[1]=="USFA" and r[0].startswith("usfa:"+state+":")}
    current={r["id"]:r for r in native_neris if r["state"]==state}
    by_id=defaultdict(list)
    by_name=defaultdict(list)
    fd_name=defaultdict(set)
    for row in fdids:
        by_id[row["fdid"]].append(row)
        fd_name[name_key(row["departmentName"])].add(row["fdid"])
    for row in neris:
        if re.fullmatch(r"FD49\d{6}",row["nerisId"]) and row["reportedState"]=="UT":
            by_name[name_key(row["departmentName"])].append(row)
    result=[]
    used=set()
    for row in fdids:
        code=row["fdid"]
        key="FDID:"+state+":"+code
        target=old.get(code)
        name=name_key(row["departmentName"])
        county=county_for(row.get("reportedCounty"),counties)
        status="held_missing_native_fdid"
        pair=None
        if len(by_id[code])!=1:
            status="held_duplicate_fdid"
        elif target:
            if state=="MI" and not row.get("reportedCounty"):
                status="held_missing_reported_county"
            elif row.get("reportedCounty") and (not county or target[6]!=county):
                status="held_county_conflict"
            elif name==name_key(target[2]):
                status="verified_native_fdid"
            else:
                status="held_name_difference"
            if state=="UT" and len(fd_name[name])==1 and len(by_name[name])==1:
                candidate=by_name[name][0]
                nid=candidate["nerisId"]
                native=current.get(nid)
                source_key="NERIS:"+nid
                established={v for v in (
                    "FDID:UT:"+aliases[source_key] if source_key in aliases else None,
                    sites.get(source_key)) if v}
                pair_county=county_for(candidate.get("reportedCounty"),counties)
                if established and established!={key}:
                    status="held_competing_canonical_alias"
                elif (native and pair_county and target[6]==pair_county and
                      name==name_key(native["name"]) and
                      (established=={key} or name==name_key(target[2]))):
                    status="verified_existing_alias" if established else "documented_pair_no_merge"
                    pair=candidate
                    county=pair_county
                    used.add((candidate["table"],candidate["row"]))
        eligible=status in ("verified_native_fdid","verified_existing_alias","documented_pair_no_merge")
        result.append({**row,"disposition":status,"providerKey":key if eligible else None,
                       "registryName":target[2] if eligible else None,
                       "reportedCountyFips":county if eligible else None,
                       "nerisEvidence":pair,"canonicalMergeAuthorized":False})
    # Preserve independent NERIS institutional observations even when no FDID
    # relationship is established; do not turn a missing pair into a merger.
    remaining=[]
    for row in neris:
        if (row["table"],row["row"]) in used:
            continue
        remaining.append({**row,"disposition":"held_independent_neris_row"})
    return result,remaining

def county_for(value,counties):
    if not value:
        return None
    name=compact(value).casefold().removesuffix(" county")
    matches=[c["GEOID"] for c in counties if c["NAME"].casefold().removesuffix(" county")==name]
    return matches[0] if len(matches)==1 else None

def run(output):
    output.mkdir(parents=True,exist_ok=True)
    census=read(Path("scripts/fixtures/census-2026-county-identities.json"))["counties"]
    aliases=read(APP/"src/data/providerDepartmentAliases.json")
    sites=read(APP/"src/data/providerSiteAliases.json")
    states={}
    for state in ("UT","MI"):
        receipts=[]
        if state=="UT":
            data=fetch(UT_URL,output/"UT.html")
            fdids,neris=utah_rows(data)
            receipts.append({"url":UT_URL,"sha256":sha(data),"sourceRows":len(fdids)+len(neris)})
            # Keep original hash and all scoped institutional fields, not the
            # source HTML containing personal contact details.
            (output/"UT.html").unlink()
        else:
            fdids,neris=[],[]
            expected=None
            previous=0
            page=1
            while True:
                if page>50:
                    raise ValueError("Unexpected Michigan report size")
                url=MI_URL+"?page="+str(page)
                path=output/("MI-"+str(page)+".html")
                data=fetch(url,path)
                rows,(start,end,total,pages)=michigan_page(data,page)
                if start!=previous+1 or (expected is not None and expected!=(total,pages)):
                    raise ValueError("Michigan report changed during acquisition")
                expected=(total,pages)
                fdids.extend(rows)
                receipts.append({"url":url,"sha256":sha(data),"sourceRows":len(rows)})
                previous=end
                if page==pages:
                    if end!=total or len(fdids)!=total:
                        raise ValueError("Incomplete Michigan source population")
                    break
                page+=1
                time.sleep(0.3)
            if len(fdids)<900:
                raise ValueError("Unexpectedly small Michigan source population")
        registry=read(APP/"public/registry/national"/(state+".json"))
        current=read(APP/"public/registry/neris-stations"/(state+".json"))
        rows,independent=reconcile(state,fdids,neris,registry,current,aliases.get(state,{}),
                                    sites.get(state,{}),[c for c in census if c["USPS"]==state])
        mapped=[r for r in rows if r["providerKey"]]
        if not mapped or len({r["providerKey"] for r in mapped})!=len(mapped):
            raise ValueError("Missing or duplicate official provider destination")
        paired=sum(bool(r["nerisEvidence"]) for r in rows)
        assert paired+len(independent)==len(neris)
        states[state]={"retrievedOn":datetime.now(timezone.utc).date().isoformat(),
                       "sourceReceipts":receipts,"fdidRows":rows,"independentNerisRows":independent,
                       "counts":{"fdidRows":len(fdids),"nerisRows":len(neris),"delivered":len(mapped),
                                 "dispositions":dict(Counter(r["disposition"] for r in rows))}}
        # An unrelated state's failure must not erase a successfully parsed
        # and independently reconciled state population.
        (output / ("scoped-"+state+".json")).write_text(json.dumps(states[state],indent=2,ensure_ascii=False)+"\n",encoding="utf8")
        print(json.dumps({state:states[state]["counts"]},sort_keys=True),flush=True)
    result={"schemaVersion":1,"scope":"Official reported institution identity and county context. No account merge, operating license, historical ownership, or service area inferred.","states":states}
    OUT.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n",encoding="utf8")
    print(json.dumps({state:doc["counts"] for state,doc in states.items()},sort_keys=True))

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    run(parser.parse_args().output)
