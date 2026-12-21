import React from 'react';
import {reviewLabels,reviewKeys,type ReviewCount} from '../services/serviceReviewEvidence';
import {CLINICAL_SERVICE_LEVELS,TRANSPORT_SERVICE_LEVELS} from '../services/providerServiceClassification';
import {DEFAULT_DIRECTORY_SERVICE_FILTER,type DirectoryServiceFilter} from '../services/providerCatalog';
export const serviceContextLabels:Record<DirectoryServiceFilter['context'],string>={
  'all': 'All records',
  'fire-only': 'Fire organization only',
  'ems-only': 'EMS organization only',
  'community': 'Community paramedicine',
  'combined': 'Combined Fire/EMS directory',
  'fire-medical': 'Fire with reported medical service',
  'unreported': 'No recognized designation',
  'no-medical': 'No medical service reported',
  'conflicting': 'Conflicting medical scope',
};
export function DirectoryServiceFilters({value,onChange}:{value:DirectoryServiceFilter;onChange:(value:DirectoryServiceFilter)=>void}){
 return <div className="grid gap-2 sm:grid-cols-3 min-w-0 p-2" aria-label="Reported provider service filters">
  <label className="text-sm">Clinical service<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" aria-label="Directory clinical service" value={value.clinical} onChange={e=>onChange({...value,clinical:e.target.value})}><option value="all">All levels</option><option value="unknown">Level not reported</option>{CLINICAL_SERVICE_LEVELS.map(level=><option key={level} value={level}>{level}</option>)}</select></label>
  <label className="text-sm">Transport capability<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" aria-label="Directory transport capability" value={value.transport} onChange={e=>onChange({...value,transport:e.target.value})}><option value="all">All transport statuses</option><option value="unknown">Transport not reported</option>{TRANSPORT_SERVICE_LEVELS.map(level=><option key={level} value={level}>{level}</option>)}</select></label>
  <label className="text-sm">Organization / evidence<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" aria-label="Directory service evidence" value={value.context} onChange={e=>onChange({...value,context:e.target.value as DirectoryServiceFilter['context']})}>{Object.entries(serviceContextLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <label className="text-sm sm:col-span-3">Service evidence to verify
   <select className="block min-h-11 w-full min-w-0 border rounded p-2 bg-transparent text-base" aria-label="Directory follow-up evidence" value={value.review??''}
    onChange={e=>onChange({...value,review:e.target.value?e.target.value as keyof ReviewCount:undefined})}>
    <option value="">All evidence</option>
    {reviewKeys.map(key=><option key={key} value={key}>{reviewLabels[key]}</option>)}
   </select>
  </label>
  <button type="button"  className="workspace-button min-h-11 sm:col-span-3" onClick={()=>onChange(DEFAULT_DIRECTORY_SERVICE_FILTER)}>Clear service filters</button>
 </div>;
}
