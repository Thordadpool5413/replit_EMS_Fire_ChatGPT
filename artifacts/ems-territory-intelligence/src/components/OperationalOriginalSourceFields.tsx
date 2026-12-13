import React from 'react';
import type {OperationalObservation} from '../services/retainedOperationalEvidence';
import {departmentCountFields,departmentTextFields} from '../services/nerisDepartmentFactsContract';

const native=(v:string|number|null|undefined)=>v==null||v===''?'Not reported':String(v);
const timestamp=(v:number|null)=>v===null?'Not reported':new Date(v).toISOString()+' (epoch ms '+v+')';
function Fields({fields}:{fields:readonly (readonly [string,string|number|null|undefined])[]}){
 return <>{fields.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{native(value)}</dd></React.Fragment>)}</>;
}
export function OperationalOriginalSourceFields({observation:o}:{observation:OperationalObservation}){
 return <details className="min-w-0 break-words" data-operational-record={o.kind+'/'+o.state+'/'+o.nativeId}><summary>Inspect original operational values</summary>
 <dl data-source-grain="operational-source-row">
 <Fields fields={[[o.kind==='nfirs-incidents'?'State FDID':'NERIS department ID',o.nativeId],['Source department state',o.state]]}/>
 {o.kind==='neris-incidents'?<>
 <Fields fields={[[ 'Public report rows',o.row[0]],['First call timestamp',timestamp(o.row[1])],['Last call timestamp',timestamp(o.row[2])]]}/>
 <dd>Rolling public department report rows, not unique incidents, complete annual calls, station activity, response times or clinical outcomes. No individual incident classifications are retained here.</dd>
 </>:o.kind==='neris-departments'?<>
 {Object.entries(departmentCountFields).map(([field,label])=><React.Fragment key={field}><dt>{label} ({field})</dt><dd>{native(o.row.counts[field as keyof typeof o.row.counts])}</dd></React.Fragment>)}
 {Object.entries(departmentTextFields).map(([field,label])=><React.Fragment key={field}><dt>{label} ({field})</dt><dd>{native(o.row.capabilities[field as keyof typeof o.row.capabilities])}</dd></React.Fragment>)}
 <Fields fields={[[ 'Source-reported website',o.row.website],['Department export timestamp',timestamp(o.row.exportDate)]]}/>
 <dd>Source-reported department totals and capabilities, not validated current inventory, individual apparatus, installed monitors, staffing at a station or confirmed operating authority.</dd>
 </>:<>
 <Fields fields={[[ 'Reporting year',o.reportingYear],['Primary incident report rows',o.row[0]],['Rescue and EMS report rows (300 series)',o.row[1]],['Retained archive SHA-256',o.archiveSha256]]}/>
 <dd>NFIRS 2024 primary records (EXP_NO=0); rescue and EMS is the 300-series subset, not an additional total. Participation varies. Not a count of EMS transports, response performance or survival.</dd>
 </>}
 {o.kind!=='nfirs-incidents'?<>
 <Fields fields={[[ 'Retrieved at (UTC)',o.provenance.retrievedAt],['Source modified at (UTC)',o.provenance.sourceModifiedAt],['Retained source shard',o.provenance.shard],['Source shard SHA-256',o.provenance.sha256],['Decoded shard SHA-256',o.provenance.decodedSha256],['Directory edition SHA-256',o.provenance.directorySha256]]}/>
 <dd><a href={o.provenance.referenceUrl} target="_blank" rel="noreferrer" >Official NERIS source</a> · <a href={o.provenance.sourceUrl} target="_blank" rel="noreferrer">Original API layer</a> · <a href={(import.meta.env?.BASE_URL??'/')+o.provenance.shard}>Retained source shard</a></dd>
 </>:<><Fields fields={[[ 'Retained source shard',o.shard]]}/><dd><a href={o.referenceUrl} target="_blank" rel="noreferrer">Official USFA NFIRS source</a> · <a href={(import.meta.env?.BASE_URL??'/')+o.shard}>Retained source shard</a></dd></>}
 <dd className="pr-muted">A source department state and a verified provider route are distinct. Associated counties describe directory relationships, not incident locations or a service area. Do not distribute department counts across stations, municipalities or counties, or add NFIRS to rolling NERIS counts.</dd>
 </dl></details>;
}
