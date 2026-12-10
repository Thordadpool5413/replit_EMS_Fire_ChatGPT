import {readFileSync} from './directBuildReads';
import assert from 'node:assert/strict';
import type {DirectoryProvider} from '../src/services/providerCatalog';
import {departmentProfile,profileSourceKey,departmentAliases} from '../src/services/departmentIdentity';
import type {ReviewedStateAwardLink} from '../src/data/stateEmsAwardTypes';
import type {FederalGrantArchiveGroup} from '../src/services/retainedFederalGrantArchive';
import type {OpenFemaAfgRow} from '../src/services/openFemaAfgAwards';
type Review=ReviewedStateAwardLink&{awardNumber:string;recipient:string;uei:string;state:string;county:string;city:string;nativeNerisKey:string};
const file=JSON.parse(readFileSync(new URL('./data/reviewed-fema-recipient-links.json',import.meta.url),'utf8')) as {schemaVersion:number;records:Review[]};
assert.equal(file.schemaVersion,1);
assert.equal(new Set(file.records.map(r=>r.recordId)).size,file.records.length);
export function reviewedFemaRecipientLinks(state:string,rows:DirectoryProvider[],originals:readonly OpenFemaAfgRow[],archive:ReadonlyMap<string,FederalGrantArchiveGroup>){
 const result=new Map<string,ReviewedStateAwardLink>();
 for(const r of file.records.filter(x=>x.state===state)){
  const o=originals.find(x=>x.id===r.recordId);
  assert.ok(o&&o.awardNumber===r.awardNumber&&o.vendorName===r.recipient&&o.vendorState===r.state&&o.programName==='Assistance to Firefighters Grants','Reviewed award changed');
  const g=archive.get('https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+r.recordId);
  assert.ok(g&&g.rows.length&&g.rows.every(x=>x.values.recipient_uei===r.uei&&x.recipientCountyFips===r.county&&x.values.recipient_city_name.toUpperCase()===r.city),'Reviewed recipient identity changed');
  const candidates=rows.filter(p=>profileSourceKey(departmentProfile(p.ref))===r.providerKey);
  assert.ok(candidates.length&&candidates.every(p=>p.ref.state===state),'Reviewed provider not in exact directory');
  assert.ok(candidates.some(p=>p.county===r.county&&p.city.toUpperCase()===r.city&&[p.name,...(p.aliases??[])].some(n=>/\bBJW\b|BIGLER\s+JACKSON\s+WOODLAND/i.test(n))),'Reviewed locality or organization differs');
  assert.ok(departmentAliases(state,r.providerKey).includes(r.nativeNerisKey)||candidates.some(p=>profileSourceKey(p.ref)===r.nativeNerisKey),'Reviewed NERIS corroboration missing');
  assert.ok(r.evidenceUrls.length>=2&&r.evidenceUrls.every(u=>u.startsWith('https://')));
  const {recordId,providerKey,providerName,reviewedOn,method,evidenceUrls}=r;
  result.set(recordId,{recordId,providerKey,providerName,reviewedOn,method,evidenceUrls});
 }
 return result;
}
