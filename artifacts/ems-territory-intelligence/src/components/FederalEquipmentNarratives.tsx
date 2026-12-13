import React from 'react';
import type {ProviderEquipmentReferenceEntry} from '../services/equipmentSourceRecovery';
import {RecoveredEquipmentReferences} from './RecoveredEquipmentReferences';
import {safeSourceUrl} from '../services/factReviewStore';

export function FederalEquipmentNarratives({entries}:{entries:readonly ProviderEquipmentReferenceEntry[]}){
 if(!entries.length)return null;
 return <section data-testid="federal-equipment-narratives" className="space-y-2 min-w-0 break-words">
  <h4>Equipment references in original federal narratives ({entries.length})</h4>
  <p className="text-xs">Source document research only. The legal recipient, contractor and place of performance do not establish the equipment end user or ownership. Repeated award and transaction descriptions are not additive. No current purchasing opportunity or remaining funds are inferred.</p>
  {entries.map(entry=>{
   const url=safeSourceUrl(entry.source.url);
   return <details key={entry.key} data-equipment-native-record={entry.recordId}><summary>{entry.status} · {entry.source.date} · {entry.reference.mentions.length} mention(s)</summary>
    <p>{entry.title} · {entry.role}</p><p>Original record: {entry.recordId}</p>
    <p>{entry.originalText}</p><RecoveredEquipmentReferences reference={entry.reference}/>
    <p>{entry.source.label}{url&&<> · <a href={url} target="_blank" rel="noreferrer">Original source</a></>}</p>
   </details>;
  })}
 </section>;
}
