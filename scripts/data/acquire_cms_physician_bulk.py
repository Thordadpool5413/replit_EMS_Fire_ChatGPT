#!/usr/bin/env python3
"""Download official full CMS public-use files once, then filter locally by NPI.

Retains only requested professional billing/quality fields. No per-NPI requests.
Each output carries exact source edition, byte count, SHA256, full-file row count,
and complete target disposition. A partial download never produces no-row status.
"""
import argparse, csv, hashlib, json, os, pathlib, re, subprocess, tempfile
from datetime import datetime, timezone
from urllib.parse import urlparse

SOURCES={
 'provider': {
  'url':'https://data.cms.gov/sites/default/files/2026-05/7323ba02-52e7-4a86-b2ce-ad210c25d9aa/MUP_PHY_R26_P05_V10_D24_Prov.csv',
  'dataset':'4d0b2df0-1e99-4db7-a574-a571d99217f1','year':2024,
  'expected_bytes':508819864,'expected_rows':1296739,'min_rows':1200000,
  'required':['Rndrng_NPI','Rndrng_Prvdr_Ent_Cd','Tot_Benes','Tot_Srvcs','Tot_Sbmtd_Chrg','Tot_Mdcr_Alowd_Amt','Tot_Mdcr_Pymt_Amt'],
  'fields':['Rndrng_NPI','Rndrng_Prvdr_Last_Org_Name','Rndrng_Prvdr_First_Name','Rndrng_Prvdr_MI','Rndrng_Prvdr_Crdntls','Rndrng_Prvdr_Ent_Cd','Rndrng_Prvdr_City','Rndrng_Prvdr_State_Abrvtn','Rndrng_Prvdr_Type','Tot_HCPCS_Cds','Tot_Benes','Tot_Srvcs','Tot_Sbmtd_Chrg','Tot_Mdcr_Alowd_Amt','Tot_Mdcr_Pymt_Amt','Tot_Mdcr_Stdzd_Amt','Bene_Avg_Age','Bene_Avg_Risk_Scre']},
 'service': {
  'url':'https://data.cms.gov/sites/default/files/2026-05/b5ebab5a-f490-418a-9bce-4b9f31419356/PHY_R26_P05_V10_D24_Prov_Svc.csv',
  'dataset':'335e5f35-eca6-482d-87b3-f99883e213e3','year':2024,'min_rows':9000000,
  'required':['Rndrng_NPI','Rndrng_Prvdr_Ent_Cd','HCPCS_Cd','Place_Of_Srvc','Tot_Benes','Tot_Srvcs','Avg_Mdcr_Pymt_Amt'],
  'fields':['Rndrng_NPI','Rndrng_Prvdr_Last_Org_Name','Rndrng_Prvdr_First_Name','Rndrng_Prvdr_Ent_Cd','Rndrng_Prvdr_City','Rndrng_Prvdr_State_Abrvtn','Rndrng_Prvdr_Type','HCPCS_Cd','HCPCS_Desc','HCPCS_Drug_Ind','Place_Of_Srvc','Tot_Benes','Tot_Srvcs','Tot_Bene_Day_Srvcs','Avg_Sbmtd_Chrg','Avg_Mdcr_Alowd_Amt','Avg_Mdcr_Pymt_Amt','Avg_Mdcr_Stdzd_Amt']},
}
def valid_npi(npi):
 if not re.fullmatch(r'\d{10}',npi):return False
 return sum(sum(map(int,str(int(c)*(1 if i%2==0 else 2)))) for i,c in enumerate(reversed('80840'+npi)))%10==0
def read_targets(path):
 a=path.read_text().split()
 if not a or len(a)!=len(set(a)) or not all(valid_npi(n) for n in a):raise ValueError('Invalid or duplicate NPI in target manifest')
 return set(a)
def sha(path):
 h=hashlib.sha256()
 with path.open('rb') as f:
  for b in iter(lambda:f.read(2**20),b''):h.update(b)
 return h.hexdigest()
def scan(kind,src,targets,out):
 spec=SOURCES[kind];matched=[];seen=set();org=set();rows=0
 size=src.stat().st_size
 if spec.get('expected_bytes') and size!=spec['expected_bytes']:raise ValueError(f'CMS source byte count {size} differs from pinned official metadata')
 with src.open(encoding='utf-8-sig',newline='') as f:
  reader=csv.DictReader(f)
  if not reader.fieldnames or len(set(reader.fieldnames))!=len(reader.fieldnames) or not set(spec['required'])<=set(reader.fieldnames):raise ValueError('CMS source schema mismatch')
  for r in reader:
   rows+=1
   if None in r or any(v is None for v in r.values()):raise ValueError('Malformed/truncated source row')
   n=r['Rndrng_NPI']
   if n not in targets:continue
   if r['Rndrng_Prvdr_Ent_Cd']!='I':org.add(n);continue
   k=(n,) if kind=='provider' else (n,r['HCPCS_Cd'],r['Place_Of_Srvc'])
   if k in seen:raise ValueError('Duplicate published grain '+str(k))
   if kind=='service' and (not re.fullmatch(r'[A-Z0-9]{5}',k[1]) or k[2] not in ('F','O')):raise ValueError('Invalid service identity '+str(k))
   seen.add(k)
   matched.append({k:r.get(k) for k in spec['fields'] if k in r})
 if rows<spec['min_rows'] or (spec.get('expected_rows') and rows!=spec['expected_rows']):raise ValueError(f'Incomplete source row count: {rows}')
 matched_npis={r['Rndrng_NPI'] for r in matched}
 if org&matched_npis:raise ValueError('Conflicting entity types')
 out.mkdir(parents=True,exist_ok=True)
 payload={'source':{k:v for k,v in spec.items() if k not in ('required','fields')},'kind':kind,'source_bytes':size,'source_sha256':sha(src),'source_rows':rows,'target_count':len(targets),'matched_npis':len(matched_npis),'matched_rows':len(matched),'retrieved_at':datetime.now(timezone.utc).isoformat(),'rows':matched,'dispositions':{n:'published_individual' if n in matched_npis else 'nonindividual_conflict' if n in org else 'no_published_row' for n in sorted(targets)}}
 (out/(kind+'-matched.json')).write_text(json.dumps(payload,separators=(',',':')))
 print(json.dumps({k:v for k,v in payload.items() if k not in ('rows','dispositions')},indent=2),flush=True)
 return payload
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--kind',choices=SOURCES,required=True);p.add_argument('--targets',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--source-file',type=pathlib.Path)
 a=p.parse_args();targets=read_targets(a.targets)
 if a.source_file:scan(a.kind,a.source_file,targets,a.out);return
 spec=SOURCES[a.kind]
 assert urlparse(spec['url']).hostname=='data.cms.gov'
 with tempfile.TemporaryDirectory() as d:
  src=pathlib.Path(d)/'release.csv'
  subprocess.run(['curl','--fail','--location','--silent','--show-error','--retry','3','--retry-all-errors','--connect-timeout','20','--max-time','720','--output',str(src),spec['url']],check=True)
  scan(a.kind,src,targets,a.out)
if __name__=='__main__':main()
