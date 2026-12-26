#!/usr/bin/env python3
"""Measure final phone associations locally; export only a closed aggregate schema.

All candidate shards, source records, finite proof bindings, reports and logs stay
in this checkout. This module does not commit, push, upload, or send provider
records. The caller may export only the explicitly requested aggregate JSON.
"""
import argparse
import collections
import contextlib
import hashlib
import json
import math
import pathlib
import re
import secrets
import subprocess
import sys
import traceback
import unittest
from unittest import mock
import zipfile

from backfill_provider_locations import ROOT, sha, digest_file

PNPM = ['corepack', 'pnpm@10.34.9']
TOTAL = 46791
REQUIRED = 44452
PHONE_METHOD = 'nppes-usfa-primary-site-correlation'
METHODS = {
    'census-address-range', 'nad-address-point', 'ohio-lbrs-address-point',
    'ny-sam-address-point', 'regional-address-point', 'neris-reported-address',
    'usgs-structure-address', 'hifld-ems-address', 'hifld-fire-address',
    'overture-address', 'overture-place-address', 'tiger-address-range',
}
SOURCES = {'USFA', 'NPPES', 'State EMS'}
PHASES = (
    'nonphone_input_binding', 'nonphone_app_checks', 'phone_native_replay',
    'phone_finite_contract_checks', 'final_source_combine', 'final_app_checks',
    'final_parent_and_aggregate_checks',
    'unsent_residual_preparation',
)
HASH_FIELDS = {
    'sourceCommit', 'initialCodeStateSha256', 'nonphoneIndexSha256',
    'nonphoneBackendSha256', 'nonphoneSourceReplaySha256',
    'nonphoneChecksSha256', 'phoneArchiveSha256', 'phoneReportSha256',
    'phoneFiniteChecksSha256', 'finalIndexSha256', 'finalBackendSha256',
    'finalSourceReplaySha256', 'finalChecksSha256', 'finalCodeStateSha256',
    'residualSummarySha256', 'unsentRequestSha256', 'unsentRequestManifestSha256',
    'unsentRequestBindingsSha256', 'componentFiniteChecksSha256',
}
METRIC_FIELDS = {
    'totalPrimarySourceRecords', 'rawMapped', 'usableMapped',
    'usableCoveragePct', 'targetPct', 'requiredMapped', 'remainingToTarget',
    'targetMet', 'countyConflictsWithheld', 'bySource', 'byMethod',
}
PHONE_FIELDS = {
    'identityPairCount', 'generatedCandidateCount', 'withheldCandidateCount',
    'finalUsablePhoneCount', 'candidateAlreadyUsableNonphoneCount',
    'netUsableDifference', 'withheldReasonCounts', 'selectedByCoordinateMethod',
}
WITHHELD_REASONS = {
    'final-nonphone-usfa-parent-not-usable',
    'nppes-original-source-county-conflict',
}
RESIDUAL_FIELDS = {
    'unusablePrimaryCount', 'remainingToTarget', 'originalPhysicalAddressCount',
    'originalGridAddressCount', 'retainedCountyHolds', 'requestPrepared',
    'requestSent', 'uniqueOriginalAddressRequests', 'originalPrimaryRecordsRepresented',
    'requestBytes',
}


def canonical(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':'))+'\n').encode()


def integer(value, low=0, high=TOTAL):
    return type(value) is int and low <= value <= high


def bounded_counts(value, allowed):
    return (isinstance(value, dict) and set(value) <= allowed
            and all(integer(count) for count in value.values()))


def aggregate_metric(value):
    """Select and validate only fixed numeric/source/method aggregate fields."""
    result = {key: value[key] for key in METRIC_FIELDS}
    for key in METRIC_FIELDS-{'usableCoveragePct', 'targetMet', 'bySource', 'byMethod'}:
        if not integer(result[key]):
            raise ValueError('Invalid aggregate metric count')
    if (result['totalPrimarySourceRecords'] != TOTAL or result['requiredMapped'] != REQUIRED
        or result['targetPct'] != 95 or not isinstance(result['targetMet'], bool)
        or result['usableMapped'] > result['rawMapped']
        or result['targetMet'] != (result['usableMapped'] >= REQUIRED)
        or result['remainingToTarget'] != max(0, REQUIRED-result['usableMapped'])
        or type(result['usableCoveragePct']) not in (int, float)
        or not math.isfinite(result['usableCoveragePct'])
        or result['usableCoveragePct'] != round(100*result['usableMapped']/TOTAL, 4)
        or not bounded_counts(result['bySource'], SOURCES)
        or set(result['bySource']) != SOURCES
        or sum(result['bySource'].values()) != result['usableMapped']
        or not bounded_counts(result['byMethod'], METHODS)
        or sum(result['byMethod'].values()) != result['usableMapped']):
        raise ValueError('Aggregate metric is not bound to the fixed denominator')
    return result


def aggregate_phone(value):
    if set(value) != PHONE_FIELDS:
        raise ValueError('Unsupported phone aggregate payload')
    for key in PHONE_FIELDS-{'netUsableDifference', 'withheldReasonCounts', 'selectedByCoordinateMethod'}:
        if not integer(value[key]):
            raise ValueError('Invalid phone aggregate count')
    if (not integer(value['netUsableDifference'], -TOTAL, TOTAL)
        or not bounded_counts(value['withheldReasonCounts'], WITHHELD_REASONS)
        or not bounded_counts(value['selectedByCoordinateMethod'], METHODS)):
        raise ValueError('Unsupported phone aggregate count label')
    return value


def aggregate_residual(value):
    if (set(value) != RESIDUAL_FIELDS or value['requestSent'] is not False
        or not isinstance(value['requestPrepared'], bool)
        or not integer(value['requestBytes'], 0, 100000000)
        or any(not integer(value[key]) for key in RESIDUAL_FIELDS-{'requestSent', 'requestPrepared', 'requestBytes'})
        or value['uniqueOriginalAddressRequests'] > 10000):
        raise ValueError('Unsupported unsent residual aggregate payload')
    return value


def validate_aggregate(value):
    """Reject every unrecognized field/value before any exportable JSON write."""
    fields = {'schemaVersion', 'executionScope', 'publicationEligible',
              'containsProviderRecords', 'status', 'phaseOutcomes', 'hashes',
              'nonphone', 'final', 'phone', 'residual', 'failureCode'}
    if (set(value) != fields or value['schemaVersion'] != 1
        or value['executionScope'] != 'same-runner-local'
        or value['publicationEligible'] is not False
        or value['containsProviderRecords'] is not False
        or value['status'] not in ('running', 'passed', 'target-not-met', 'failed')
        or set(value['phaseOutcomes']) != set(PHASES)
        or any(v not in ('not-run', 'passed', 'failed') for v in value['phaseOutcomes'].values())
        or set(value['hashes'])-HASH_FIELDS):
        raise ValueError('Aggregate output contains an unsupported field')
    for key, digest in value['hashes'].items():
        size = 40 if key == 'sourceCommit' else 64
        if not isinstance(digest, str) or not re.fullmatch('[0-9a-f]{'+str(size)+'}', digest):
            raise ValueError('Invalid aggregate hash')
    for key in ('nonphone', 'final'):
        metric = value[key]
        if metric is not None and (set(metric) != METRIC_FIELDS or aggregate_metric(metric) != metric):
            raise ValueError('Unsupported aggregate metric payload')
    phone = value['phone']
    if phone is not None:
        aggregate_phone(phone)
    if value['residual'] is not None:
        aggregate_residual(value['residual'])
    if value['failureCode'] not in {None, 'initialization-failed', *[p+'-failed' for p in PHASES]}:
        raise ValueError('Failure details must remain in local logs')
    if value['status'] in ('passed', 'target-not-met'):
        if (any(v != 'passed' for v in value['phaseOutcomes'].values())
            or value['final'] is None or value['phone'] is None or value['residual'] is None
            or value['failureCode'] is not None
            or (value['status'] == 'passed') != value['final']['targetMet']):
            raise ValueError('Aggregate success is not bound to all completed checks')
    return value


LIBRARY_DECLARATION_OUTPUTS = tuple(
    pathlib.Path('lib')/name/'dist' for name in (
        'db', 'api-zod', 'api-client-react', 'integrations-gemini-ai', 'replit-auth-web',
    )
)


def code_state(*, include_library_declarations=True):
    """Bind code/configuration, including generated pins and normally declarations.

    Only the initial declaration bootstrap may compare source-only fingerprints.
    The actual app checks and their receipts always bind the full fingerprint.
    """
    paths = {pathlib.Path(__file__).resolve()}
    for directory in (ROOT/'scripts', ROOT/'artifacts/ems-territory-intelligence/src',
                      ROOT/'artifacts/api-server/src', ROOT/'lib', ROOT/'packages'):
        for path in directory.rglob('*'):
            if (path.is_file() and path.suffix in {'.py', '.ts', '.tsx', '.mjs', '.cjs', '.js', '.json'}
                and 'node_modules' not in path.parts and 'evidence' not in path.parts):
                relative = path.relative_to(ROOT)
                if (not include_library_declarations and path.name.endswith('.d.ts')
                    and any(output in relative.parents for output in LIBRARY_DECLARATION_OUTPUTS)):
                    continue
                paths.add(path)
    for directory in (ROOT, ROOT/'artifacts/api-server',
                      ROOT/'artifacts/ems-territory-intelligence', ROOT/'artifacts/mockup-sandbox'):
        paths.update(path for path in directory.glob('tsconfig*.json') if path.is_file())
    for path in (ROOT/'package.json', ROOT/'pnpm-lock.yaml', ROOT/'pnpm-workspace.yaml',
                 ROOT/'scripts/package.json', ROOT/'artifacts/ems-territory-intelligence/package.json',
                 ROOT/'artifacts/api-server/package.json'):
        if path.is_file():
            paths.add(path)
    digest = hashlib.sha256()
    for path in sorted(paths):
        digest.update(str(path.relative_to(ROOT)).encode()+b'\0')
        digest.update(bytes.fromhex(digest_file(path)))
    return digest.hexdigest()


def review_binding(directory, include_phone):
    from recover_nppes_phone_sites import DONOR_MEMBERS, release_files
    from run_combined_primary_review import required_profiles, NERIS_ADAPTER_PROFILES, NESTED_NEGATIVES
    candidate = directory/'candidate'
    if {p.name for p in candidate.iterdir()} != DONOR_MEMBERS:
        raise ValueError('Candidate must contain exactly the original 52 files')
    files, index, entries = release_files(candidate)
    backend_raw = (directory/'backend-report.json').read_bytes()
    replay_raw = (directory/'source-replay.json').read_bytes()
    backend, replay = json.loads(backend_raw), json.loads(replay_raw)
    from build_primary_mapping_release import metric
    if backend['after'] != metric(entries):
        raise ValueError('Candidate differs from its actual backend metrics')
    expected = {row[0]: row for row in required_profiles(include_phone)}
    receipts = replay.get('profiles', [])
    if (replay.get('includePhoneSites') is not include_phone
        or replay.get('originalPrimaryCount') != TOTAL
        or replay.get('requiredUsablePrimaryCount') != REQUIRED
        or replay.get('requiredProfileCount') != len(expected)
        or len(receipts) != len(expected)
        or {row.get('profile') for row in receipts} != set(expected)):
        raise ValueError('Complete native profile receipt inventory changed')
    expected_reports, expected_targets = {}, []
    for receipt in receipts:
        profile = expected[receipt['profile']]
        relative = 'scripts/data/evidence/'+profile[1]+'/2026-11-26'
        evidence = ROOT/relative
        if (receipt.get('nativeReplay') != 'passed'
            or receipt.get('evidenceDirectory') != relative
            or receipt.get('reportMember') != profile[2]
            or receipt.get('manifestSha256') != digest_file(evidence/'manifest.json')
            or receipt.get('archiveSha256') != digest_file(evidence/'original.zip')
            or receipt.get('reportSha256') != digest_file(directory/'reports'/(receipt['profile']+'.json'))
            or receipt.get('rawReportSha256') != digest_file(directory/'raw-reports'/(receipt['profile']+'.json'))):
            raise ValueError('Complete native profile receipt lost its exact source binding')
        with zipfile.ZipFile(evidence/'original.zip') as archive:
            if sha(archive.read(profile[2])) != receipt['rawReportSha256']:
                raise ValueError('Complete native source report changed')
            for number, member in enumerate(profile[7]):
                expected_targets.append({'file': receipt['profile']+'-'+str(number)+'.json',
                                         'sha256': sha(archive.read(member))})
            for source in NESTED_NEGATIVES.get(receipt['profile'], ()):
                name = receipt['profile']+'-'+source+'-veto.json'
                digest = sha(archive.read('reports/'+source+'.json'))
                if digest_file(directory/'reports'/name) != digest:
                    raise ValueError('Complete nested native negative evidence changed')
                expected_reports[name] = {'file': name, 'sha256': digest, 'vetoOnly': True}
        report_name = receipt['profile']+'.json'
        expected_reports[report_name] = {'file': report_name, 'sha256': receipt['reportSha256'],
                                        'vetoOnly': profile[6]}
        adapter = receipt.get('negativeEvidenceAdapter')
        if receipt['profile'] in NERIS_ADAPTER_PROFILES:
            expected_adapter = {'module': 'neris_release_reports',
                                'profile': NERIS_ADAPTER_PROFILES[receipt['profile']],
                                'codeSha256': digest_file(ROOT/'scripts/data/neris_release_reports.py')}
            if adapter != expected_adapter:
                raise ValueError('Native negative-evidence adapter changed')
        elif adapter is not None:
            raise ValueError('Unexpected native negative-evidence adapter')
    supplied_reports = backend.get('sourceReports', [])
    if (len(supplied_reports) != len(expected_reports)
        or {row.get('file') for row in supplied_reports} != set(expected_reports)
        or any(row != expected_reports[row['file']] for row in supplied_reports)
        or index.get('primaryMappingRecovery', {}).get('sourceReports') != supplied_reports):
        raise ValueError('Backend release lost its complete positive and negative report inventory')
    if replay.get('targetBatches') != expected_targets:
        raise ValueError('Source replay lost an exact source-native target batch')
    for target in replay.get('targetBatches', []):
        name = target.get('file', '')
        if pathlib.PurePath(name).name != name or digest_file(directory/'targets'/name) != target['sha256']:
            raise ValueError('Exact native target batch changed')
    binding = {'indexSha256': sha(files['index.json']), 'backendSha256': sha(backend_raw),
               'sourceReplaySha256': sha(replay_raw),
               'files': {name: sha(raw) for name, raw in files.items()}}
    return binding, backend, entries


def run_command(command, log):
    with log.open('wb') as stream:
        result = subprocess.run(command, cwd=ROOT, stdout=stream, stderr=subprocess.STDOUT, check=False)
    if result.returncode:
        raise RuntimeError('A required local command failed; details stay in the local log')
    return {'exitCode': 0, 'outcome': 'passed', 'command': command,
            'logSha256': digest_file(log)}


def prepare_typecheck_libraries(private):
    """Materialize the declared TypeScript project-reference outputs before sealing inputs."""
    source_before = code_state(include_library_declarations=False)
    receipt = run_command(PNPM+['run', 'typecheck:libs'], private/'library-typecheck-bootstrap.log')
    if code_state(include_library_declarations=False) != source_before:
        raise ValueError('Source code or configuration changed during library declaration bootstrap')
    full_state = code_state()
    (private/'library-typecheck-bootstrap.json').write_bytes(canonical({
        'sourceCodeStateSha256': source_before, 'fullCodeStateSha256': full_state,
        'typecheckLibraries': receipt,
    }))
    return full_state


# Closed failure classifications only. Actual exceptions, paths, provider rows
# and arbitrary command output stay in the existing runner-local logs.
FRONTEND_STAGES = frozenset({
    'startup', 'baseline-integrity', 'candidate-index', 'shard-integrity',
    'original-identity', 'address-binding', 'existing-location-preservation',
    'entry-parser', 'state-map-selection', 'parent-binding', 'listing-consumption',
    'listing-disagreement', 'aggregate-metrics', 'report-write',
})
APP_CHECK_CODES = frozenset({
    'input-binding', 'frontend-command', 'frontend-report', 'frontend-metrics',
    'typecheck', 'post-check-binding', 'post-check-candidate-binding',
    'post-check-code-binding', 'receipt-write', 'coverage-binding',
    *('frontend-' + stage for stage in FRONTEND_STAGES),
})


class AppCheckFailure(RuntimeError):
    def __init__(self, code):
        if code not in APP_CHECK_CODES:
            raise ValueError('Unsupported local app failure classification')
        super().__init__('Required local app check failed; see runner-local diagnostics')
        self.code = code


def frontend_failure_code(log):
    # Only fixed markers authored by the frontend validator are eligible.
    # Never export arbitrary lines, stderr, exception messages or record IDs.
    markers = []
    if log.is_file():
        with log.open('rb') as stream:
            for line in stream:
                prefix = b'ATLAS_PRIMARY_CHECK_STAGE='
                if line.startswith(prefix):
                    try:
                        stage = line[len(prefix):].strip().decode('ascii')
                    except UnicodeDecodeError:
                        continue
                    if stage in FRONTEND_STAGES:
                        markers.append(stage)
    return 'frontend-' + markers[0] if len(markers) == 1 else 'frontend-command'


@contextlib.contextmanager
def app_check_step(code):
    try:
        yield
    except AppCheckFailure:
        raise
    except (Exception, SystemExit) as exc:
        raise AppCheckFailure(code) from exc


def verify_map_delivery(parsed, after, entries):
    """Independently reconcile the immutable source index and the map after license review."""
    from build_primary_mapping_release import usable
    public = ROOT/'artifacts/ems-territory-intelligence/public/registry'
    records = json.loads((public/'state-ems/FL.json').read_bytes())['records']
    census = json.loads((ROOT/'scripts/fixtures/census-2026-county-identities.json').read_bytes())['counties']
    return compare_delivery(parsed, after, [e for e in entries if usable(e)], records, census)


def compare_delivery(parsed, after, indexed, records, census):
    def county_key(value):
        return re.sub('[^a-z0-9]', '', re.sub(r'\s+county$', '', value.strip().lower()))

    counties = {}
    for row in census:
        if re.fullmatch(r'12\d{3}', row['GEOID']):
            counties.setdefault(county_key(row['NAME']), []).append(row['GEOID'])
    licenses = collections.defaultdict(list)
    for row in records:
        licenses['STATE-EMS:FL:license:'+row['identifier']].append(row)
    visible = []
    holds = 0
    for entry in indexed:
        if entry['source'] == 'State EMS':
            license_row, = licenses[entry['key']]
            roster_county, = counties[county_key(license_row['county'])]
            if (license_row['headquartersState'] != 'FL' or license_row['name'] != entry['name']
                    or entry['state'] != 'FL' or not entry['countyFips']):
                raise ValueError('License binding lost')
            if roster_county != entry['countyFips']:
                holds += 1
                continue
        visible.append(entry)
    n = len(visible)
    parity = parsed['parity']
    expected = {
        'usableMapped': n, 'remainingToTarget': max(0, REQUIRED-n),
        'targetMet': n >= REQUIRED,
        'bySource': dict(collections.Counter(e['source'] for e in visible)),
        'byMethod': dict(collections.Counter(e['match']['method'] for e in visible)),
    }
    if (any(parsed.get(k) != after[k] for k in ('totalPrimarySourceRecords', 'rawMapped', 'requiredMapped'))
            or after['usableMapped'] != len(indexed) or parity['indexEligible'] != len(indexed)
            or parity['withheldForLicenseCounty'] != holds
            or parity['stateEms'] != {'checked': after['bySource']['State EMS'],
                                      'mapped': after['bySource']['State EMS']-holds,
                                      'review': holds, 'directions': after['bySource']['State EMS']-holds}
            or any(parsed.get(k) != v for k, v in expected.items())):
        raise ValueError('Source and delivered map metrics do not reconcile')


def run_app_checks(directory, private, label, include_phone, session):
    with app_check_step('input-binding'):
        before, backend, entries = review_binding(directory, include_phone)
    with app_check_step('input-binding'):
        source_before = code_state()
    frontend_log = private/(label+'-frontend.log')
    try:
        frontend = run_command(PNPM+['--filter', '@workspace/scripts', 'exec', 'node', '--import', 'tsx',
                               '../scripts/check-primary-map-consumption.mjs', str(directory/'candidate'), '--closed-diagnostic'],
                               frontend_log)
    except (Exception, SystemExit) as exc:
        raise AppCheckFailure(frontend_failure_code(frontend_log)) from exc
    frontend_path = directory/'candidate-frontend-report.json'
    with app_check_step('frontend-report'):
        parsed = json.loads(frontend_path.read_bytes())
        if parsed.get('frontendContract') != 'passed':
            raise ValueError('Actual application location consumption did not pass')
    with app_check_step('frontend-metrics'):
        verify_map_delivery(parsed, backend['after'], entries)
    with app_check_step('typecheck'):
        types = run_command(PNPM+['run', 'typecheck'], private/(label+'-typecheck.log'))
    with app_check_step('post-check-binding'):
        after, _, _ = review_binding(directory, include_phone)
        if before != after:
            raise AppCheckFailure('post-check-candidate-binding')
        if code_state() != source_before:
            raise AppCheckFailure('post-check-code-binding')
    receipt = {'schemaVersion': 1, 'session': session, 'includePhoneSites': include_phone,
               'binding': before, 'codeStateSha256': source_before,
               'frontendReportSha256': digest_file(frontend_path),
               'frontend': frontend, 'typecheck': types}
    path = private/(label+'-checks.json')
    with app_check_step('receipt-write'):
        path.write_bytes(canonical(receipt))
    with app_check_step('coverage-binding'):
        coverage_path = directory/'coverage-summary.json'
        coverage = json.loads(coverage_path.read_bytes())
        if coverage.get('after') != backend['after'] or coverage.get('includePhoneSites') is not include_phone:
            raise ValueError('Local coverage summary lost its complete backend binding')
        coverage.update(actualFrontendPassed=True, fullTypecheckPassed=True,
                        publicationEligible=False, actualFrontend=parsed,
                        localValidationReceiptSha256=digest_file(path))
        coverage_path.write_bytes(canonical(coverage))
    return receipt, digest_file(path)


def require_check_receipt(receipt, binding, session, include_phone):
    if (receipt.get('session') != session or receipt.get('binding') != binding
        or receipt.get('includePhoneSites') is not include_phone
        or receipt.get('codeStateSha256') != code_state()
        or any(receipt.get(key, {}).get('exitCode') != 0
               or receipt.get(key, {}).get('outcome') != 'passed'
               for key in ('frontend', 'typecheck'))):
        raise ValueError('Successful checks do not bind this exact same-runner candidate')


class LocalReview:
    def __init__(self, nonphone, output, aggregate):
        self.nonphone, self.output, self.aggregate_path = nonphone, output, aggregate
        self.private = output/'private'
        self.phase_name = None
        self.result = {'schemaVersion': 1, 'executionScope': 'same-runner-local',
                       'publicationEligible': False, 'containsProviderRecords': False,
                       'status': 'running', 'phaseOutcomes': {p: 'not-run' for p in PHASES},
                       'hashes': {}, 'nonphone': None, 'final': None, 'phone': None,
                       'residual': None,
                       'failureCode': None}

    @contextlib.contextmanager
    def phase(self, name):
        if name not in PHASES:
            raise ValueError('Unsupported local review phase')
        self.phase_name = name
        print('Local review phase:', name, flush=True)
        try:
            with (self.private/(name+'.log')).open('w') as log:
                with contextlib.redirect_stdout(log), contextlib.redirect_stderr(log):
                    try:
                        yield
                    except BaseException:
                        self.result['phaseOutcomes'][name] = 'failed'
                        traceback.print_exc(file=log)
                        raise
        except AppCheckFailure as exc:
            if name in ('nonphone_app_checks', 'final_app_checks') and exc.code in APP_CHECK_CODES:
                print('Local app check failure: '+name+' / '+exc.code, flush=True)
            raise
        self.result['phaseOutcomes'][name] = 'passed'

    def run(self):
        if self.output.exists() and any(self.output.iterdir()):
            raise ValueError('Use a new empty local review output directory')
        self.private.mkdir(parents=True, exist_ok=True)
        session = secrets.token_hex(32)
        hashes = self.result['hashes']
        hashes['sourceCommit'] = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
        with self.phase('nonphone_input_binding'):
            # tsc --build emits declaration files on a clean checkout. Prime them
            # before sealing the exact full code state; do not relax later checks.
            hashes['initialCodeStateSha256'] = prepare_typecheck_libraries(self.private)
            binding, backend, nonphone_entries = review_binding(self.nonphone, False)
            self.result['nonphone'] = aggregate_metric(backend['after'])
            hashes.update(nonphoneIndexSha256=binding['indexSha256'],
                          nonphoneBackendSha256=binding['backendSha256'],
                          nonphoneSourceReplaySha256=binding['sourceReplaySha256'])
        with self.phase('nonphone_app_checks'):
            receipt, hashes['nonphoneChecksSha256'] = run_app_checks(self.nonphone, self.private, 'nonphone', False, session)
        with self.phase('phone_native_replay'):
            actual_binding, _, _ = review_binding(self.nonphone, False)
            require_check_receipt(receipt, actual_binding, session, False)
            from recover_nppes_phone_sites import retain, verify, runtime_indexes, validate_final_phone_parent
            phone_report, phone_manifest = retain(self.nonphone/'candidate', self.nonphone/'backend-report.json',
                                                  identity_profile='native-dba-reference')
            replay, replay_manifest = verify()
            if replay != phone_report or replay_manifest != phone_manifest:
                raise ValueError('Local retained donor and native phone replay differ')
            nonphone_by_key = {entry['key']: entry for entry in nonphone_entries}
            if any(not validate_final_phone_parent(c, nonphone_by_key) for c in phone_report['candidates']):
                raise ValueError('Generated association lost its exact usable donor')
            runtime_indexes.cache_clear()
            from build_nppes_phone_contract import build
            build()
            hashes.update(phoneArchiveSha256=phone_manifest['archiveSha256'],
                          phoneReportSha256=phone_manifest['reportSha256'])
        with self.phase('phone_finite_contract_checks'):
            compiled = self.private/'phone-contracts'
            compile_receipt = run_command(PNPM+['exec', 'tsc', '--module', 'commonjs', '--moduleResolution', 'node',
                '--target', 'ES2022', '--strict', '--skipLibCheck', '--resolveJsonModule', '--esModuleInterop',
                '--outDir', str(compiled),
                'artifacts/ems-territory-intelligence/src/services/nppesPhoneSiteContract.ts',
                'artifacts/api-server/src/lib/nppesPhoneSiteContract.ts'], self.private/'phone-contract-compile.log')
            mutation_receipt = run_command(['node', 'scripts/test-native-phone-contracts.cjs', str(compiled)],
                                           self.private/'phone-contract-mutations.log')
            finite_receipt = {'compile': compile_receipt, 'actualProofMutations': mutation_receipt,
                              'phoneArchiveSha256': phone_manifest['archiveSha256']}
            (self.private/'phone-finite-checks.json').write_bytes(canonical(finite_receipt))
            hashes['phoneFiniteChecksSha256'] = digest_file(self.private/'phone-finite-checks.json')
        final_directory = self.output/'final'
        with self.phase('final_source_combine'):
            from run_combined_primary_review import main as combine
            old_argv = sys.argv
            try:
                sys.argv = ['run_combined_primary_review.py', '--output', str(final_directory), '--include-phone']
                combine()
            finally:
                sys.argv = old_argv
            final_binding, final_backend, final_entries = review_binding(final_directory, True)
            self.result['final'] = aggregate_metric(final_backend['after'])
            hashes.update(finalIndexSha256=final_binding['indexSha256'],
                          finalBackendSha256=final_binding['backendSha256'],
                          finalSourceReplaySha256=final_binding['sourceReplaySha256'])
        with self.phase('final_app_checks'):
            final_receipt, hashes['finalChecksSha256'] = run_app_checks(final_directory, self.private, 'final', True, session)
        with self.phase('final_parent_and_aggregate_checks'):
            actual_final_binding, _, final_entries = review_binding(final_directory, True)
            require_check_receipt(final_receipt, actual_final_binding, session, True)
            from recover_nppes_phone_sites import usable, validate_nppes_phone_primary_entry
            final_by_key = {entry['key']: entry for entry in final_entries}
            selected = [entry for entry in final_entries if usable(entry)
                        and (entry.get('primaryAddressEvidence') or {}).get('method') == PHONE_METHOD]
            national = runtime_indexes()[2]
            if any(not validate_final_phone_parent(entry, final_by_key)
                   or entry['key'] not in national
                   or not validate_nppes_phone_primary_entry(entry, national[entry['key']]) for entry in selected):
                raise ValueError('A final phone entry lost its native proof or exact final parent')
            self.result['phone'] = aggregate_phone({
                'identityPairCount': phone_report['candidateIdentityPairs'],
                'generatedCandidateCount': len(phone_report['candidates']),
                'withheldCandidateCount': len(phone_report['withheld']),
                'finalUsablePhoneCount': len(selected),
                'candidateAlreadyUsableNonphoneCount': sum(usable(nonphone_by_key[c['key']]) for c in phone_report['candidates']),
                'netUsableDifference': self.result['final']['usableMapped']-self.result['nonphone']['usableMapped'],
                'withheldReasonCounts': dict(sorted(collections.Counter(row['reason'] for row in phone_report['withheld']).items())),
                'selectedByCoordinateMethod': dict(sorted(collections.Counter(entry['match']['method'] for entry in selected).items())),
            })
            hashes['finalCodeStateSha256'] = code_state()
        with self.phase('unsent_residual_preparation'):
            from prepare_primary_residual import prepare
            residual = prepare(final_directory)
            self.result['residual'] = aggregate_residual({
                'unusablePrimaryCount': residual['unusablePrimaryCount'],
                'remainingToTarget': residual['remainingToTarget'],
                'originalPhysicalAddressCount': residual['originalPhysicalAddressCount'],
                'originalGridAddressCount': residual['originalGridAddressCount'],
                'retainedCountyHolds': residual['retainedCountyHolds'],
                'requestPrepared': residual['requestPrepared'], 'requestSent': False,
                'uniqueOriginalAddressRequests': residual.get('uniqueOriginalAddressRequests', 0),
                'originalPrimaryRecordsRepresented': residual.get('originalPrimaryRecordsRepresented', 0),
                'requestBytes': residual.get('requestBytes', 0),
            })
            hashes['residualSummarySha256'] = digest_file(final_directory/'residual-summary.json')
            if residual['requestPrepared']:
                manifest_path = final_directory/'census-address-request-manifest.json'
                request_manifest = json.loads(manifest_path.read_bytes())
                request_path = final_directory/'census-address-request.csv'
                if (request_manifest.get('status') != 'prepared-not-sent'
                    or request_manifest.get('authorizationRequired') is not True
                    or request_manifest.get('donorCandidateIndexSha256') != hashes['finalIndexSha256']
                    or request_manifest.get('backendReportSha256') != hashes['finalBackendSha256']
                    or request_manifest.get('sha256') != digest_file(request_path)):
                    raise ValueError('Unsent request lost its exact local candidate binding')
                hashes.update(unsentRequestSha256=digest_file(request_path),
                              unsentRequestManifestSha256=digest_file(manifest_path),
                              unsentRequestBindingsSha256=digest_file(final_directory/'census-address-request-bindings.json'))
        self.result['status'] = 'passed' if self.result['final']['targetMet'] else 'target-not-met'
        return self.result

    def write_aggregate(self):
        validate_aggregate(self.result)
        self.aggregate_path.parent.mkdir(parents=True, exist_ok=True)
        self.aggregate_path.write_bytes(canonical(self.result))
        # Deliberately no provider records, arbitrary messages, paths or raw logs.
        print(json.dumps(self.result, sort_keys=True), flush=True)


class AggregateGuards(unittest.TestCase):
    def sample(self):
        return LocalReview(pathlib.Path('/not-read'), pathlib.Path('/not-written'), pathlib.Path('/not-written')).result

    def test_record_payload_is_rejected(self):
        value = self.sample()
        value['candidateRecords'] = [{'key': 'NPI:sentinel'}]
        with self.assertRaises(ValueError):
            validate_aggregate(value)

    def test_failure_message_cannot_export_records(self):
        value = self.sample()
        value['failureCode'] = 'Provider address sentinel'
        with self.assertRaises(ValueError):
            validate_aggregate(value)

    def test_hash_slot_cannot_export_record(self):
        value = self.sample()
        value['hashes']['phoneReportSha256'] = 'provider-phone-sentinel'
        with self.assertRaises(ValueError):
            validate_aggregate(value)

    def test_unrun_check_cannot_claim_success(self):
        value = self.sample()
        value['status'] = 'passed'
        with self.assertRaises(ValueError):
            validate_aggregate(value)

    def test_fixed_denominator_rejects_metric_inflation(self):
        metric = {'totalPrimarySourceRecords': TOTAL-1, 'rawMapped': 0, 'usableMapped': 0,
                  'usableCoveragePct': 0.0, 'targetPct': 95, 'requiredMapped': REQUIRED,
                  'remainingToTarget': REQUIRED, 'targetMet': False, 'countyConflictsWithheld': 0,
                  'bySource': {s: 0 for s in SOURCES}, 'byMethod': {}}
        with self.assertRaises(ValueError):
            aggregate_metric(metric)

    def test_license_hold_must_be_proven_by_independent_county_replay(self):
        point = {'key': 'STATE-EMS:FL:license:1', 'source': 'State EMS', 'state': 'FL',
                 'name': 'Example', 'countyFips': '12003', 'match': {'method': 'example'}}
        row = {'identifier': '1', 'headquartersState': 'FL', 'name': 'Example', 'county': 'Example'}
        county = {'GEOID': '12001', 'NAME': 'Example County'}
        backend = {'totalPrimarySourceRecords': TOTAL, 'rawMapped': 1, 'requiredMapped': REQUIRED,
                   'usableMapped': 1, 'bySource': {'State EMS': 1}}
        report = dict(backend, usableMapped=0, remainingToTarget=REQUIRED, targetMet=False,
                      bySource={}, byMethod={}, parity={'indexEligible': 1, 'withheldForLicenseCounty': 1,
                      'stateEms': {'checked': 1, 'review': 1, 'mapped': 0, 'directions': 0}})
        compare_delivery(report, backend, [point], [row], [county])
        with self.assertRaises(ValueError):
            compare_delivery(report, backend, [dict(point, countyFips='12001')], [row], [county])
        with self.assertRaises(ValueError):
            compare_delivery(dict(report, usableMapped=1), backend, [point], [row], [county])

    def test_closed_labels_reject_record_in_count_key(self):
        self.assertFalse(bounded_counts({'NPI:sentinel': 1}, METHODS))

    def test_app_failure_classification_is_closed(self):
        import tempfile
        import io
        with tempfile.TemporaryDirectory() as tmp:
            p = pathlib.Path(tmp)
            log = p/'frontend.log'
            log.write_text('private address and identity sentinel\nATLAS_PRIMARY_CHECK_STAGE=entry-parser\n')
            self.assertEqual(frontend_failure_code(log), 'frontend-entry-parser')
            log.write_text('ATLAS_PRIMARY_CHECK_STAGE=private-address-sentinel\n')
            self.assertEqual(frontend_failure_code(log), 'frontend-command')
            log.write_text('ATLAS_PRIMARY_CHECK_STAGE=entry-parser\nATLAS_PRIMARY_CHECK_STAGE=report-write\n')
            self.assertEqual(frontend_failure_code(log), 'frontend-command')
            with self.assertRaises(ValueError):
                AppCheckFailure('private-address-sentinel')
            review = LocalReview(p/'input', p/'output', p/'aggregate.json')
            review.private.mkdir(parents=True)
            console = io.StringIO()
            with contextlib.redirect_stdout(console), self.assertRaises(AppCheckFailure):
                with review.phase('nonphone_app_checks'):
                    with app_check_step('typecheck'):
                        raise ValueError('private address and identity sentinel')
            self.assertIn('Local app check failure: nonphone_app_checks / typecheck', console.getvalue())
            self.assertNotIn('private address and identity sentinel', console.getvalue())
            self.assertEqual(review.result['phaseOutcomes']['nonphone_app_checks'], 'failed')
            self.assertIn('private address and identity sentinel', (review.private/'nonphone_app_checks.log').read_text())

    def test_library_bootstrap_only_allows_declared_generated_outputs(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            script = root/'scripts/data/run_nppes_phone_local_review.py'
            source = root/'lib/db/src/index.ts'
            output = root/'lib/db/dist/index.d.ts'
            config = root/'tsconfig.base.json'
            private = root/'private'
            for path in (script, source, output):
                path.parent.mkdir(parents=True, exist_ok=True)
            private.mkdir()
            script.write_text('# fixture')
            source.write_text('export const x = 1')
            config.write_text('{}')

            def emit(command, log):
                self.assertEqual(command, PNPM+['run', 'typecheck:libs'])
                output.write_text('export declare const x: 1;')
                return {'outcome': 'passed', 'exitCode': 0}

            with mock.patch(__name__+'.ROOT', root), mock.patch(__name__+'.__file__', str(script)):
                before = code_state()
                source_before = code_state(include_library_declarations=False)
                with mock.patch(__name__+'.run_command', side_effect=emit):
                    sealed = prepare_typecheck_libraries(private)
                self.assertNotEqual(before, sealed)
                self.assertEqual(sealed, code_state())
                self.assertEqual(source_before, code_state(include_library_declarations=False))
                output.write_text('changed declaration')
                self.assertNotEqual(sealed, code_state())
                self.assertEqual(source_before, code_state(include_library_declarations=False))
                config.write_text('{"compilerOptions":{"strict":true}}')
                self.assertNotEqual(source_before, code_state(include_library_declarations=False))

                def mutate(command, log):
                    source.write_text('export const x = 2')
                    return emit(command, log)

                with mock.patch(__name__+'.run_command', side_effect=mutate), self.assertRaises(ValueError):
                    prepare_typecheck_libraries(private)

    def test_changed_candidate_cannot_reuse_successful_receipts(self):
        receipt = {'session': 'local-session', 'binding': {'indexSha256': 'a'*64},
                   'includePhoneSites': False, 'codeStateSha256': 'c'*64,
                   'frontend': {'exitCode': 0, 'outcome': 'passed'},
                   'typecheck': {'exitCode': 0, 'outcome': 'passed'}}
        with mock.patch(__name__+'.code_state', return_value='c'*64):
            with self.assertRaises(ValueError):
                require_check_receipt(receipt, {'indexSha256': 'b'*64}, 'local-session', False)

    def test_failed_typecheck_cannot_supply_donor_receipt(self):
        binding = {'indexSha256': 'a'*64}
        receipt = {'session': 'local-session', 'binding': binding,
                   'includePhoneSites': False, 'codeStateSha256': 'c'*64,
                   'frontend': {'exitCode': 0, 'outcome': 'passed'},
                   'typecheck': {'exitCode': 1, 'outcome': 'passed'}}
        with mock.patch(__name__+'.code_state', return_value='c'*64):
            with self.assertRaises(ValueError):
                require_check_receipt(receipt, binding, 'local-session', False)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--nonphone', type=pathlib.Path)
    parser.add_argument('--output', type=pathlib.Path)
    parser.add_argument('--aggregate-output', type=pathlib.Path)
    parser.add_argument('--require-target', action='store_true')
    parser.add_argument('--self-test', action='store_true')
    args = parser.parse_args()
    if args.self_test:
        result = unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(AggregateGuards))
        raise SystemExit(0 if result.wasSuccessful() else 1)
    if not args.nonphone or not args.output or not args.aggregate_output:
        parser.error('--nonphone, --output and --aggregate-output are required')
    nonphone, output, aggregate = args.nonphone.resolve(), args.output.resolve(), args.aggregate_output.resolve()
    if output == nonphone or output in nonphone.parents or nonphone in output.parents:
        parser.error('Use separate non-phone and local final-review directories')
    # An aggregate destination must never overwrite a candidate, evidence or code input.
    if (aggregate.suffix != '.json' or aggregate.exists()
        or aggregate == nonphone or nonphone in aggregate.parents
        or output in aggregate.parents
        or ROOT/'scripts' in aggregate.parents or ROOT/'artifacts' in aggregate.parents):
        parser.error('Use a new aggregate JSON path outside source, evidence and non-phone inputs')
    review = LocalReview(nonphone, output, aggregate)
    try:
        review.run()
    except (Exception, SystemExit):
        review.result['status'] = 'failed'
        review.result['failureCode'] = (review.phase_name or 'initialization')+'-failed'
        if review.private.is_dir():
            with (review.private/'failure.log').open('w') as log:
                traceback.print_exc(file=log)
        review.write_aggregate()
        raise SystemExit(1)
    review.write_aggregate()
    if args.require_target and not review.result['final']['targetMet']:
        raise SystemExit(2)


if __name__ == '__main__':
    main()
