/** Source-grain operational observations from the existing retained editions. */
import {NERIS_INCIDENT_LAYER,NERIS_INCIDENT_REFERENCE,validIncidentRow,type NerisIncidentRow} from './nerisIncidentContract';
import {NERIS_DEPARTMENT_LAYER,NERIS_DEPARTMENT_REFERENCE,departmentCountFields,departmentTextFields,parseDepartmentFacts,type DepartmentFactsRow} from './nerisDepartmentFactsContract';

type Edition={sourceUrl:string;referenceUrl:string;retrievedAt:string;sourceModifiedAt:string};
type Descriptor={file:string;sha256:string;decodedSha256:string;directorySha256:string};
type Provenance=Edition&{shard:string;sha256:string;decodedSha256:string;directorySha256:string};
export type NfirsRow=[primaryReports:number,rescueEmsReports:number];
export const NFIRS_REFERENCE='https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8';
export const NFIRS_LAYER='https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/NFIRS_PDR_Light_Service_2024/FeatureServer/0';
export type OperationalObservation=
 |{kind:'neris-incidents';state:string;nativeId:string;row:NerisIncidentRow;provenance:Provenance}
 |{kind:'neris-departments';state:string;nativeId:string;row:DepartmentFactsRow;provenance:Provenance}
 |{kind:'nfirs-incidents';state:string;nativeId:string;row:NfirsRow;reportingYear:2024;sourceUrl:string;referenceUrl:string;shard:string;archiveSha256:string};
function provenance(folder:string,state:string,edition:Edition,d:Descriptor):Provenance{
 if(!/^[A-Z]{2}$/.test(state)||!new RegExp('^'+state+'-[a-f0-9]{12}[.]json[.]gz$').test(d.file)||![d.sha256,d.decodedSha256,d.directorySha256].every(v=>/^[a-f0-9]{64}$/.test(v))||![edition.retrievedAt,edition.sourceModifiedAt].every(v=>typeof v==='string'&&Number.isFinite(Date.parse(v))))throw Error('Invalid retained operational edition');
 return {sourceUrl:edition.sourceUrl,referenceUrl:edition.referenceUrl,retrievedAt:edition.retrievedAt,sourceModifiedAt:edition.sourceModifiedAt,shard:'registry/'+folder+'/'+d.file,sha256:d.sha256,decodedSha256:d.decodedSha256,directorySha256:d.directorySha256};
}
export function retainedNerisObservation(kind:'neris-incidents'|'neris-departments',state:string,nativeId:string,raw:unknown,edition:Edition,d:Descriptor):OperationalObservation{
 if(!/^FD\d{8}$/.test(nativeId))throw Error('Invalid native department ID');
 if(kind==='neris-incidents'){
  if(edition.sourceUrl!==NERIS_INCIDENT_LAYER||edition.referenceUrl!==NERIS_INCIDENT_REFERENCE||!validIncidentRow(raw))throw Error('Invalid retained incident observation');
  return {kind,state,nativeId,row:raw,provenance:provenance('neris-incidents',state,edition,d)};
 }
 const row=raw as DepartmentFactsRow;
 if(edition.sourceUrl!==NERIS_DEPARTMENT_LAYER||edition.referenceUrl!==NERIS_DEPARTMENT_REFERENCE||!row||!row.counts||!row.capabilities||Object.keys(row.counts).some(k=>!Object.hasOwn(departmentCountFields,k))||Object.keys(row.capabilities).some(k=>!Object.hasOwn(departmentTextFields,k)))throw Error('Invalid retained department observation');
 const checked=parseDepartmentFacts({neris_id:nativeId,state,...row.counts,...row.capabilities,website:row.website,export_date:row.exportDate},state).row;
 // Validate the retained representation without filling missing fields.
 for(const [k,v] of Object.entries(row.counts))if(checked.counts[k as keyof typeof checked.counts]!==v)throw Error('Invalid retained department count');
 for(const [k,v] of Object.entries(row.capabilities))if(checked.capabilities[k as keyof typeof checked.capabilities]!==v)throw Error('Invalid retained department capability');
 if(checked.website!==row.website)throw Error('Invalid retained department website');
 return {kind,state,nativeId,row,provenance:provenance('neris-department-facts',state,edition,d)};
}
export function retainedNfirsObservation(state:string,nativeId:string,row:NfirsRow,archiveSha256:string):OperationalObservation{
 if(!/^[A-Z]{2}$/.test(state)||!/^[A-Z0-9]{5}$/.test(nativeId)||!Array.isArray(row)||row.length!==2||!row.every(Number.isSafeInteger)||row[0]<=0||row[1]<0||row[1]>row[0]||!/^[a-f0-9]{64}$/.test(archiveSha256))throw Error('Invalid retained NFIRS source row');
 return {kind:'nfirs-incidents',state,nativeId,row,reportingYear:2024,sourceUrl:NFIRS_LAYER,referenceUrl:NFIRS_REFERENCE,shard:'data/providers/nfirs-'+state+'.json',archiveSha256};
}
