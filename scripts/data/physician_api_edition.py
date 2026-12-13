"""Project the retained official CY2024 physician API edition without treating empty queries as zero activity."""
import json
from pathlib import Path
def reviewed_physician_api(data_dir: Path, original: dict):
    edition=json.loads((data_dir/"providerReviewedPhysicianCmsApi.json").read_text())
    identities=json.loads((data_dir/"providerFloridaNpiCorroboration.json").read_text())["records"]
    identities={r["npi"]:r for r in identities}
    assert edition["year"]==original["year"]==2024
    assert set(edition["providers"])==set(identities)
    result={}
    native_ids=set()
    for npi,queries in edition["providers"].items():
        identity=identities[npi]
        record={}
        assert set(queries)=={"annual","procedures"}
        for kind,q in queries.items():
            source=original["sources"][kind]
            assert q["datasetId"]==q["datasetVersion"]==source["dataset"]
            assert q["reportingYear"]==2024 and q["reportingPeriod"]=="2024-01-01/2024-12-31"
            assert q["matchedRows"]==len(q["rows"])
            assert q["queryUrl"].startswith("https://data.cms.gov/data-api/v1/dataset/"+source["dataset"]+"/data?")
            if kind=="annual":assert len(q["rows"])<=1
            values=[]
            for row in q["rows"]:
                v=row["values"]
                assert v["Rndrng_NPI"]==npi
                assert v["Rndrng_Prvdr_First_Name"].upper()==identity["firstName"].upper()
                assert v["Rndrng_Prvdr_Last_Org_Name"].upper()==identity["lastName"].upper()
                native=source["dataset"]+":"+npi
                if kind=="procedures":native+=":"+v["HCPCS_Cd"]+":"+v["Place_Of_Srvc"]
                assert row["recordId"]==native and native not in native_ids
                assert row["sourceUrl"]==q["queryUrl"]
                native_ids.add(native)
                values.append(v)
            if values:record[kind]=values[0] if kind=="annual" else values
        if record:result[npi]=record
    assert len(result)==3 and len(native_ids)==12
    return result
