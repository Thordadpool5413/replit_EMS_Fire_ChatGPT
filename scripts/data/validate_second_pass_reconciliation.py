"""Verify the second-pass evidence against pinned native routing and CMS snapshots."""
import argparse, hashlib, json, pathlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
APP=ROOT/'artifacts/ems-territory-intelligence'
DATA=APP/'src/data'
DOC=ROOT/'docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json'
def read(p):return json.loads(p.read_text())
def key(r):
    ref=r['ref'];s=ref['source'];i=ref['id'];st=ref['state']
    if s=='registry':return i.replace('usfa:','FDID:',1).replace('nppes:','NPI:',1)
    if s=='neris':return 'NERIS:'+i
    if s=='state-ems':return 'STATE-EMS:'+st+':'+('license' if st in ('FL','MA') else 'agency-code')+':'+i
    if s=='regional-ems':return i
    raise ValueError(ref)
def main():
    p=argparse.ArgumentParser()
    for n in ('directory','ledger','cms-provider','cms-service','cms-quality'):p.add_argument('--'+n,type=pathlib.Path,required=True)
    a=p.parse_args();report=read(DOC);evidence=read(DATA/'providerReconciledClinicalEvidence.json')
    assert report['originalHeldRows']==len(report['rows'])==268
    assert sum(r['secondPassStatus'].startswith('hold') for r in report['rows'])==238
    assert sum(r['secondPassStatus']=='duplicate_source_observation' for r in report['rows'])==1
    rows=[r for r in report['rows'] if r['secondPassStatus']=='mapped_source_reported_second_pass']
    assert len(rows)==29
    profiles={key(r):r for f in a.directory.glob('??.json') for r in read(f)}
    ledger={r['sourceKey']:r['providerKey'] for f in a.ledger.glob('clinical-routes-*.json') for r in read(f)}
    assert len(profiles)==45580 and len(ledger)==70553
    for r in rows:
        assert {ledger[k] for k in r['matchedNativeKeys']}=={r['providerKey']},r
    for e in evidence:
        assert profiles[e['registryKey']]['name']==e['registryName'],e['registryKey']
    assert len(evidence)==31
    assert {r['providerKey'] for r in rows}=={e['registryKey'] for e in evidence if e.get('medicalOversight')}
    links=read(DATA/'providerSupplementalPhysicianLinks.json');cms=read(DATA/'providerSupplementalPhysicianCmsSnapshot.json')
    baseline=read(DATA/'providerPhysicianCmsSnapshot.json')
    assert cms['sources']==baseline['sources'] and cms['year']==2024
    ids={l['npi'] for l in links};assert len(ids)==6 and len(links)==13 and not ids.intersection(baseline['physicians'])
    expected={l['npi']:l['expectedCms'] for l in links}
    assert set(cms['physicians'])==ids
    datasets=[('annual',a.cms_provider/'provider-matched.json','Rndrng_NPI'),('procedures',a.cms_service/'service-matched.json','Rndrng_NPI'),('scores',a.cms_quality/'mips-overall-matched.json','NPI'),('measures',a.cms_quality/'mips-measure-matched.json','NPI')]
    for kind,path,npi_field in datasets:
        raw=read(path)
        assert raw['source_sha256']==cms['sources'][kind]['sha256']
        assert hashlib.sha256(path.read_bytes()).hexdigest()==cms['sources'][kind]['matchedArtifactSha256']
        for npi in ids:
            matched=[{k.strip():v for k,v in r.items()} for r in raw['rows'] if r[npi_field]==npi]
            target=cms['physicians'][npi].get(kind)
            if kind=='annual':
                assert len(matched)==1
                row=matched[0];want=expected[npi]
                assert row['Rndrng_Prvdr_Ent_Cd']=='I'
                for source_key,expected_key in [('Rndrng_Prvdr_First_Name','first'),('Rndrng_Prvdr_MI','middleInitial'),('Rndrng_Prvdr_Last_Org_Name','last'),('Rndrng_Prvdr_City','city'),('Rndrng_Prvdr_State_Abrvtn','state'),('Rndrng_Prvdr_Type','type')]:
                    assert row[source_key].casefold()==want[expected_key].casefold(),(npi,source_key)
                assert all(row[k]==v for k,v in target.items())
            else:
                assert len(matched)==len(target or []),(npi,kind,len(matched))
                for row in target or []:
                    assert any(all(r.get(k)==v for k,v in row.items()) for r in matched),(npi,kind,row)
    assert sum(len(p.get('procedures',[])) for p in cms['physicians'].values())==23
    assert sum(len(p.get('scores',[])) for p in cms['physicians'].values())==4
    print('Verified 29 reconciled provider routes, 13 physician role identities, and 33 exact CMS rows; no inferred state board license status.')
if __name__=='__main__':main()
