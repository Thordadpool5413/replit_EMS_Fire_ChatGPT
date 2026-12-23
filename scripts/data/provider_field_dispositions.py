"""Build a public field-level index from aggregate audit counts. No record payloads."""
import json
from pathlib import Path

DEST = Path('artifacts/ems-territory-intelligence/src/services/providerFieldDispositions.json')
SOURCE = Path('generated-artifacts/provider-intelligence/unobserved-field-investigation.json')

def dispositions(paths):
    result = {}
    for item in paths:
        key = item['key']
        if key in result or item['occurrences'] != 0:
            raise ValueError('Invalid unobserved field '+key)
        status = item['investigationStatus']
        entry = {'status': status}
        if 'federalTrace' in item:
            trace = item['federalTrace']
            entry['geographic'] = trace['geographicOriginalValueOccurrences']
            assert trace['attachedProviderOccurrences']==0
        if 'checkedInput' in item:
            entry['checked'] = item['checkedInput']['rows']
            assert item['checkedInput']['populatedLeaves']==0
        result[key] = entry
    return result

def validate(paths):
    previous = json.loads(DEST.read_bytes())
    measured = dispositions(paths)
    if previous != measured:
        # Only aggregate field counts are public. Never print source records.
        for key in sorted(previous.keys() | measured.keys()):
            if previous.get(key) != measured.get(key):
                print("Field disposition", key, previous.get(key), "->", measured.get(key))
        raise ValueError('Field availability changed. Run python3 scripts/data/provider_field_dispositions.py after the audit, then rebuild.')

if __name__=='__main__':
    rows=dispositions(json.loads(SOURCE.read_bytes())['paths'])
    DEST.write_text(json.dumps(rows,sort_keys=True,indent=2)+'\n')
