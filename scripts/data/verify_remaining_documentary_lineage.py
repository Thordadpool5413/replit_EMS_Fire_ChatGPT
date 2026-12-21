"""Replay the exact remaining documentary worklist, without publishing candidates.

Every receipt distinguishes retained-byte/derived-value verification from the
current location snapshot, actual browser consumption and production delivery.
A failed replay remains an open investigation; it never becomes a closure.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

from verify_documentary_lineage import ROOT, APP, EVIDENCE, sha, read, require, checked_file

CASES = json.loads(r'''[{"group":"registry","dir":"neris-department-mailing/2026-11-26","files":["manifest.json","original.zip"],"script":"retain_neris_mailing_source","args":[],"kind":"native_source_binding","destination":"Native mailing source and department binding; inferred physical site only through separate qualified profiles","candidates":null,"extra":null},{"group":"registry","dir":"neris-national-stations/2026-11-26","files":["original.zip"],"script":"retain_neris_national_stations","args":[],"kind":"exact_derived_catalog","destination":"Retained NERIS state station catalogs (review only)","candidates":null,"extra":null},{"group":"registry","dir":"nppes-secondary-geocode/2026-11-26","files":["original.zip"],"script":"retain_nppes_secondary_geocodes","args":[],"kind":"exact_derived_catalog","destination":"Public NPPES secondary geocode catalog; approximate review only","candidates":null,"extra":null},{"group":"registry","dir":"nppes-secondary/2026-11-26","files":["original.zip"],"script":"retain_nppes_secondary","args":[],"kind":"exact_derived_catalog","destination":"Public NPPES secondary practice address catalog","candidates":null,"extra":null},{"group":"registry","dir":"ny-westchester/2026-11-26","files":["original.zip"],"script":"build_ny_westchester_catalog","args":[],"kind":"exact_derived_catalog","destination":"Public Westchester state EMS review catalog","candidates":null,"extra":null},{"group":"overture","dir":"overture-phone-opportunity/2026-11-26","files":["manifest.json","original.zip","summary.json"],"script":null,"args":[],"kind":"historical_diagnostic","destination":"Phone/address-selected Places subset cannot establish reciprocal uniqueness","candidates":null,"extra":"overture_phone"},{"group":"federal","dir":"primary-federal-city-fallback/2026-11-26","files":["candidates.json","manifest.json","original.zip"],"script":"retain_federal_city_points","args":[],"kind":"native_candidate_replay","destination":"Federal city point candidate contract","candidates":"file:candidates.json","extra":null},{"group":"federal","dir":"primary-federal-city-fallback/2026-11-26","files":["summary.json"],"script":null,"args":[],"kind":"historical_summary","destination":"Retained candidate summary; does not authorize current mapping","candidates":null,"extra":"city_summary"},{"group":"federal","dir":"primary-hifld-fire/2026-11-26","files":["candidates.json"],"script":"retain_federal_primary_points","args":["--source","hifld-fire"],"kind":"native_candidate_replay","destination":"Federal primary address candidate contract","candidates":"file:candidates.json","extra":null},{"group":"federal","dir":"primary-hifld/2026-11-26","files":["candidates.json","manifest.json","original.zip"],"script":"retain_federal_primary_points","args":["--source","hifld-ems"],"kind":"native_candidate_replay","destination":"Federal primary address candidate contract","candidates":"file:candidates.json","extra":null},{"group":"historical","dir":"primary-location-baseline/2026-11-26.zip","files":[],"script":null,"args":[],"kind":"immutable_historical_baseline","destination":"Earlier NPPES secondary source edition","candidates":null,"extra":"historical_baseline"},{"group":"federal","dir":"primary-nad-extended-targets/2026-11-26","files":["report.json","targets.json"],"script":null,"args":[],"kind":"diagnostic_target_replay","destination":"NAD expanded source-native diagnostic targets; no publication","candidates":null,"extra":"nad_targets"},{"group":"federal","dir":"primary-nad-extended/2026-11-26","files":["candidates.json","manifest.json","original.zip"],"script":"stage_nad_primary","args":["--evidence","@dir"],"kind":"native_candidate_replay","destination":"Retained NAD address point candidate contract","candidates":"file:candidates.json","extra":null},{"group":"federal","dir":"primary-nad-rebuilt/2026-11-26","files":["candidates.json","manifest.json","original.zip"],"script":"stage_nad_primary","args":["--evidence","@dir"],"kind":"native_candidate_replay","destination":"Retained NAD address point candidate contract","candidates":"file:candidates.json","extra":null},{"group":"neris","dir":"primary-neris-geocoded-sites/2026-11-26","files":["manifest.json","original.zip"],"script":"retain_neris_geocoded_sites","args":[],"kind":"native_candidate_replay","destination":"Finite NERIS geocoded site proof; inferred identity, not verified operation","candidates":"zip:candidates.json","extra":null},{"group":"neris","dir":"primary-neris-geocoded-sites/2026-11-26","files":["diagnostic-summary.json"],"script":null,"args":[],"kind":"diagnostic_summary_replay","destination":"Original source conflicts and selected endpoints; no promotion","candidates":null,"extra":"neris_summary"},{"group":"neris","dir":"primary-neris-grid-points/2026-11-26","files":["manifest.json","original.zip","report.json"],"script":"retain_neris_grid_points","args":[],"kind":"native_candidate_replay","destination":"Finite native grid address proof","candidates":"file:report.json","extra":null},{"group":"neris","dir":"primary-neris-mailing-geocoded-sites/2026-11-26","files":["manifest.json","original.zip","report.json"],"script":"retain_neris_mailing_geocoded_sites","args":[],"kind":"native_candidate_replay","destination":"Finite mailing-geocoded site correlation","candidates":"file:report.json","extra":null},{"group":"neris","dir":"primary-neris-mailing-geocoded-sites/2026-11-26","files":["diagnostic-summary.json"],"script":null,"args":[],"kind":"diagnostic_summary_replay","destination":"Retained mailing site conflict explanations","candidates":null,"extra":"neris_summary"},{"group":"neris","dir":"primary-neris-mailing-range-sites/2026-11-26","files":["manifest.json","original.zip","report.json"],"script":"retain_neris_range_sites","args":["--family","mailing"],"kind":"native_candidate_replay","destination":"Finite mailing range-site correlation; street interpolation","candidates":"file:report.json","extra":null},{"group":"neris","dir":"primary-neris-mailing-sites/2026-11-26","files":["manifest.json","original.zip","report.json","targets.json"],"script":"retain_neris_mailing_sites","args":[],"kind":"native_candidate_replay","destination":"Finite mailing-site correlation","candidates":"file:report.json","extra":null},{"group":"neris","dir":"primary-neris-original-site-targets/2026-11-26","files":["report.json","targets.json"],"script":null,"args":[],"kind":"diagnostic_target_replay","destination":"Frozen 1,251 independent site targets, no primary publication","candidates":null,"extra":"neris_targets"},{"group":"neris","dir":"primary-neris-range-sites/2026-11-26","files":["manifest.json","original.zip","report.json"],"script":"retain_neris_range_sites","args":["--family","core"],"kind":"native_candidate_replay","destination":"Finite core range-site correlation; street interpolation","candidates":"file:report.json","extra":null},{"group":"neris","dir":"primary-neris-rebuilt/2026-11-26","files":["manifest.json","original.zip"],"script":"retain_neris_primary","args":[],"kind":"native_candidate_replay","destination":"Core NERIS reported-site candidate and negative evidence","candidates":"zip:candidates.json","extra":null},{"group":"neris","dir":"primary-neris-release-negative-adapters/2026-11-26","files":["audit.json","core-geocoded.json","grid.json","mailing.json","website.json"],"script":null,"args":[],"kind":"historical_negative_adapter_binding","destination":"Exact source member and unchanged candidate values; historical collector audit","candidates":null,"extra":"negative_adapters"},{"group":"neris","dir":"primary-neris-website-sites/2026-11-26","files":["manifest.json","original.zip","report.json","targets.json"],"script":"retain_neris_website_sites","args":[],"kind":"native_candidate_replay","destination":"Finite website-supported site correlation","candidates":"file:report.json","extra":null},{"group":"nppes","dir":"primary-nppes-components-extended/2026-11-26","files":["candidates.json","manifest.json","original.zip","summary.json"],"script":null,"args":[],"kind":"historical_candidate_binding","destination":"Historical expanded component edition; current qualified component edition is separate","candidates":"file:candidates.json","extra":"historical_components"},{"group":"nppes","dir":"primary-nppes-components/2026-11-26","files":["candidates.json","manifest.json","original.zip"],"script":"recover_nppes_primary_components","args":[],"kind":"native_candidate_replay","destination":"Strict native practice-address component candidate contract","candidates":"file:candidates.json","extra":null},{"group":"nppes","dir":"primary-nppes-components/2026-11-26","files":["summary.json"],"script":null,"args":[],"kind":"historical_summary","destination":"Strict native component candidate summary","candidates":null,"extra":"component_summary"},{"group":"nppes","dir":"primary-nppes-hifld-phone-diagnostic/2026-11-26","files":["manifest.json","original.zip","summary.json"],"script":"diagnose_nppes_hifld_phone_sites","args":[],"kind":"native_diagnostic_replay","destination":"Historical HIFLD telephone/site research, no primary mapping authorization","candidates":null,"extra":null},{"group":"nppes","dir":"primary-nppes-native/2026-11-26","files":["native-component-targets.json"],"script":"retain_nppes_native_source","args":[],"kind":"native_source_binding","destination":"Native NPPES component targets with immutable original identity","candidates":null,"extra":null},{"group":"nppes","dir":"primary-nppes-other-names/2026-11-26","files":["manifest.json","original.zip","source-0000.zip","summary.json"],"script":"retain_nppes_other_names","args":[],"kind":"native_source_binding","destination":"Native DBA and other names; source identity evidence only","candidates":null,"extra":null},{"group":"nppes","dir":"primary-nppes-phone-dba-identity/2026-11-26","files":["manifest.json","original.zip","summary.json"],"script":"recover_nppes_phone_dba_identity","args":[],"kind":"native_diagnostic_replay","destination":"Native reciprocal DBA/phone identity candidate review","candidates":null,"extra":null},{"group":"nppes","dir":"primary-nppes-phone-identity/2026-11-26","files":["manifest.json","original.zip","summary.json"],"script":"recover_nppes_phone_identity","args":[],"kind":"native_diagnostic_replay","destination":"Native reciprocal phone identity candidate review","candidates":null,"extra":null},{"group":"overture","dir":"primary-overture-addresses/2026-11-26","files":["manifest.json","original.zip"],"script":"retain_overture_primary_addresses","args":[],"kind":"native_candidate_replay","destination":"Finite Overture address point contract","candidates":null,"extra":null},{"group":"overture","dir":"primary-overture-native-variants/2026-11-26","files":["manifest.json","original.zip"],"script":"retain_overture_primary_variants","args":[],"kind":"native_diagnostic_replay","destination":"Overture source-native address variants, diagnostic candidates only","candidates":null,"extra":null},{"group":"overture","dir":"primary-overture-places/2026-11-26","files":["manifest.json","original.zip"],"script":"retain_overture_primary_places","args":[],"kind":"native_candidate_replay","destination":"Finite Overture place-address point contract","candidates":null,"extra":null},{"group":"historical","dir":"primary-recovery-baseline/2026-11-26.zip","files":[],"script":null,"args":[],"kind":"immutable_historical_baseline","destination":"Original 46,791 source identity denominator","candidates":null,"extra":"recovery_baseline"},{"group":"historical","dir":"primary-review-core/2026-11-26","files":["backend-report.json","candidate-frontend-report.json","candidate.zip","manifest.json"],"script":null,"args":[],"kind":"historical_candidate_release","destination":"Core review candidate archive; publicationEligible=false","candidates":null,"extra":"core_review"},{"group":"federal","dir":"primary-usgs-all/2026-11-26","files":["candidates.json","manifest.json","original.zip"],"script":"retain_federal_primary_points","args":["--source","usgs"],"kind":"native_candidate_replay","destination":"Federal primary address candidate contract","candidates":"file:candidates.json","extra":null},{"group":"historical","dir":"recovery-checkpoints/2026-11-25/nj-addresspoints","files":["manifest.json","original.zip","recovery-checkpoint.json"],"script":"retain_nj_checkpoint","args":[],"kind":"native_review_replay","destination":"NJ negative/review checkpoint; no automatic publication","candidates":null,"extra":null},{"group":"historical","dir":"review-coordinate-provenance-2026-11-25.json","files":[],"script":null,"args":[],"kind":"historical_exact_mirror","destination":"Standalone historical review provenance","candidates":null,"extra":"review_mirror"},{"group":"historical","dir":"review-coordinates/2026-11-25","files":["MI.zip","MN.zip","VA.zip","WI.zip","manifest.json","provenance.zip","review-coordinate-provenance.json"],"script":"retain_review_coordinates","args":[],"kind":"exact_review_archive","destination":"Historical coordinate review; zero publication eligible","candidates":null,"extra":null},{"group":"registry","dir":"texas-rosters/2026-11-26","files":["first-responder.zip","provider.zip"],"script":"build_texas_review_registry","args":[],"kind":"exact_derived_catalog","destination":"Texas native licensing roster review","candidates":null,"extra":null},{"group":"registry","dir":"texas-station-locations/2026-11-26","files":["original.zip"],"script":"build_texas_location_catalog","args":[],"kind":"exact_derived_catalog","destination":"Texas historical location review catalog","candidates":null,"extra":null},{"group":"registry","dir":"usfa-native-national/2026-11-26","files":["summary.json"],"script":null,"args":[],"kind":"native_summary_replay","destination":"Native USFA registry parsing and quarantined records","candidates":null,"extra":"usfa_summary"},{"group":"registry","dir":"usfa-stations/2026-11-26","files":["original.zip"],"script":"retain_usfa_station_catalog","args":[],"kind":"exact_derived_catalog","destination":"USFA legacy station address review catalog","candidates":null,"extra":null}]''')


def sha_bytes(raw):
    return hashlib.sha256(raw).hexdigest()


def zip_member(path, member):
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        require(len(names) == len(set(names)), 'Duplicate archive members: '+str(path))
        return z.read(member)


def paths_for(case):
    directory = EVIDENCE/case['dir']
    return [directory/name for name in case['files']] if case['files'] else [directory]


def all_worklist_paths():
    paths = [p for c in CASES for p in paths_for(c)]
    require(len(paths) == 111 and len(set(paths)) == 111, 'Fixed documentary worklist changed')
    return paths


def current_locations():
    directory = APP/'public/registry/locations'
    index = read(directory/'index.json')
    chunks = index['chunks']
    require(len(chunks) == 51 and len({c['state'] for c in chunks}) == 51, 'Current state scope changed')
    current = {}
    for chunk in chunks:
        require(chunk['file'] == chunk['state']+'.json', 'Current shard name differs')
        path = directory/chunk['file']
        checked_file(path, {'sha256':chunk['sha256']})
        rows = read(path)
        require(len(rows) == chunk['count'], 'Current shard count differs')
        for row in rows:
            require(row['state'] == chunk['state'] and row['key'] not in current, 'Current native identity or state differs')
            current[row['key']] = row
    require(len(current) == 46791, 'Current primary identity denominator changed; reconcile explicitly')
    return index, current


def reconcile_candidates(candidates, current):
    """No candidate may silently disappear or be relabeled a confirmed provider."""
    results = []
    seen = set()
    for candidate in candidates:
        key = candidate['key']
        require(key not in seen, 'Duplicate candidate identity: '+key)
        seen.add(key)
        require(isinstance(candidate.get('match'), dict) and isinstance(candidate.get('address'), dict)
                and isinstance(candidate.get('countyFips'), str), 'Incomplete retained candidate: '+key)
        row = current.get(key)
        fields = ['address','countyFips','match','primaryAddressEvidence']
        # Native identity metadata, when supplied, must also agree.
        fields.extend(k for k in ('state','source','name','sourceDate','sourceCounty') if k in candidate)
        differences = [k for k in fields if row is not None and row.get(k) != candidate.get(k)]
        if row is None:
            status = 'identity_not_in_current_snapshot_requires_review'
        elif row.get('status') != 'mapped':
            status = 'candidate_not_currently_mapped_requires_release_decision'
        elif differences:
            status = 'different_current_evidence_requires_selection_review'
        else:
            status = 'exact_candidate_values_in_current_snapshot'
        results.append({'key':key,'candidateCountyFips':candidate['countyFips'],
                        'candidateMethod':candidate['match'].get('method'),
                        'currentCountyFips':row.get('countyFips') if row else None,
                        'currentMethod':(row.get('match') or {}).get('method') if row else None,
                        'currentStatus':row.get('status') if row else None,
                        'differentFields':differences,'publicationDisposition':status,
                        'functionalDeliveryCertified':False})
    return results


def candidate_rows(directory, source):
    kind, name = source.split(':',1)
    value = read(directory/name) if kind == 'file' else json.loads(zip_member(directory/'original.zip',name))
    return value if isinstance(value,list) else value['candidates']


def execute(script, args):
    command = [sys.executable, str(ROOT/'scripts/data'/f'{script}.py'), *map(str,args)]
    result = subprocess.run(command,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                            text=True,timeout=1800,check=False)
    if result.returncode:
        raise ValueError('Native replay failed: '+script+'\\n'+result.stdout[-1800:])
    return result.stdout[-1500:]


def archived_report(directory):
    manifest = read(directory/'manifest.json')
    archive = directory/'original.zip'
    receipt = {'sha256':manifest['archiveSha256']}
    if 'archiveBytes' in manifest:
        receipt['bytes'] = manifest['archiveBytes']
    checked_file(archive,receipt)
    raw = zip_member(archive,'report.json')
    # Older native component receipts bind the exact report as an archive member.
    member_digest = manifest.get('members', {}).get('report.json')
    if isinstance(member_digest, dict):
        member_digest = member_digest['sha256']
    digests = [d for d in (manifest.get('reportSha256'), member_digest) if d is not None]
    require(bool(digests) and all(sha_bytes(raw) == d for d in digests), 'Original report digest differs')
    return manifest,json.loads(raw)


def compare_summary(directory, summary_name, report, manifest):
    summary = read(directory/summary_name)
    # Exact checks are limited to fields actually present in both receipts.
    checked = []
    for key in ('archiveSha256','reportSha256','candidateCount','diagnosticCandidateCount','nativeTargetCount','nativeTargetsSha256','outcomes'):
        if key in summary and key in manifest:
            require(summary[key] == manifest[key], 'Summary receipt differs: '+key)
            checked.append(key)
    if 'reportSha256' in summary:
        member_digest = manifest.get('members', {}).get('report.json')
        if isinstance(member_digest, dict):
            member_digest = member_digest['sha256']
        require(summary['reportSha256'] == (manifest.get('reportSha256') or member_digest), 'Summary report digest differs')
        checked.append('reportSha256')
    if 'candidateMethods' in summary and isinstance(report.get('candidates'),list):
        methods = dict(collections.Counter(r['match']['method'] for r in report['candidates']))
        require(summary['candidateMethods'] == methods, 'Summary method counts differ')
        checked.append('candidateMethods')
    if 'candidates' in summary and isinstance(report.get('candidates'),list):
        rows = report['candidates']
        expected = [{'key':r['key'],'countyFips':r['countyFips'],'method':r['match']['method']} for r in rows]
        require(sorted(summary['candidates'],key=lambda r:r['key']) == sorted(expected,key=lambda r:r['key']),
                'Summary candidate identities or values differ')
        checked.append('candidates')
    require(checked, 'No independent summary comparison established')
    return checked


def special(case):
    directory = EVIDENCE/case['dir']
    check = case['extra']
    if check == 'historical_baseline':
        from historical_primary_snapshot import historical_primary
        require(directory.is_file(), 'Missing historical snapshot')
        with historical_primary() as path:
            index = read(path/'index.json')
        return {'states':len(index['chunks']),'scope':'Historical edition bound to secondary practice source'}
    if check == 'recovery_baseline':
        from primary_recovery_baseline import load_primary_baseline
        require(directory.is_file(), 'Missing fixed original denominator archive')
        index,rows,digest = load_primary_baseline()
        return {'originalIdentities':len(rows),'indexSha256':digest,'states':len(index['chunks'])}
    if check == 'review_mirror':
        from retain_review_coordinates import verify_retained, DEST
        verify_retained(DEST)
        require(read(directory) == read(DEST/'review-coordinate-provenance.json'),'Standalone historical provenance differs')
        return {'publicationEligible':0}
    if check in ('city_summary','component_summary','historical_components'):
        manifest,report = archived_report(directory)
        if check == 'historical_components':
            candidate = directory/'candidates.json'
            checked_file(candidate,{'sha256':manifest['candidatesSha256']})
            require(read(candidate) == report['candidates'],'Historical derived component values differ')
            require(len(report['candidates']) == manifest['candidateCount'],'Historical candidate count differs')
        fields = compare_summary(directory,'summary.json',report,manifest)
        return {'checkedSummaryFields':fields,'scope':'Historical summary fields and original report binding, not current release authorization'}
    if check == 'overture_phone':
        manifest,report = archived_report(directory)
        require(read(directory/'summary.json') == report['summary'] == manifest['summary'],'Diagnostic summary differs')
        require(report['summary']['fullPlacesReciprocityProven'] is False and
                report['summary']['qualifiedMappingCount'] is None,'Diagnostic scope changed')
        require(report['sourceDependencies'] == manifest['sourceDependencies'],'Diagnostic source dependencies differ')
        return {'scope':'Exact retained diagnostic report and summary; no complete phone inventory or publication authority'}
    if check == 'neris_summary':
        from summarize_neris_geocoded_audit import summarize
        expected = summarize(directory)
        require(read(directory/'diagnostic-summary.json') == expected,'Native diagnostic summary no longer reproduces')
        return {'candidateCount':expected['candidateCount'],'targetCount':expected['targetCount']}
    if check == 'neris_targets':
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)
            execute('prepare_neris_independent_sites',['--batch','original-1251','--output',p/'targets.json','--report',p/'report.json'])
            for name in ('targets.json','report.json'):
                require((directory/name).read_bytes() == (p/name).read_bytes(),'Frozen diagnostic target differs: '+name)
        return {'publicationEligible':False,'newMapped':0}
    if check == 'nad_targets':
        from prepare_nad_extended_targets import prepare
        from recover_neris_primary import dump
        report=read(directory/'report.json')
        cms=EVIDENCE/'primary-nppes-native/2026-11-26/native-component-targets.json'
        mailing=EVIDENCE/'primary-neris-mailing-sites/2026-11-26/targets.json'
        data,receipt=prepare(cms,mailing,report['nerisMailingTargetsSha256'])
        require(data == (directory/'targets.json').read_bytes() and dump(receipt) == (directory/'report.json').read_bytes(),
                'Expanded native diagnostic target or receipt differs')
        return {'targetCount':receipt['targetCount'],'newMapped':0}
    if check == 'negative_adapters':
        audit=read(directory/'audit.json')
        checks={r['profile']:r for r in audit['checks']}
        expected={'mailing':('primary-neris-mailing-sites','candidates.json'),
                  'website':('primary-neris-website-sites','report.json'),
                  'grid':('primary-neris-grid-points','candidates.json'),
                  'core-geocoded':('primary-neris-geocoded-sites','candidates.json')}
        require(set(checks) == set(expected),'Negative-adapter audit scope differs')
        for profile,(family,member) in expected.items():
            source=EVIDENCE/family/'2026-11-26'
            m=read(source/'manifest.json'); archive=source/'original.zip'
            checked_file(archive,{'sha256':m['archiveSha256']})
            raw=zip_member(archive,member)
            bound=read(directory/(profile+'.json')); retained=checks[profile]
            proof=bound['releaseNegativeAdapter']
            require(sha_bytes(raw)==m['members'][member]['sha256']==proof['sourceReportSha256'] and
                    proof['sourceArchiveSha256']==m['archiveSha256'] and proof['sourceMember']==member and
                    proof==retained['adapter'] and proof['candidateBytesUnchanged'] is True and
                    bound.get('candidates',[]) == json.loads(raw).get('candidates',[]) and
                    sha(directory/(profile+'.json'))==retained['derivedReportSha256'] and
                    retained['boundCollector']=='passed','Historical negative adapter binding differs: '+profile)
        return {'profiles':len(checks),'historicalBuilderSha256':audit['productionBuilderSha256'],
                'currentBuilderSameEdition':audit['productionBuilderSha256']==sha(ROOT/'scripts/data/build_primary_mapping_release.py'),
                'scope':'Historical audit receipt and exact source candidate conservation; current collector parity not implied'}
    if check == 'core_review':
        manifest=read(directory/'manifest.json')
        archive=directory/'candidate.zip'
        checked_file(archive,{'sha256':manifest['archiveSha256'],'bytes':manifest['archiveBytes']})
        require(manifest['publicationEligible'] is False,'Historical core candidate not eligible for promotion')
        backend=read(directory/'backend-report.json'); frontend=read(directory/'candidate-frontend-report.json')
        with zipfile.ZipFile(archive) as z:
            names=z.namelist(); idx=json.loads(z.read('index.json'))
            require(len(names)==len(set(names))==52 and len(idx['chunks'])==51,'Historical candidate shard scope differs')
            rows={}
            for c in idx['chunks']:
                raw=z.read(c['file']); shard=json.loads(raw)
                require(sha_bytes(raw)==c['sha256'] and len(shard)==c['count'],'Historical candidate shard differs')
                for row in shard:
                    require(row['key'] not in rows and row['state']==c['state'],'Historical candidate identity differs')
                    rows[row['key']]=row
        require(len(rows)==46791,'Historical core denominator differs')
        raw_mapped=sum(r.get('status')=='mapped' for r in rows.values())
        usable=sum(r.get('status')=='mapped' and bool(r.get('match')) and
                   (not r.get('sourceCounty') or r['sourceCounty']==r.get('countyFips')) for r in rows.values())
        for key,value in [('totalPrimarySourceRecords',len(rows)),('rawMapped',raw_mapped),('usableMapped',usable)]:
            require(frontend[key]==backend['after'][key]==value,'Historical source/consumer count differs: '+key)
        require(frontend['frontendContract']=='passed' and manifest['actualFrontendPassed'] is True,
                'Historical frontend proof receipt differs')
        return {'originalIdentities':len(rows),'usableMapped':usable,'publicationEligible':False,
                'scope':'Historical source/derived snapshot arithmetic, not current browser delivery'}
    if check == 'usfa_summary':
        from retain_usfa_native_source import read as read_usfa
        report,manifest=read_usfa(directory)
        fields=('sourceUrl','sourceSha256','sourceBytes','completeLogicalSourceRows','parsedRows','quarantinedRows','headers',
                'baselineIndexSha256','originalPrimaryIdentityCount','completeUsfaRegistryRows','reconciliationOutcomes','limitations')
        expected={k:report[k] for k in fields}
        expected['sourceEdition']=manifest['sourceEdition']
        expected['duplicateNativeIdentityGroupCount']=len(report['duplicateNativeIdentityGroups'])
        expected['malformedSpans']=[{k:r[k] for k in ('sourceRowNumber','lineStart','lineEnd','reason','fragmentSha256')} for r in report['quarantined']]
        require(read(directory/'summary.json')==expected,'USFA native source summary differs')
        return {'parsedRows':report['parsedRows'],'quarantinedRows':report['quarantinedRows']}
    raise ValueError('Missing explicit verifier: '+str(check))


def run_case(case, current):
    directory=EVIDENCE/case['dir']
    paths=paths_for(case)
    rows=[{'path':str(p.relative_to(ROOT)),'sha256':sha(p) if p.is_file() else None,
           'bytes':p.stat().st_size if p.is_file() else None,'verification':case['kind'],
           'destination':case['destination'],'functionalDeliveryCertified':False} for p in paths]
    result={'files':rows,'case':case['dir'],'kind':case['kind'],'destination':case['destination']}
    try:
        require(all(p.is_file() for p in paths),'Missing exact worklist path')
        if case['script']:
            args=[directory if a=='@dir' else a for a in case['args']]
            result['nativeReplayOutput']=execute(case['script'],['--verify',*args])
        else:
            result['checks']=special(case)
        if case['candidates']:
            result['candidateComparisons']=reconcile_candidates(candidate_rows(directory,case['candidates']),current)
            result['candidateDispositionCounts']=dict(collections.Counter(r['publicationDisposition'] for r in result['candidateComparisons']))
        require(all(sha(p)==r['sha256'] for p,r in zip(paths,rows)),'Read-only replay changed original worklist evidence')
        for row in rows:
            row['status']='verified_within_declared_scope'
        result['status']='passed'
    except (Exception,subprocess.TimeoutExpired) as error:
        for row in rows:
            row['status']='unresolved'
        result['status']='unresolved'
        result['reason']=str(error)[-2400:]
    return result


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--group',choices=sorted({c['group'] for c in CASES}),required=True)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    all_worklist_paths()
    head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    index,current=current_locations()
    results=[]
    for case in CASES:
        if case['group']!=args.group:
            continue
        result=run_case(case,current);results.append(result)
        print(json.dumps({'case':case['dir'],'status':result['status'],'files':len(result['files']),
                          'candidateDispositionCounts':result.get('candidateDispositionCounts'),
                          'reason':result.get('reason')}),flush=True)
    rows=[r for c in results for r in c['files']]
    report={'sourceCommit':head,'group':args.group,'fixedWorklistFiles':111,
            'currentPrimaryIdentities':len(current),'currentLocationIndexSha256':sha(APP/'public/registry/locations/index.json'),
            'fileCounts':dict(collections.Counter(r['status'] for r in rows)),
            'scope':'Native source and derived evidence verification. Current snapshot candidate comparison is not canonical provider association or browser/production certification.',
            'cases':results}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,indent=2)+'\n')
    subprocess.run(['git','diff','--exit-code','--','scripts/data/evidence','artifacts/ems-territory-intelligence/public','artifacts/ems-territory-intelligence/src','artifacts/api-server/src'],cwd=ROOT,check=True)
    if any(r['status']=='unresolved' for r in rows):
        sys.exit(1)


if __name__ == '__main__':
    main()
