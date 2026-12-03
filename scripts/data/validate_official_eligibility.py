"""Verify every published association against actual build facts and the source census."""
import collections,json,pathlib,sys
root=pathlib.Path(__file__).resolve().parents[2]
dist=root/'artifacts/ems-territory-intelligence/dist/public/data/providers'
out=pathlib.Path(sys.argv[1])
read=lambda p:json.loads(p.read_text())
audit=read(dist/'official-eligibility-reconciliation.json')
report=read(root/'INTELLIGENCE_ELIGIBILITY_REPORT.json')
assert len(audit['states'])==51 and audit['sourceRows']==10479 and audit['credentialRows']==281
counts=collections.Counter();mapped=collections.Counter();state_results={}
all_ids=set();npi_scope=set();profiles=0
first=read(root/'docs/clinical-intelligence/2026-12-02-provider-enrichment-audit.json')
second=read(root/'docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json')
reviewed={}
for r in [x for x in first['rows'] if x['state']=='MO' and x['status']=='mapped_source_reported']+[x for x in second['rows'] if x['state']=='MO' and x.get('secondPassStatus')=='mapped_source_reported_second_pass']:
    key=r['rosterScope']+':'+r['credential']
    k=r['providerKey']
    route='registry/usfa:'+k[5:] if k.startswith('FDID:') else 'registry/nppes:'+k[4:] if k.startswith('NPI:') else 'neris/'+k[6:]
    assert key not in reviewed or reviewed[key]==route
    reviewed[key]=route
assert len(reviewed)==86
for st,rows in sorted(audit['states'].items()):
    shard=read(dist/('official-eligibility-'+st+'.json'))
    facts=read(dist/('eligibility-facts-'+st+'.json'))
    profiles+=len(facts)
    assert set(shard['byProfile'])<=set(facts)
    dispositions=collections.Counter((r['type'],r['status']) for r in rows)
    counts.update(dispositions)
    for r in rows:
        ident=(r['type'],r['id']);assert ident not in all_ids;all_ids.add(ident)
        if r['status'].startswith('mapped_'):assert len(r['candidates'])==1 and r['candidates'][0] in facts
    n_enroll=n_cred=0
    for k,f in facts.items():
        e=shard['byProfile'].get(k,{'enrollments':[],'credentials':[]})
        assert f['officialEnrollmentRows']==len(e['enrollments']) and f['officialMoCredentialRows']==len(e['credentials'])
        for row in e['enrollments']:
            assert row['npi'] in f['billingNpis'] and row['enrollmentState']==st
            match=[r for r in rows if r['type']=='enrollment' and r['id']==row['enrollmentId']]
            assert len(match)==1 and match[0]['status']=='mapped_same_state_exact_billing_npi' and match[0]['candidates']==[k]
            npi_scope.add((st,row['npi'],k))
        for row in e['credentials']:
            assert st=='MO' and row['scope']!='air'
            match=[r for r in rows if r['type']=='credential' and r['id']==row['scope']+':'+row['credential']]
            assert len(match)==1 and match[0]['candidates']==[k]
            if match[0]['status']=='mapped_reviewed_source_native_credential':
                assert row['matchBasis']=='reviewed_source_native_credential' and reviewed[match[0]['id']]==k
            else:
                assert match[0]['status']=='mapped_exact_name_street_zip' and 'matchBasis' not in row
        n_enroll+=bool(e['enrollments']);n_cred+=bool(e['credentials'])
    assert report['states'][st]['metrics']['officialMedicareEnrollment']['presentPotential']==n_enroll
    assert report['states'][st]['metrics']['officialMoCredential']['presentPotential']==n_cred
    mapped.update(enrollmentProfiles=n_enroll,credentialProfiles=n_cred)
    state_results[st]={'enrollmentProfiles':n_enroll,'credentialProfiles':n_cred,'dispositions':{a+':'+b:n for (a,b),n in sorted(dispositions.items())}}
assert profiles==45580
assert sum(n for (kind,status),n in counts.items() if kind=='enrollment')+len(audit['outsideDirectory'])==10479
assert sum(n for (kind,status),n in counts.items() if kind=='credential')==281
assert len({(st,npi) for st,npi,k in npi_scope})==len(npi_scope)
assert mapped['enrollmentProfiles']>1000 and mapped['credentialProfiles']>=42
assert counts[('credential','mapped_reviewed_source_native_credential')]>0
result={'profiles':profiles,'mapped':dict(mapped),'dispositions':{a+':'+b:n for (a,b),n in sorted(counts.items())},'outsideDirectory':len(audit['outsideDirectory']),'states':state_results,'nationalScopes':report['national']['scopes'],'metrics':{k:report['national']['metrics'][k] for k in ('officialMedicareEnrollment','officialMoCredential','sourceCredential','currentCredentialTerm')},'limitations':'Enrollment records and state credential listings do not establish current operating eligibility or payment.'}
payload=json.dumps(result,indent=2)+'\n'
(out/'summary.json').write_text(payload)
(out/'source-reconciliation.json').write_text(json.dumps(audit,separators=(',',':'))+'\n')
(root/'docs/clinical-intelligence/2026-12-02-official-eligibility-audit.json').write_text(payload)
print(payload[:3000])
