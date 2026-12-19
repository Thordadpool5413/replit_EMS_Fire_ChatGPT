"""Read-only verification of retained documentary evidence and exact TIGER contracts.

Receipt integrity, candidate generation, current location publication and
browser delivery remain distinct. No source acquisition or promotion.
"""
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / 'artifacts/ems-territory-intelligence'
EVIDENCE = ROOT / 'scripts/data/evidence'
OUT = ROOT / 'generated-artifacts/provider-intelligence'


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def checked_file(path, receipt):
    require(path.is_file(), f'Missing retained source: {path.name}')
    require(re.fullmatch(r'[0-9a-f]{64}', receipt['sha256']) is not None,
            f'Invalid digest declaration: {path.name}')
    require(sha(path) == receipt['sha256'], f'Source digest mismatch: {path.name}')
    if 'bytes' in receipt:
        require(path.stat().st_size == receipt['bytes'], f'Source size mismatch: {path.name}')


def archive_members(path, members, allow_directories=False):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        member_names = {i.filename for i in archive.infolist() if not allow_directories or not i.is_dir()}
        require(len(names) == len(set(names)) and member_names == set(members),
                f'Archive member scope differs: {path.name}')
        for name, receipt in members.items():
            raw = archive.read(name)
            require(len(raw) == receipt['bytes'] and hashlib.sha256(raw).hexdigest() == receipt['sha256'],
                    f'Archive member differs: {path.name}/{name}')


def verify_tiger():
    cache = EVIDENCE / 'primary-tiger-source-cache/2026-11-26'
    native = EVIDENCE / 'primary-tiger-native/2026-11-26'
    alias = EVIDENCE / 'primary-tiger-alias-review/2026-11-26'
    cm, nm = read(cache/'manifest.json'), read(native/'manifest.json')
    verified = {}

    def mark(path, purpose):
        verified[str(path.relative_to(ROOT))] = purpose

    def archive(directory, manifest):
        path = directory/'original.zip'
        checked_file(path, {'sha256':manifest['archiveSha256'], 'bytes':manifest['archiveBytes']})
        archive_members(path, manifest['members'])
        mark(path, 'manifest_and_archive_members_verified')

    require(cm['phase'] == 'source-only-no-mapping', 'TIGER source-only boundary changed')
    archive(cache, cm)
    pack_names = set()
    for pack in cm['sourceArchives']:
        require(re.fullmatch(r'source-[0-9]{2}\.zip', pack['file']) is not None
                and pack['file'] not in pack_names, 'Invalid source pack identity')
        pack_names.add(pack['file'])
        checked_file(cache/pack['file'], pack)
        mark(cache/pack['file'], 'source_pack_sha256_verified_no_direct_provider_assignment')
    require(pack_names == {p.name for p in cache.glob('source-*.zip')}, 'TIGER pack scope differs')
    mark(cache/'manifest.json', 'source_manifest_checked')

    require(nm['sourceInventorySha256'] == cm['sourceInventorySha256']
            and nm['targetsSha256'] == cm['targetsSha256'], 'TIGER native targets or source edition differ')
    dep = nm['sourceDependencies']['sourceCache']
    require(dep['manifestSha256'] == sha(cache/'manifest.json')
            and dep['archiveSha256'] == cm['archiveSha256']
            and dep['sourceArchives'] == cm['sourceArchives'], 'TIGER source dependency receipts differ')
    archive(native, nm)
    checked_file(native/'candidates.json', {'sha256':nm['candidatesSha256']})
    with zipfile.ZipFile(native/'original.zip') as z:
        report = json.loads(z.read('report.json'))
    candidates = read(native/'candidates.json')
    require(all(candidates[k] == report[k] for k in ('candidates','diagnosticCandidates')),
            'Candidate values differ from retained report')
    require(len(candidates['candidates']) == nm['candidateCount']
            and len(candidates['diagnosticCandidates']) == nm['diagnosticCandidateCount'],
            'Candidate scope differs')
    mark(native/'manifest.json', 'native_manifest_and_source_dependencies_checked')
    mark(native/'candidates.json', 'exact_retained_report_candidate_values_verified')
    summary, exclusions = read(native/'summary.json'), read(native/'exclusion-audit.json')
    report_sha = nm['members']['report.json']['sha256']
    require(all(v['archiveSha256'] == nm['archiveSha256'] and v['reportSha256'] == report_sha
                for v in (summary, exclusions)), 'TIGER summary/exclusion report linkage differs')
    require(summary['candidateCount'] == nm['candidateCount']
            and summary['diagnosticCandidateCount'] == nm['diagnosticCandidateCount']
            and exclusions['originalCandidates'] == nm['candidateCount'], 'TIGER summary counts differ')
    mark(native/'summary.json', 'retained_candidate_summary_reconciled')
    mark(native/'exclusion-audit.json', 'negative_evidence_linkage_verified_no_promotion')

    # Reconstruct the exact published frontend and backend finite point pins.
    pins = {}
    for candidate in candidates['candidates'] + candidates['diagnosticCandidates']:
        match, address = candidate['match'], candidate['address']
        point = match['point']
        key = point['nativeId']
        value = {'point':point, 'coordinates':[match['latitude'],match['longitude']], 'addresses':[]}
        existing = pins.setdefault(key, value)
        require(existing['point'] == value['point'] and existing['coordinates'] == value['coordinates'],
                'Native identity has conflicting point or coordinates')
        if address not in existing['addresses']:
            existing['addresses'].append(address)
    pin_paths = [APP/'src/services/tigerPrimaryPointPins.ts',
                 ROOT/'artifacts/api-server/src/lib/tigerPrimaryPointPins.ts']
    for path in pin_paths:
        content = path.read_text()
        marker = 'export const TIGER_POINT_PINS:Record<string,unknown>='
        require(marker in content and content.rstrip().endswith(';'), 'TIGER pin source format changed')
        parsed = json.loads(content.split(marker,1)[1].strip()[:-1])
        require(parsed == pins, 'Runtime point contract differs from original candidates')

    ar, asum = read(alias/'report.json'), read(alias/'summary.json')
    require(ar['sampleCounties'] == asum['sampleCounties'] and ar['sampleIsStatisticallyRepresentative'] is False
            and asum['sampleIsStatisticallyRepresentative'] is False and asum['eligibleLocationCandidates'] == 0,
            'TIGER alias diagnostic scope changed')
    require(ar['sourceInventory'] == asum['sourceInventory'], 'Alias source inventory differs')
    for family, row in ar['sourceInventory'].items():
        require(family in {'ADDRFEAT','ADDRFN','FEATNAMES'}, 'Unexpected alias source family')
        path = alias/(family.lower()+'-directory.html')
        checked_file(path, {'sha256':row['directorySha256']})
        mark(path, 'alias_directory_digest_verified_review_only')
    checked_file(alias/'technical-documentation.pdf', {'sha256':ar['technicalDocumentation']['sha256']})
    mark(alias/'technical-documentation.pdf', 'technical_reference_digest_verified_review_only')
    archive_names = set()
    for row in ar['counties']:
        for family, receipt in row['sources'].items():
            name = receipt['file']
            require(name == row['countyFips']+'-'+family+'.zip' and name not in archive_names,
                    'Unexpected alias source archive')
            archive_names.add(name)
            path = alias/'source'/name
            checked_file(path, receipt)
            archive_members(path, {x['file']:x for x in receipt['members']}, allow_directories=True)
            mark(path, 'alias_source_and_members_verified_review_only')
    require(archive_names == {p.name for p in (alias/'source').glob('*.zip')}, 'Alias source scope differs')
    require(sum(row['explicitSupportedRangeNameRelations'] for row in ar['counties']) ==
            asum['explicitSupportedRangeNameRelations'], 'Alias supported relation total differs')
    require(sum(row['edgeNameCombinationsWithoutExplicitRangeRelationship'] for row in ar['counties']) ==
            asum['unsafeEdgeOnlyNameCombinations'], 'Alias unsupported combination total differs')
    mark(alias/'report.json', 'bounded_alias_review_reconciled_no_location_authorization')
    mark(alias/'summary.json', 'bounded_alias_summary_reconciled_no_location_authorization')

    # Every original candidate is reconciled independently of optional diagnostic
    # candidates. Do not turn alternative methods or rejected evidence into a new pin.
    locations = APP/'public/registry/locations'
    idx = read(locations/'index.json')
    original = {r['key']:r for r in candidates['candidates']}
    require(len(original) == len(candidates['candidates']), 'Duplicate original TIGER target')
    statuses = collections.Counter()
    seen = set()
    for chunk in idx['chunks']:
        path = locations/chunk['file']
        checked_file(path, {'sha256':chunk['sha256']})
        rows = read(path)
        require(len(rows) == chunk['count'], 'Location shard row count differs')
        for row in rows:
            candidate = original.get(row['key'])
            if not candidate:
                continue
            require(row['key'] not in seen, 'Duplicate current source identity')
            seen.add(row['key'])
            if row.get('status') == 'mapped':
                if row.get('match') == candidate['match'] and row.get('address') == candidate['address'] and row.get('countyFips') == candidate['countyFips']:
                    statuses['exact_tiger_candidate_in_current_location_snapshot'] += 1
                else:
                    statuses['current_mapping_uses_different_evidence'] += 1
            else:
                statuses['candidate_not_released_as_mapped'] += 1
    statuses['candidate_identity_not_in_current_location_snapshot'] = len(original)-len(seen)
    return verified, {'originalCandidates':len(original),
                      'diagnosticCandidates':len(candidates['diagnosticCandidates']),
                      'finiteRuntimePins':len(pins),'candidatePublication':dict(statuses),
                      'sourcePacks':len(pack_names),'aliasArchives':len(archive_names),
                      'scope':'Retained archive/digest and candidate-to-pin conservation plus current raw location snapshot comparison. Not full geometry replay, canonical provider linkage or browser verification.'}


def reconcile_replay(rows, proof):
    # This is historical evidence about retained bytes only. Never upgrade a
    # changed edition or count it as a live build, browser read or provider link.
    if proof['verifierSha256'] != sha(ROOT/'scripts/data/verify_remaining_documentary_lineage.py'):
        return 0
    matches = 0
    for row in rows:
        receipt = proof['files'].get(row['path'])
        if not receipt or row['disposition'] != 'retained_bytes_observed_lineage_still_unresolved':
            continue
        group, size, digest, verification = receipt
        if group in proof['reports'] and (row['bytes'], row['sha256']) == (size, digest):
            row.update(disposition='prior_replay_matching_retained_bytes', replayGroup=group,
                       verification=verification, functionalDeliveryCertified=False)
            matches += 1
    return matches


def main():
    inventory = read(OUT/'full-stack-inventory.json')
    head = subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    require(inventory['provenance']['gitHead'] == head, 'Inventory revision differs')
    verified, tiger = verify_tiger()
    rows = []
    for d in inventory['datasets']:
        if d['disposition'] != 'retained_documentary_lineage_requires_review':
            continue
        p = ROOT/d['path']
        require(p.is_file(), 'Missing inventoried documentary file: '+d['path'])
        exact = verified.get(d['path'])
        rows.append({'path':d['path'],'bytes':p.stat().st_size,'sha256':sha(p),
                     'disposition':exact or 'retained_bytes_observed_lineage_still_unresolved',
                     'functionalDeliveryCertified':False})
    proof = read(ROOT/'scripts/fixtures/documentary-replay-baseline.json')
    replayed = reconcile_replay(rows, proof)
    result = {'sourceCommit':head,'documentaryFiles':len(rows),
              'explicitTIGERLineageChecks':sum(row['path'] in verified for row in rows),
              'priorReplayMatchingBytes':replayed,
              'priorReplay':{k:v for k,v in proof.items() if k!='files'},
              'remainingOtherLineage':sum(row['path'] not in verified for row in rows)-replayed,
              'tiger':tiger,'files':rows}
    (OUT/'documentary-lineage-verification.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='files'},indent=2))


if __name__ == '__main__':
    main()
