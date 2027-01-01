"""Reconcile the public catalog and show where a dedicated workflow was traced.

Run after the web build. Only field names and aggregates leave this program.
Consumer annotations are a conservative manual review of the named adapters.
An absent annotation is an open question, never evidence that no UI uses a value.
"""
import argparse
import csv
import json
import sys
from collections import Counter
from pathlib import Path

# Keep annotations scoped to explicit reads in providerVisitPlan, providerCallPrep
# and sourceFields. Individual records still have identity and evidence gates.
reads = {
    'equipment': {
        'Visit planning': """
            acquiredOn approvedOn brand category deployment details lastPurchasedOn
            manufacturer model owner paidOn serviceEnds source.date source.label source.url
            status warrantyEnds assetContext.events[].kind assetContext.events[].date
            assetContext.events[].note assetContext.capitalProject.eventOn
            assetContext.capitalProject.incumbentManufacturer assetContext.capitalProject.incumbentModel
            assetContext.capitalProject.limitation assetContext.capitalProject.plannedFiscalYear
            assetContext.capitalProject.purpose assetContext.capitalProject.relationship
            assetContext.capitalProject.sourceRecordId assetContext.capitalProject.stage
        """,
        'Equipment and purchasing register': """
            quantity assetContext.allocations[].label assetContext.allocations[].kind
            assetContext.capitalProject.authority
        """,
    },
    'procurement': {
        'Purchase history': """
            amount amountBasis details eventDate source.date source.label source.url status supplier title
        """
    },
    'quality': {
        'Outcome register or call preparation': """
            clinicalObservation.cohort clinicalObservation.denominator clinicalObservation.kind
            clinicalObservation.numerator clinicalObservation.reporter clinicalObservation.scope
            context format label reportingPeriod source.date source.label source.url
        """
    },
    'medical-oversight': {
        'Appointment review': 'id person.name reportedEffectiveOn role scope'
    },
    'operations': {
        'Service and fleet register': 'reportedComparison reportingPeriod label value'
    },
    'funding': {
        'Award register': 'status title recipient awardCode awardedOn amount'
    },
}
reviewed = {group + ':' + field: dest for group, areas in reads.items()
            for dest, fields in areas.items() for field in fields.split()}


def reconcile(root):
    national = json.loads((root / 'field-lineage-national.json').read_text())
    groups = national['groups']
    fields = {g['id'] + ':' + key: g['consumer'] for g in groups for key in g['fields']}
    assert len(fields) == sum(len(g['fields']) for g in groups)
    profile_count = 0
    counts, profiles, unmapped = Counter(), Counter(), Counter()
    states = set()
    for path in sorted(root.glob('field-lineage-??.json')):
        shard = json.loads(path.read_text())
        state = shard['state']
        assert state not in states and path.stem.endswith('-' + state)
        states.add(state)
        providers = shard['providers']
        assert len(providers) == shard['summary']['profiles']
        profile_count += len(providers)
        for row in providers.values():
            counts.update(row['mapped'])
            profiles.update(row['mapped'].keys())
            unmapped.update(row['unmapped'])
    assert len(states) == 51 and profile_count == national['national']['profiles']
    assert dict(counts) == national['national']['mapped'] and set(counts) <= set(fields)
    assert dict(unmapped) == national['national']['unmapped'] and not unmapped
    output = csv.writer(sys.stdout, lineterminator='\n')
    output.writerow(['Field', 'Provider routes', 'Values', 'Declared display', 'Additional review'])
    for key, consumer in sorted(fields.items()):
        generic = consumer == 'src/components/profile/ProviderFieldLineage.tsx'
        display = 'General viewer' if generic else 'Dedicated destination'
        trace = 'No values' if not counts[key] else reviewed.get(
            key, 'Trace needed' if generic else 'Declared only')
        output.writerow([key, profiles[key], counts[key], display, trace])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--catalog', type=Path,
                        default=Path('artifacts/ems-territory-intelligence/dist/public/data/providers'))
    reconcile(parser.parse_args().catalog)
