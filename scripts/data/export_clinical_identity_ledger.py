#!/usr/bin/env python3
"""Instrument the existing build's native identity loop to export read-only route evidence.
This patch is for a disposable Actions checkout, not a production source rewrite."""
from pathlib import Path
import sys

root=Path(__file__).resolve().parents[2]
path=root/'artifacts/ems-territory-intelligence/build/assembleProviders.ts'
text=path.read_text()
marker="  if (state === 'OH') {\n    for (const [code, link] of Object.entries(reviewedOhioAgencyLinks)) {"
addition="""  await publishSnapshot('clinical-routes-' + state + '.json', JSON.stringify(
    [...byAccount.values()].flatMap(members => {
      const canonical = departmentProfile(members[0].ref);
      const target = profileSourceKey(canonical);
      return members.map(({ref, profile}) => ({
        state, sourceKey: profileSourceKey(ref), providerKey: target,
        sourceRef: ref, name: profile.name, city: profile.city ?? null,
        countyFips: profile.countyFips ?? null, sourceUrl: profile.source.url,
      }));
    }),
  ));
"""
if text.count(marker)!=1 or 'clinical-routes-' in text:
    raise SystemExit('Assembly contract changed; no route export performed')
path.write_text(text.replace(marker, addition+marker))
print("Instrumented exact native route ledger in disposable checkout")
