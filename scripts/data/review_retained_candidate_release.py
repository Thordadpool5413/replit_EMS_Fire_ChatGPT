#!/usr/bin/env python3
"""Aggregate-only reconciliation of a fully replayed, local review candidate.

No acquisition, source changes, record export, publication, database access or
deployment. The existing complete native release and consumer checks remain
the authority. This audit compares their candidate with the exact current
checked-in snapshot, not just the historical denominator.
"""
import argparse
import collections
import json
import pathlib
import re
import subprocess

from backfill_provider_locations import ROOT, PUBLIC, STATES, digest_file
from build_primary_mapping_release import metric, usable
from primary_recovery_baseline import load_primary_baseline
from run_combined_primary_review import required_profiles
from run_nppes_phone_local_review import METHODS, aggregate_metric, validate_aggregate

TOTAL = 46791
STATES = set(STATES)
DISPOSITIONS = (
    'already_usable_unchanged_location', 'already_usable_changed_location',
    'existing_usable_lost', 'newly_usable_review_candidate',
    'held_qualified_source_conflict', 'held_stale_phone_parent',
    'held_other_release_rule',
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_bytes())


def fixed_population(rows, originals):
    result = {}
    for row in rows:
        key = row['key']
        require(key in originals and key not in result, 'Unknown or duplicate primary identity')
        original = originals[key]
        require(all(row[field] == original[field] for field in
                    ('key', 'name', 'state', 'source', 'sourceDate', 'sourceCounty')),
                'Immutable primary identity changed')
        result[key] = row
    require(result.keys() == originals.keys(), 'Fixed primary membership changed')
    return result


def load_snapshot(directory, originals):
    index_path = directory/'index.json'
    index = read(index_path)
    chunks = index['chunks']
    require(len(chunks) == 51 and {chunk['state'] for chunk in chunks} == STATES,
            'National jurisdiction inventory changed')
    rows = []
    for chunk in chunks:
        require(chunk['file'] == chunk['state']+'.json', 'Location shard path changed')
        path = directory/chunk['file']
        require(digest_file(path) == chunk['sha256'], 'Location shard digest changed')
        shard = read(path)
        require(len(shard) == chunk['count'] and all(r['state'] == chunk['state'] for r in shard),
                'Location shard scope changed')
        rows.extend(shard)
    return fixed_population(rows, originals), digest_file(index_path)


def point(row):
    match = row.get('match') or {}
    return (row['countyFips'], match.get('latitude'), match.get('longitude'))


def classify(key, current, proposed, conflicts, stale):
    before, after = current[key], proposed[key]
    if usable(before):
        if not usable(after):
            return 'existing_usable_lost'
        return ('already_usable_unchanged_location' if point(before) == point(after)
                else 'already_usable_changed_location')
    if usable(after):
        return 'newly_usable_review_candidate'
    if key in conflicts:
        return 'held_qualified_source_conflict'
    if key in stale:
        return 'held_stale_phone_parent'
    return 'held_other_release_rule'


def disposition_counts(keys, dispositions):
    counts = collections.Counter(dispositions[key] for key in keys)
    return {label: counts[label] for label in DISPOSITIONS}


def reconcile(current, proposed, profile_candidates, conflicts, stale):
    """Only complete, non-veto-only original identity candidates enter this union."""
    require(current.keys() == proposed.keys(), 'Compared identity sets differ')
    require(conflicts <= current.keys() and stale <= current.keys(),
            'Unrecognized withheld identity')
    memberships = collections.Counter()
    profiles = {}
    for label, keys in profile_candidates.items():
        require(len(keys) == len(set(keys)) and set(keys) <= current.keys(),
                'Source candidate identity duplicated or not in denominator')
        memberships.update(keys)
        profiles[label] = set(keys)
    dispositions = {key: classify(key, current, proposed, conflicts, stale)
                    for key in current}
    union = set(memberships)
    before_usable = sum(bool(usable(row)) for row in current.values())
    after_usable = sum(bool(usable(row)) for row in proposed.values())
    gains = {key for key, value in dispositions.items() if value == 'newly_usable_review_candidate'}
    losses = {key for key, value in dispositions.items() if value == 'existing_usable_lost'}
    changed = {key for key, value in dispositions.items() if value == 'already_usable_changed_location'}
    require(after_usable - before_usable == len(gains)-len(losses),
            'Net usable mapping arithmetic differs')
    by_state = {}
    for state in sorted(STATES):
        state_keys = {k for k, row in current.items() if row['state'] == state}
        by_state[state] = {
            'originalIdentities': len(state_keys),
            'currentUsable': sum(bool(usable(current[k])) for k in state_keys),
            'candidateUsable': sum(bool(usable(proposed[k])) for k in state_keys),
            'candidateIdentityUnion': len(state_keys & union),
            'newUsable': len(state_keys & gains),
            'lostUsable': len(state_keys & losses),
            'changedExistingLocations': len(state_keys & changed),
        }
    require(sum(v['originalIdentities'] for v in by_state.values()) == len(current),
            'State population does not reconcile')
    return {
        'positiveCandidateObservations': sum(memberships.values()),
        'distinctPositiveCandidateIdentities': len(union),
        'repeatedPositiveCandidateObservations': sum(memberships.values())-len(union),
        'identitiesInMultipleProfiles': sum(n > 1 for n in memberships.values()),
        'positiveCandidateDispositions': disposition_counts(union, dispositions),
        'allIdentityDispositions': disposition_counts(current, dispositions),
        'newUsableIdentities': len(gains),
        'newUsableOutsidePositiveCandidateUnion': len(gains-union),
        'lostUsableIdentities': len(losses),
        'changedExistingUsableLocations': len(changed),
        'netUsableChange': len(gains)-len(losses),
        'byProfile': {label: {'candidateObservations': len(keys),
                              'dispositions': disposition_counts(keys, dispositions)}
                      for label, keys in sorted(profiles.items())},
        'byState': by_state,
    }


def existing_location_review(current, proposed, backend):
    """Compare every formerly usable location to its exact new decision.
    Export only fixed categories and counts, never IDs, addresses or points.
    The original source replay remains the authority; no restoration occurs here.
    """
    require(current.keys()==proposed.keys(), 'Existing location population differs')
    legacy={}
    for r in backend['legacyNerisAudit']:
        require(r['key'] in current and r['key'] not in legacy, 'Invalid legacy audit membership')
        legacy[r['key']]=r
    conflicts={r['key'] for r in backend['qualifiedSourceConflicts']}
    stale={r['key'] for r in backend['stalePhoneDonorsWithheld']}
    selected={r['key'] for r in backend['selected']}
    require((conflicts|stale|selected)<=current.keys(), 'Invalid review membership')
    known_reasons={'native-address-coordinate-disagreement','legacy-point-disagrees-with-native-address','legacy-point-not-in-complete-native-address-evidence'}
    result={k:{'count':0,'byDecision':collections.Counter(),'byLegacyReason':collections.Counter(),'byPriorMethod':collections.Counter(),'byFinalMethod':collections.Counter(),'byState':collections.Counter()} for k in ('lost','changed')}
    def safe_method(row):
        method=(row.get('match') or {}).get('method')
        return method if method in METHODS else 'other_or_unmapped'
    for key,before in current.items():
        if not usable(before):continue
        after=proposed[key]
        if usable(after) and point(before)==point(after):continue
        kind='changed' if usable(after) else 'lost'
        audit=legacy.get(key)
        withdrawn=audit is not None and audit['accepted'] is False
        if withdrawn and key in conflicts:decision='legacy_withdrawn_and_source_conflict'
        elif withdrawn and key in stale:decision='legacy_withdrawn_and_stale_parent'
        elif withdrawn and key in selected:decision='legacy_withdrawn_replacement_selected'
        elif withdrawn:decision='legacy_withdrawn_no_replacement'
        elif key in conflicts:decision='qualified_source_conflict'
        elif key in stale:decision='stale_phone_parent'
        elif key in selected:decision='selected_without_legacy_withdrawal'
        elif after.get('sourceCounty') and after.get('sourceCounty')!=after.get('countyFips'):decision='source_county_disagreement'
        else:decision='other_requires_investigation'
        reason=(audit or {}).get('reason')
        legacy_reason=reason if reason in known_reasons else 'other_retained_reason' if audit else 'no_legacy_audit'
        row=result[kind]
        row['count']+=1
        row['byDecision'][decision]+=1
        row['byLegacyReason'][legacy_reason]+=1
        row['byPriorMethod'][safe_method(before)]+=1
        row['byFinalMethod'][safe_method(after)]+=1
        require(before['state'] in STATES,'Invalid state in existing location review')
        row['byState'][before['state']]+=1
    for row in result.values():
        require(all(sum(value.values())==row['count'] for name,value in row.items() if name!='count'), 'Existing location review does not reconcile')
    return result


def summarize(directory, aggregate_path, output):
    aggregate = validate_aggregate(read(aggregate_path))
    require(aggregate['status'] in ('passed', 'target-not-met'),
            'Complete same-runner release validation did not pass')
    require(all(v == 'passed' for v in aggregate['phaseOutcomes'].values()),
            'Incomplete review phases')
    hashes = aggregate['hashes']
    head = subprocess.check_output(['git','rev-parse','HEAD'], cwd=ROOT, text=True).strip()
    require(re.fullmatch(r'[0-9a-f]{40}', head) is not None and head == hashes['sourceCommit'],
            'Review revision changed')
    _, originals, _ = load_primary_baseline()
    originals = {row['key']:row for row in originals}
    require(len(originals) == TOTAL, 'Original primary denominator changed')
    current, current_hash = load_snapshot(PUBLIC/'locations', originals)
    proposed, proposed_hash = load_snapshot(directory/'candidate', originals)
    require(proposed_hash == hashes['finalIndexSha256'], 'Final candidate digest differs')
    backend_path = directory/'backend-report.json'
    replay_path = directory/'source-replay.json'
    require(digest_file(backend_path) == hashes['finalBackendSha256'] and
            digest_file(replay_path) == hashes['finalSourceReplaySha256'],
            'Final backend or source replay digest differs')
    backend, replay = read(backend_path), read(replay_path)
    current_metric = aggregate_metric(metric(list(current.values())))
    proposed_metric = aggregate_metric(metric(list(proposed.values())))
    require(proposed_metric == aggregate['final'] == backend['after'],
            'Final measured coverage differs from candidate')
    expected = {p[0]:p for p in required_profiles(True)}
    receipts = replay['profiles']
    require(replay['includePhoneSites'] is True and len(receipts) == len(expected) and
            {r['profile'] for r in receipts} == set(expected),
            'Required native profile inventory incomplete')
    positive, excluded = {}, {}
    for receipt in receipts:
        label = receipt['profile']
        path = directory/'raw-reports'/(label+'.json')
        require(receipt['nativeReplay'] == 'passed' and
                receipt['vetoOnly'] == expected[label][6] and
                digest_file(path) == receipt['rawReportSha256'],
                'Native replay source report binding differs')
        rows = read(path)['candidates']
        require(len(rows) == receipt['candidateCount'], 'Native candidate count differs')
        if receipt['vetoOnly']:
            excluded[label] = len(rows)
        else:
            positive[label] = [r['key'] for r in rows]
    counts = reconcile(current, proposed, positive,
                       {r['key'] for r in backend['qualifiedSourceConflicts']},
                       {r['key'] for r in backend['stalePhoneDonorsWithheld']})
    require(counts['netUsableChange'] == proposed_metric['usableMapped']-current_metric['usableMapped'],
            'Aggregate and actual snapshot coverage differ')
    require(sum(counts['positiveCandidateDispositions'].values()) ==
            counts['distinctPositiveCandidateIdentities'], 'Candidate union does not reconcile')
    existing=existing_location_review(current,proposed,backend)
    require(existing['lost']['count']==counts['lostUsableIdentities'] and existing['changed']['count']==counts['changedExistingUsableLocations'], 'Existing location review totals differ')
    result = {
        'schemaVersion': 1,
        'scope': 'same-runner-retained-candidate-review',
        'sourceCommit': head,
        'currentIndexSha256': current_hash,
        'candidateIndexSha256': proposed_hash,
        'candidateBackendSha256': hashes['finalBackendSha256'],
        'sourceReplaySha256': hashes['finalSourceReplaySha256'],
        'consumerChecksSha256': hashes['finalChecksSha256'],
        'current': current_metric,
        'candidate': proposed_metric,
        'nativeProfilesReplayed': len(receipts),
        'vetoOnlyProfileCandidateObservations': excluded,
        'counts': counts,
        'existingLocationReview': existing,
        'actualCandidateFrontendAndTypecheckPassed': True,
        'productionCertified': False,
        'containsProviderRecords': False,
        'publicationEligible': False,
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, sort_keys=True, indent=2)+'\n')
    # Only fixed source labels, state codes, numeric counts, flags and digests.
    print(json.dumps(result, sort_keys=True), flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--input', type=pathlib.Path, required=True)
    p.add_argument('--aggregate', type=pathlib.Path, required=True)
    p.add_argument('--output', type=pathlib.Path, required=True)
    a = p.parse_args()
    root = (ROOT/'generated-artifacts').resolve()
    require(all(root in path.resolve().parents for path in (a.input,a.aggregate,a.output)),
            'Review paths must remain local')
    try:
        summarize(a.input.resolve(), a.aggregate.resolve(), a.output.resolve())
    except Exception:
        # Do not export exception details, file contents or identity records.
        print('Retained candidate aggregate verification failed', flush=True)
        raise SystemExit(1)


if __name__ == '__main__':
    main()
