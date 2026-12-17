import React from 'react';
import {coverageLabels,evidenceCategories,type Coverage,type EvidenceCategory} from '../services/departmentCoverage';

export function DirectoryEvidenceFilter({value,onChange,counts,selectOnly=false}:{value:EvidenceCategory|'';onChange:(value:EvidenceCategory|'')=>void;counts?:Coverage;selectOnly?:boolean}){
  return <label className="dd-unassigned">Evidence category <select aria-label="Filter departments by mapped evidence" value={value} onChange={e=>onChange(e.target.value as EvidenceCategory|'')}>
    <option value="">{selectOnly||counts?'Select evidence category':'All provider records'}</option>
    {evidenceCategories.map(key=><option key={key} value={key}>{coverageLabels[key]}{counts&&counts[key]!==undefined?' ('+counts[key].toLocaleString()+')':''}</option>)}
  </select></label>;
}

