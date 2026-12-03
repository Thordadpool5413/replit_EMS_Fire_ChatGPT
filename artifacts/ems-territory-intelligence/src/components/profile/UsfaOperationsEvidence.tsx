import React from 'react';
import type {loadUsfaProfileOperations} from '../../services/usfaProfileOperations';
import {ProviderSourceLink} from './ProviderEquipmentFunding';
type Operations=Awaited<ReturnType<typeof loadUsfaProfileOperations>>;
export function UsfaOperationsEvidence({data}:{data?:Operations}){
 if(!data)return null;
 return <section className="pr-panel pr-reported" aria-label="USFA registry figures">
  <h3>USFA registry figures</h3>
  <p className="pr-muted">Archived registry retrieved {data.retrievedAt}. Counts reflect the source listing, not independently verified current staffing or inventory.</p>
  {data.departmentType&&<p>Department type · {data.departmentType}</p>}
  <dl className="pr-metrics">{data.metrics.map(({label,value})=><div key={label}><dt>{label}</dt><dd>{value.toLocaleString('en-US')}</dd></div>)}</dl>
  <ProviderSourceLink source={{label:'USFA Fire Department Registry',date:data.retrievedAt,url:'https://apps.usfa.fema.gov/registry/download'}}/>
 </section>;
}
