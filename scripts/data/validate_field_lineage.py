"""Verify built field lineage against canonical directory and mapping contract."""
import json
from pathlib import Path
from collections import Counter, defaultdict

def read(path):
    return json.loads(path.read_text())

def validate(root):
    n=read(root/"field-lineage-national.json")
    contract=read(Path("DATA_DISPLAY_MAPPING.json"))["fullStackLineage"]
    assert n["groups"]==contract["groups"]
    allowed={g["id"]+":"+f for g in n["groups"] for f in g["fields"]}
    totals={k:Counter() for k in ("mapped","unmapped")}
    profiles=0
    assert len(n["states"])==51
    for state,summary in n["states"].items():
        s=read(root/("field-lineage-"+state+".json"))
        routes=read(root/("clinical-linkage-"+state+".json"))
        assert set(s["providers"])==set(routes)
        assert s["summary"]==summary
        assert summary["profiles"]==len(routes)
        profiles+=len(routes)
        counts={k:Counter() for k in totals}
        counties=defaultdict(lambda:{"profiles":0,"mapped":Counter(),"unmapped":Counter()})
        for route,fields in s["providers"].items():
            assert set(fields["mapped"])<=allowed
            assert not set(fields["unmapped"])&allowed
            for k in totals:
                assert all(type(v) is int and v>0 for v in fields[k].values())
                counts[k].update(fields[k])
            for county in set(routes[route]["counties"]):
                counties[county]["profiles"]+=1
                for k in totals:counties[county][k].update(fields[k])
        assert dict(counties)==s["counties"]
        for k in totals:
            assert dict(counts[k])==summary[k]
            totals[k].update(counts[k])
    assert profiles==n["national"]["profiles"]
    assert profiles==read(root/"reconciliation-national.json")["profiles"]
    for k in totals:assert dict(totals[k])==n["national"][k]
    return {"profiles":profiles,"states":len(n["states"]),"contractFields":len(allowed),"mappedOccurrences":sum(totals["mapped"].values()),"reviewOccurrences":sum(totals["unmapped"].values()),"reviewPaths":dict(totals["unmapped"])}
if __name__=="__main__":
    report=validate(Path("artifacts/ems-territory-intelligence/dist/public/data/providers"))
    out=Path("generated-artifacts/provider-intelligence/field-lineage-validation.json")
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({k:v for k,v in report.items() if k!="reviewPaths"}))
