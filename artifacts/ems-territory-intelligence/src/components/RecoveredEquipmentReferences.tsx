import React from 'react';
import type {RetainedEquipmentReferences} from '../services/equipmentSourceRecovery';
export function RecoveredEquipmentReferences({reference}:{reference:RetainedEquipmentReferences}){
 return <section className="pr-muted" data-testid="retained-equipment-references" aria-label="Recovered equipment references"><strong>Equipment text references</strong>
 <p>Source field: {reference.sourceField}. These are original text mentions, not confirmed equipment inventory, delivery or purchasing authority.</p>
 <ul>{reference.mentions.map(m=><li key={m.start+'-'+m.end}>{m.family==='aed'?'AED':m.family==='monitor'?'Cardiac monitor':m.family==='cpr'?'Mechanical CPR':'Ventilator'} · “{m.matchedText}”{m.manufacturer?' · Model-associated manufacturer: '+m.manufacturer:''}{m.model?' · '+m.model:''}{m.quantity!==undefined?' · Literal count in source text: '+m.quantity:''} · {m.context}</li>)}</ul>
 </section>;
}
