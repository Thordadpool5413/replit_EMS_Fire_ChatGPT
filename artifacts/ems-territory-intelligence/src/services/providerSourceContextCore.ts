import {rosterIdentity} from './rosterOperatingNames';
/** Canonical, public-only context for already projected source rows. No acquisition or identity matching here. */
export type Scalar=string|number|boolean;
export type FieldValue={field:string;path:string;value:Scalar};
export type FieldGroup={id:string;category:string;subject:string;storage:string;rows:FieldValue[][]};
export type Projection={groups:FieldGroup[];counts:{mapped:Record<string,number>;unmapped:Record<string,number>}};
export type ProviderRef={state:string;source:'registry'|'neris'|'state-ems'|'regional-ems';id:string};
export type Scope='provider'|'billing-organization'|'physician'|'station'|'geography'|'source-edition'|'unresolved';
export type Kind='observation'|'summary'|'metadata';
export type SourceObservation={groupId:string;category:string;subject:string;scope:Scope;kind:Kind;sourceRecordId:string;associationId:string;observationId:string;revisionId:string;identityBasis:'native'|'content';source:{label:string;date:string;url:string};fields:FieldValue[];detail:string;limitation:string;question:string};
import {usfaOperationsLabels,usfaOperationsSourceUrl} from './usfaProfileOperations';
import {archivedContactRegistryUrl} from './professionalContacts';
import {cooperativeOptions,cooperativeText} from './cooperativePurchasing';
import {commercialActionsForQualifications,commercialActionText} from './commercialTerritoryPlanning';
import {authorityLinkText,type AuthorityLink} from './procurementAuthorityInventory';
import {lifecycleText,type PurchasingLifecycle} from './purchasingLifecycleResolution';
import type {Qualification} from './opportunityQualification';
import {commercialPartyText,type CommercialParty} from './commercialPartyEvidence';
import {productAccountPlans,productAccountText,type ProductAccountEvidence} from './productAccountQualification';
import {researchCandidateSummary,researchLimitation,type ResearchCandidate} from './providerResearchCandidates';
import type {ProviderServiceClassification} from './providerServiceClassification';
export type SourceContext={callPrep?:import('./providerCallPrep').ProviderCallPlan;directoryChecks?:import('./providerVerification').DirectoryChecks;billingReview?:SourceObservation[];serviceClassification?:ProviderServiceClassification;researchCandidates?:ResearchCandidate[];productAccountEvidence?:ProductAccountEvidence[];commercialParties?:CommercialParty[];procurementAuthorities?:AuthorityLink[];purchasingLifecycle?:PurchasingLifecycle[];commercialQualification?:Qualification[];provider:{ref:ProviderRef;key:string;route:string};groups:FieldGroup[];observations:SourceObservation[];preparation:SourceObservation[];unavailable:string[];counts:{mapped:Record<string,number>;unmapped:Record<string,number>}};

// Synchronous, browser-compatible SHA-256 for deterministic content IDs; not for authentication.
const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
const rot=(x:number,n:number)=>(x>>>n)|(x<<(32-n));
export function sha256(text:string){
 const bytes=new TextEncoder().encode(text), padded=new Uint8Array(Math.ceil((bytes.length+9)/64)*64);padded.set(bytes);padded[bytes.length]=128;
 const view=new DataView(padded.buffer);view.setUint32(padded.length-8,Math.floor(bytes.length/0x20000000));view.setUint32(padded.length-4,(bytes.length*8)>>>0);
 const h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64);
 for(let off=0;off<padded.length;off+=64){for(let i=0;i<16;i++)w[i]=view.getUint32(off+4*i);for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=(w[i-16]+(rot(a,7)^rot(a,18)^(a>>>3))+w[i-7]+(rot(b,17)^rot(b,19)^(b>>>10)))>>>0;}
  let [a,b,c,d,e,f,g,z]=h;for(let i=0;i<64;i++){const t1=(z+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K[i]+w[i])>>>0,t2=((rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c)))>>>0;z=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}[a,b,c,d,e,f,g,z].forEach((v,i)=>h[i]=(h[i]+v)>>>0);
 }return h.map(n=>n.toString(16).padStart(8,'0')).join('');
}
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const typed=(v:Scalar)=>[typeof v,v];
export function canonicalFields(fields:readonly FieldValue[]){
 // Compute the exact serialized sort key once per field, including type and path.
 // Never cache across calls: the independent delivery audit must see edits.
 const keyed=fields.map(v=>{
  const tuple=[v.field,v.path,...typed(v.value)];
  return {key:JSON.stringify(tuple),tuple};
 });
 return keyed.sort((a,b)=>cmp(a.key,b.key)).map(entry=>entry.tuple);
}
export function normalizedSourceKey(key:string){
 if(/^FDID:[A-Z]{2}:[-A-Za-z0-9]+$/.test(key))return key.toUpperCase();
 if(/^NERIS:[-A-Za-z0-9]+$/.test(key))return key.toUpperCase();
 return key;
}
export function routeKey(ref:ProviderRef){return ref.state+'/'+ref.source+'/'+ref.id;}
export function sameProvider(a:ProviderRef,b:ProviderRef){
 if(a.state!==b.state||a.source!==b.source)return false;
 if(a.id===b.id)return true;
 return a.source==='registry'&&a.id.startsWith('usfa:'+a.state+':')&&b.id.startsWith('usfa:'+b.state+':')&&normalizedSourceKey(a.id.replace(/^usfa:/,'FDID:'))===normalizedSourceKey(b.id.replace(/^usfa:/,'FDID:'));
}
export function uniqueProvider<T extends {ref:ProviderRef}>(rows:readonly T[],ref:ProviderRef){const found=rows.filter(r=>sameProvider(r.ref,ref));if(found.length!==1)throw Error('No unique canonical provider directory match');return found[0].ref;}
export function publicSourceUrl(value:string){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:undefined;}catch{return undefined;}}
const get=(row:FieldValue[],...names:string[])=>{for(const n of names){const v=row.find(f=>f.field===n&&f.value!==''&&f.value!==undefined);if(v)return String(v.value);}return '';};
const kinds=(g:FieldGroup):Kind=>g.id.startsWith('fact-')?'summary':['brief-status','evidence-identity','payment-identity','award-edition','public-assistance-edition','state-ems-edition'].includes(g.id)?'metadata':'observation';
const isArchivedContactGroup=(id:string)=>id==='operating-contacts'||id==='billing-contacts';
function archivedContactLocator(g:FieldGroup,fields:FieldValue[]){
 if(!isArchivedContactGroup(g.id))return undefined;
 const key=get(fields,'key'),url=archivedContactRegistryUrl(key,get(fields,'state'),get(fields,'label'));
 const billing=g.id==='billing-contacts';
 if(!url||get(fields,'sourceUrl')!==url||!get(fields,'date')||fields.find(f=>f.field==='billingOnly')?.value!==billing||billing&&!key.startsWith('NPI:'))return undefined;
 return {key,url};
}
function scope(g:FieldGroup,fields:FieldValue[]):Scope{
 if(isArchivedContactGroup(g.id))return archivedContactLocator(g,fields)?g.id==='billing-contacts'?'billing-organization':'provider':'unresolved';
 if(g.id==='reviewed-provider-geography')return 'geography';
 if(g.id.startsWith('physician-'))return 'physician';
 const explicit=get(fields,'clinicalObservation.scope');
 if(explicit){if(/physician|individual|group/i.test(explicit))return 'physician';if(/county|state|regional|national|system|geograph/i.test(explicit))return 'geography';if(/^(agency|provider|department)$/i.test(explicit))return 'provider';if(/billing/i.test(explicit))return 'billing-organization';return 'unresolved';}
 if(['award-edition','public-assistance-edition','state-ems-edition','brief-status'].includes(g.id))return 'source-edition';
 if(g.id==='secondary-practice-details'){
  const relationship=get(fields,'relationship');
  if(relationship==='linked_operating_identity')return 'geography';
  if(relationship==='linked_billing_identity')return 'billing-organization';
  return 'unresolved';
 }
 if(['billing-link','billing-contacts','medicare','medicaid','payment-identity','official-enrollments','wa-rate-owner','wa-contractor','billing','billingDenials','payerMix'].includes(g.id))return 'billing-organization';
 if(g.category==='stations')return 'station';
 if(g.id==='service-areas')return 'geography';
 if(g.id.startsWith('fact-')||g.id==='evidence-identity')return 'unresolved';
 return 'provider';
}
// Recognize only the exact retained operational source families and their existing
// registered observation groups; a generic operations metric is not NERIS or NFIRS.
function operationalSource(g:Pick<FieldGroup,'id'>,fields:FieldValue[]){
 const label=get(fields,'source.label'),url=get(fields,'source.url');
 if(g.id==='usfa-native-metrics'&&label==='USFA National Fire Department Registry'&&url===usfaOperationsSourceUrl&&/^FDID:[A-Z]{2}:[A-Za-z0-9]{5}$/.test(get(fields,'registryKey'))&&/^\d{4}-\d{2}-\d{2}$/.test(get(fields,'source.date')))return 'usfa-registry';
 if(['operations','nfirs-native-metrics'].includes(g.id)&&/^USFA NFIRS Public Data Release Lite · FDID [A-Z]{2}:[A-Za-z0-9]{5}$/.test(label)&&url==='https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8')return 'nfirs';
 if(['operations','neris-native-metrics'].includes(g.id)&&/^NERIS Public Incident Basics · FD\d{8}$/.test(label)&&url==='https://hub.arcgis.com/datasets/241c7985c3b14da39ae67d2925a677e0_0/about')return 'neris-incidents';
 const match=/^NERIS department directory · (FD\d{8})$/.exec(label);
 if(['operations','service-capabilities'].includes(g.id)&&match&&url.startsWith('https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0/query?')){
  try{if(new URL(url).searchParams.get('where')==="neris_id = '"+match[1]+"'")return 'neris-departments';}catch{/* Unknown source locator: no operational use inferred. */}
 }
 return undefined;
}
export type OperationalDimension='fleet'|'staffing'|'services'|'activity'|'stations';
const operationalDimensions:readonly OperationalDimension[]=['fleet','staffing','services','activity','stations'];
function operationalDimensionFor(groupId:string,scope:Scope,fields:FieldValue[]):OperationalDimension|undefined{
 if(scope!=='provider')return;
 const family=operationalSource({id:groupId},fields);
 const label=get(fields,'label');
 const value=fields.find(f=>f.field==='value')?.value;
 const count=typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
 if(family==='nfirs'&&count&&['NFIRS primary incident reports','NFIRS rescue and EMS incident reports'].includes(label))return 'activity';
 if(family==='neris-incidents'&&count&&label==='NERIS public incident report rows')return 'activity';
 if(family==='usfa-registry'&&count){
  if(label==='Fire stations')return 'stations';
  if(usfaOperationsLabels.some((v,i)=>i>0&&v===label))return 'staffing';
 }
 if(family!=='neris-departments')return;
 if(count&&label==='NERIS registered units (all types)')return 'fleet';
 if(count&&label==='NERIS reported stations')return 'stations';
 if(count&&/^(Full-time|Part-time|Volunteer) (EMS-only personnel|firefighters|civilian personnel)$/.test(label))return 'staffing';
 if(typeof value==='string'&&value.trim()&&['NERIS reported EMS capabilities','NERIS reported fire capabilities'].includes(label))return 'services';
 return undefined;
}
/** Use only canonical, source-scoped observations. Missing values never become zero. */
export function operationalDimension(o:SourceObservation):OperationalDimension|undefined{
 return o.kind==='observation'?operationalDimensionFor(o.groupId,o.scope,o.fields):undefined;
}
/** Deduplicate only identical operational projections for working preparation, not the retained source ledger. */
export function operationalPreparationKey(o:SourceObservation):string|undefined{
 return operationalDimension(o)?'operational:'+JSON.stringify(canonicalFields(o.fields)):undefined;
}
function qualification(g:FieldGroup,s:Scope,fields:FieldValue[]){
 if(g.id==='neris-department-native')return 'Retained, dated NERIS department record. Counts and service strings are source-reported; no current staffing, individual station activity, equipment ownership, transport authorization or clinical result inferred. Missing fields are unreported, not zero.';
 if(isArchivedContactGroup(g.id)){
  if(!archivedContactLocator(g,fields))return 'Unverified archived contact source locator or relationship scope; do not attribute the contact.';
  const basis=s==='billing-organization'?'Retained billing organization contact only; not a verified operating agency contact.':'Retained operating organization directory contact.';
  return basis+' Registry reference may reflect a later edition. The archived date identifies the retained observation. Confirm current contact details and roles; no purchasing delegation or current employment inferred.';
 }
 if(get(fields,'federalGrantDetail.reviewedPurchase.opportunityDisposition')==='exclude-grant-from-medical-pipeline')return 'Independently documented nonmedical grant purchase and reported payment. Do not qualify this grant as a medical opportunity or assume physical delivery or grant closeout.';
 if(get(fields,'federalGrantArchive.awardNumber'))return 'Dated original FY2025 federal grant transactions, not complete history. Legal recipient, signed obligation and cumulative outlay are separate evidence. No current inventory, unspent funds, or buying intent inferred.';
 if(get(fields,'federalGrantDetail.id'))return 'Exact federal grant and original FEMA observation. Award and account obligations/outlays are distinct. The named legal recipient and parent do not establish equipment purchase, delivery, remaining funds or future buying intent.';
 if(get(fields,'federalAwardDetail.id'))return 'Exact retained federal contract detail for an already associated legal contractor. Recipient address is not place of performance; no end-user purchase, current installed fleet, available funding or qualified opportunity inferred.';
 if(g.id==='equipment'&&get(fields,'assetContext.capitalProject.intendedApparatus'))return 'Dated project evidence; intended apparatus: '+get(fields,'assetContext.capitalProject.intendedApparatus')+'. This is not confirmed allocation, installation, current inventory, payment or open competition. Quantity basis: '+get(fields,'assetContext.quantityBasis')+'. Verify subsequent delivery and asset records.';
 if(g.id==='equipment'&&get(fields,'assetContext.scope'))return 'Dated asset observation; reported scope: '+get(fields,'assetContext.scope')+'. Quantity basis: '+get(fields,'assetContext.quantityBasis')+'. Public-access, municipal, lease, maintenance and response-fleet observations must not be combined or treated as current inventory. Documented replacement proposals and authorizations are historical events; verify subsequent procurement, delivery, closure and current need. No replacement date or current ownership inferred.';
 if(g.id==='municipal-purchasing-source')return 'Original historical municipal research observation; '+get(fields,'limitations')+' Retained prior review: '+get(fields,'hold')+' The original transaction reference and existing project ID are distinct; do not count this contextual row as a second event, installed inventory, expenditure, or opportunity.';
 if(g.id==='equipment-document-references')return 'Exact document text reference; '+(get(fields,'role')==='contract-recipient'?'contract recipient is not necessarily the equipment end user. ':'')+'A literal quantity is not installed stock. Contract periods are not device warranty or replacement dates. Do not infer delivery, ownership, purchase intent or combine quantities across records.';
 if(g.id==='reviewed-provider-geography')return 'Research candidate pending reconciliation. Not an assigned provider county, headquarters, station, service area, or current operating status. '+get(fields,'limitations');
 if(g.id==='wa-contractor')return 'Reported contractor relationship. These are the rate-setting organization\'s rates, not the contractor\'s own rates or reimbursement.';
 if(g.id==='wa-rate-owner')return 'Published rate schedule, not actual payment or reimbursement.';
 if(g.id==='secondary-practice-details'){
  const relation=s==='geography'?'Operating provider relationship established.':s==='billing-organization'?'Billing organization relationship established.':'Provider relationship unresolved.';
  const county=get(fields,'county');
  const placement=/^\d{5}$/.test(county)?'Source address county FIPS '+county+' recorded in reconciliation; not a headquarters or service-area assignment.':'Source address county unresolved; do not substitute provider headquarters or service county.';
  return 'NPPES reported secondary practice address. '+relation+' '+placement+' Not a verified station or operating service territory.';
 }
 if(s==='physician')return 'Physician or source-reported group measures, not agency clinical outcomes or agency billing.';
 if(g.id==='medicaid')return 'Published Medicaid transport and mileage claim lines and paid cents for the named billing NPI and reporting year. Small cells suppressed; not unique transports, agency revenue, denial rates or purchasing funds.';
 if(s==='billing-organization')return 'Billing organization or source-reported billing scope, not operating-agency clinical outcomes, revenue or reimbursement beyond the reported measure.';
 if(g.id==='historical-station-identity-only')return 'Historical identity-only source observation; no publishable positive operational measures or station phone. Zero, missing and negative source values remain distinct. Not current fleet, staffing, installed equipment, ownership, service area or purchasing authority.';
 if(s==='station')return 'Reported station or directory information; historical records do not establish current staffing, fleet or service territory.';
 if(s==='source-edition'||s==='geography')return 'Source edition or geographic context. Do not attribute aggregate figures to the provider.';
 if(s==='unresolved')return 'Formatted or unresolved scope. Use original evidence before attributing a claim.';
 if(g.category==='equipment'||g.category==='procurement'||g.category==='funding')return 'Source-reported event or status only. Proposal, authorization, award, purchase, payment, delivery and current installed inventory are distinct. No buying intent inferred.';
 if(g.category==='people')return 'Reported contact or relationship only; current tenure and purchasing authority require confirmation.';
 const operational=s==='provider'?operationalSource(g,fields):undefined;
 if(operational==='usfa-registry')return 'Dated USFA registry department-level count; not current staffing, active stations, equipment deployment, service level or operating authority. Confirm the current observation independently.';
 if(operational==='nfirs')return 'CY2024 submitted NFIRS primary reports; rescue/EMS (300 series) is a subset, not an additional total. Participation varies. Not complete calls, transports, station activity, response time, or a comparable NERIS trend.';
 if(operational==='neris-incidents')return 'Rolling NERIS department report rows, not unique incidents, complete annual calls, response times, station activity, clinical outcomes or a comparable NFIRS trend. Verify the reported interval and reporting completeness.';
 if(operational==='neris-departments')return 'Source-reported department snapshot and capabilities. Counts are not individual apparatus, installed equipment or station staffing. Do not infer current inventory, operating authority, service area or buying intent.';
 return g.subject+'. Verify reporting period, subject and current applicability before use.';
}
function question(g:FieldGroup,s:Scope,fields:FieldValue[]){
 if(g.id==='quality'&&s==='provider'){
  const measure=get(fields,'label')||'this measure';
  const period=get(fields,'reportingPeriod');
  const prompt=measure+(period?' ('+period+')':'');
  if(get(fields,'clinicalObservation.kind')==='outcome')return 'For '+prompt+', which patients were eligible, how was the outcome defined and what changed in the latest review?';
  if(get(fields,'clinicalObservation.kind')==='process')return 'For '+prompt+', how many cases qualified, how often did crews complete the intervention and what prevented completion?';
  return 'How does the department define '+prompt+', and what does the latest quality review show?';
 }
 if(s==='billing-organization'&&g.id==='billingDenials')return 'Which payer, adjudicated claims and reporting period are included? How many denials remained after appeal?';
 if(s==='billing-organization'&&g.id==='payerMix')return 'Does the reported share represent transports, patients, charges or receipts, and has that mix changed?';
 if(isArchivedContactGroup(g.id))return s==='billing-organization'?'Confirm the legal billing organization and the current business contact for billing questions; who is separately responsible for operating agency decisions?':s==='provider'?'Confirm the current organization contact and ask who owns the relevant clinical, operational or purchasing decision; directory contact does not establish authority.':'Verify the source and organization relationship before using this contact.';
 if(get(fields,'federalGrantDetail.reviewedPurchase.opportunityDisposition')==='exclude-grant-from-medical-pipeline')return 'Do not pursue this communications grant as a medical-device opportunity. Research a separate documented medical equipment requirement and purchasing authority.';
 if(get(fields,'federalGrantArchive.awardNumber'))return 'Confirm the legal recipient and authorized project, subsequent modifications, actual purchase and delivery, and a separately documented current medical purchasing need before qualifying an opportunity.';
 if(get(fields,'federalGrantDetail.id'))return 'Confirm approved grant scope, award changes, purchasing documents, equipment receipt, current operating ownership and any separately authorized future procurement.';
 if(get(fields,'federalAwardDetail.id'))return 'Who was the actual end user for this federal contract? Confirm the documented equipment/service, delivery location, completion, subsequent procurement and current replacement need independently.';
 if(g.id==='equipment'&&get(fields,'assetContext.capitalProject.intendedApparatus'))return 'Has the equipment intended for '+get(fields,'assetContext.capitalProject.intendedApparatus')+' actually been ordered, received and installed? Confirm the apparatus assignment and current asset record before using it as inventory or a sales opportunity.';
 if(g.id==='equipment'&&get(fields,'assetContext.scope'))return 'Which assets in this '+get(fields,'assetContext.scope')+' observation remain in service? What acquisition, warranty, service expiration, authorization, delivery, closure and exact station or apparatus records confirm current replacement need?';
 if(g.id==='municipal-purchasing-source')return 'What happened after this original '+get(fields,'recordType')+'? Confirm subsequent authorization, order, receipt, payment and exact current asset scope independently.';
 if(g.id==='equipment-document-references'){
  const product=get(fields,'matchedText')||'the referenced equipment';
  const quantity=get(fields,'quantity');
  if(get(fields,'role')==='contract-recipient')return 'Which organization actually received, owns or operates the equipment referenced as '+product+' in this contractor record? Confirm end user and scope before attributing an asset.';
  return 'The document mentions '+product+(quantity?' (literal count '+quantity+')':'')+'. Which items, if any, were delivered and remain in service; who owns them, and which current inventory or maintenance record confirms this?';
 }
 if(g.id==='reviewed-provider-geography')return 'Can the exact source address, entity relationship and geographic scope be independently confirmed before changing placement?';
 if(g.id==='secondary-practice-details')return 'Which current practice address and operating or billing relationship can be confirmed independently of headquarters, station identity and service territory?';
 if(s==='physician')return 'Which current medical direction responsibilities and agency-specific quality measures can be confirmed separately?';
 if(g.id==='medicaid')return 'Which billing organization, reporting period and service lines are relevant, and which current financial records can confirm the actual operating agency relationship and budget?';
 if(s==='billing-organization')return 'Which legal entity, reporting period and billing scope does this record cover?';
 if(g.id==='historical-station-identity-only')return 'Verify whether this historical site is still operated by the reported provider, which apparatus and medical equipment are assigned there, and who owns the deployment and replacement decisions. Request a current dated station and asset record.';
 if(s==='station')return 'Is this still a physical operating station, and which assets and responsibilities are current?';
 if(s==='geography'||s==='source-edition'||s==='unresolved')return 'Which part of this context applies to this exact provider, and what direct evidence supports that?';
 if(g.category==='procurement'||g.category==='funding')return 'What is the current status, authorized scope and next permissible milestone of this documented event?';
 if(g.category==='equipment')return 'Which reported devices are in service today, and what has changed since this source?';
 if(g.category==='people')return 'Who currently owns this decision or workflow, and how can their role be verified?';
 const operational=s==='provider'?operationalSource(g,fields):undefined;
 if(operational==='nfirs')return 'Ask reporting or operations leadership: what were the verified 2024 incident and rescue/EMS totals, and how does current reporting coverage differ?';
 if(operational==='neris-incidents')return 'Ask operations or dispatch leadership: which reporting period and incident definitions apply, what is the current verified response volume and mix, and which workflows need further investigation?';
 const dimension=operationalDimensionFor(g.id,s,fields);
 if(dimension==='fleet')return 'Ask fleet or EMS operations leadership: which registered units are active, what types and configurations are deployed, and what dated inventory confirms actual equipment and spares?';
 if(dimension==='staffing')return 'Ask the training officer and operations lead: is this reported personnel category current, how are shifts and volunteers organized, and what competency, onboarding or refresher training needs have crews identified?';
 if(dimension==='services')return 'Ask clinical or operations leadership: which reported capabilities are currently authorized and delivered, what protocols and equipment support them, and where do crews identify workflow or training needs?';
 if(dimension==='stations')return 'Ask operations or logistics leadership: which reported stations are active, how are crews and units assigned, and who owns equipment and training at each location?';
 if(operational==='neris-departments')return 'Which reported department information is current, and who can independently confirm it?';
 return 'What current operational priority or evidence gap does this documented record help clarify?';
}
function sourceFor(g:FieldGroup,row:FieldValue[]){
 const url=get(row,'source.url','sources[].url','sourceUrl','row.sourceUrl','identity.sourceUrl','url','corroborationUrl');
 const date=get(row,'source.date','sources[].date','publicationDate','reportingPeriod','extractDate','observedOn','eventDate','reportingYear','year','date','identity.sourceDate','row.recorded_date','recorded_date','parentSourceDate','retrievedAt');
 const label=g.id==='usfa-operations'?'USFA National Fire Department Registry':g.id==='historical-station-identity-only'?'Original HIFLD historical station observation':g.id==='medicaid'?'HHS Medicaid provider spending':get(row,'source.label','sources[].label','source.name','dataset','identity.sourceAuthority','label')||g.storage;
 return {url:isArchivedContactGroup(g.id)?archivedContactLocator(g,row)?.url??'':publicSourceUrl(url)??'',date:date||'Source date unreported',label};
}
// Only explicit stable locators qualify as native. A generic title, amount or NPI alone is not a record identifier.
function locator(g:FieldGroup,row:FieldValue[],ref:ProviderRef){
 const id=(...paths:string[])=>get(row,...paths), family=g.id==='retained-awards'?'funding':g.id;
 let native:string[]=[],namespace=family;
 switch(family){

 case 'neris-department-native':{
  if(/^NERIS:FD\d{8}$/.test(id('nativeKey'))&&id('jurisdiction')===ref.state&&id('source.label')==='NERIS department directory · '+id('nativeKey').slice(6)&&id('sourceLayer')==='https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0')native=[id('sourceLayer'),ref.state,id('nativeKey')];
  break;
 }
 case 'operations':case 'nfirs-native-metrics':case 'neris-native-metrics':{
  const incidentFamily=operationalSource(g,row),nativeKey=id('nativeOperationalSource.nativeKey');
  const validNeris=incidentFamily==='neris-incidents'&&id('nativeOperationalSource.kind')==='neris-incidents'&&/^NERIS:FD\d{8}$/.test(nativeKey)&&id('source.label')==='NERIS Public Incident Basics · '+nativeKey.slice(6);
  const validNfirs=incidentFamily==='nfirs'&&id('nativeOperationalSource.kind')==='nfirs-2024'&&/^FDID:[A-Z]{2}:[A-Za-z0-9]{5}$/.test(nativeKey)&&id('source.label')==='USFA NFIRS Public Data Release Lite · '+nativeKey.replace(/^FDID:/,'FDID ')&&id('nativeOperationalSource.reportingYear')==='2024';
  if((validNeris||validNfirs)&&id('nativeOperationalSource.jurisdiction')===ref.state){
   namespace=incidentFamily!;native=[id('source.url'),ref.state,nativeKey,id('label')];
  }break;
 }
 case 'usfa-native-metrics':if(operationalSource(g,row)==='usfa-registry'&&usfaOperationsLabels.some(v=>v===id('label')))native=[id('registryKey'),id('label')];break;
 case 'usfa-operations':if(id('registryKey')&&id('sourceUrl')===usfaOperationsSourceUrl)native=[id('registryKey')];break;
 case 'operating-contacts':case 'billing-contacts':{const contact=archivedContactLocator(g,row);if(contact){namespace='archive-contacts';native=[contact.url,contact.key];}break;}
 case 'municipal-purchasing-source':if(id('registryKey')&&id('transactionId')&&id('sources[].url'))native=[id('registryKey'),id('transactionId'),id('sources[].url')];break;
 case 'equipment-document-references':if(id('recordId')&&id('source.url')&&id('sourceField')&&id('start'))native=[id('source.url'),id('recordId'),id('sourceField'),id('start')];break;
 case 'funding':{const a=id('rowId','evidenceId','transactionId','federalAwardDetail.id');if(a)native=[id('documentId','source.url'),a];break;}
 case 'procurement':{const a=id('evidenceId');if(a)native=[id('source.url'),a];break;}
 case 'official-enrollments':if(id('npi')&&id('enrollmentId'))native=[id('npi'),id('enrollmentId')];break;
 case 'official-credentials':if(id('reportedState')&&id('scope')&&id('credential'))native=[id('reportedState'),id('scope'),id('credential')];break;
 case 'wa-rate-owner':case 'wa-contractor':namespace='wa-rate-source';if(id('sourceRow','row.sourceRow'))native=[id('observedOn'),id('sourceRow','row.sourceRow')];break;
 case 'historical-station-details':case 'historical-station-identity-only':if(id('sourceId'))native=[id('sourceUrl'),id('sourceId')];break;
 case 'reviewed-provider-geography':if(id('sourceId')&&id('source.url'))native=[id('source.url'),id('sourceId')];break;
 case 'secondary-practice-details':if(id('sourceKey'))native=[id('sourceUrl'),id('sourceKey')];break;
 case 'medical-oversight':if(id('id'))native=[id('source.url'),id('id')];break;
 case 'medicaid':if(id('npi')&&id('year'))native=[id('npi'),id('year')];break;
 case 'medicare':if(id('npi')&&id('reportingYear')&&id('sourceUrl'))native=[id('npi'),id('reportingYear'),id('sourceUrl')];break;
 case 'registry-records':if(id('registryKey'))native=[ref.state,id('registryKey')];break;
 default:if(family.startsWith('physician-')&&id('npi')&&id('nativeRecordId','sourceId'))native=[id('npi'),id('dataset'),id('reportingYear'),id('nativeRecordId','sourceId')];
 }
 // A missing source namespace or edition is an explicit fallback, not a shared native observation.
 if(native.length&&native.every(Boolean))return {basis:'native' as const,value:[namespace,...native]};
 return {basis:'content' as const,value:[namespace,routeKey(ref),canonicalFields(row)]};
}
function revisionFields(g:FieldGroup,row:FieldValue[]){
 // Association-specific data is preserved in the observation fields, but does not create a new source revision.
 const fields=row.filter(v=>!/^roleIds\[\]|^identityReview\.(providerKey|providerName)$/.test(v.field)&&!(g.id==='wa-contractor'&&v.field==='rateSettingProfile')&&!(isArchivedContactGroup(g.id)&&archivedContactLocator(g,row)&&v.field==='billingOnly'));
 return canonicalFields(g.id==='wa-contractor'?fields.map(v=>({...v,field:v.field.replace(/^row\./,''),path:v.path.replace(/^row\./,'')})):fields);
}
const priority:Record<string,number>={procurement:0,equipment:1,funding:2,quality:3,operations:4,people:5,claims:6,stations:7,service:8,license:9,identity:10,staff:11};
const important=(f:FieldValue)=>/^federalGrantArchive\.(awardNumber|recipient|rows\[\]\.values\.(recipient_uei|action_date|federal_action_obligation|modification_number|transaction_description))$/.test(f.field)||/^federalGrantDetail\.reviewedPurchase\.(purpose|status|opportunityDisposition|limitation|supplier|authority|paymentDate)$/.test(f.field)||/^federalGrantDetail\.(recipient|obligation|outlay|description|endDate|recipientUei|parentRecipient)$/.test(f.field)||/^federalAwardDetail\.fields\.(description|recipientName|recipientState|performanceState|performanceCounty|totalObligation|totalOutlay|performanceEnd)$/.test(f.field)||f.field.startsWith('assetContext.')||/^(title|label|name|model|manufacturer|category|status|quantity|family|matchedText|sourceField|contractStartsOn|contractEndsOn|amount|amountBasis|eventDate|transactionId|evidenceId|reportingPeriod|value|unit|npi|year|credential|scope|role|sourceRow|row\.sourceRow|row\.rate_type|rate_type|effective_date|row\.effective_date|paidCents|claimLines)$/i.test(f.field);
export function displayDetail(fields:FieldValue[]){
 const selected=[...fields.filter(important),...fields.filter(f=>!important(f)&&!/^(source\.|sourceUrl|row\.sourceUrl|corroboration|identityReview)/.test(f.field))];
 // Bound the summary, not the original values. Retain complete individual typed fields in the detail view.
 const parts:string[]=[];let length=0;for(const f of selected){const part=f.path+': '+String(f.value);if(part.length>400||length+part.length+3>950)continue;parts.push(part);length+=part.length+3;}return parts.join(' | ')||'See retained source values.';
}
export function makeContext(ref:ProviderRef,route:string,projections:readonly Projection[],unavailable:readonly string[]=[],hashText:typeof sha256=sha256):SourceContext{
 const digest=(value:unknown)=>hashText(JSON.stringify(value));
 if(!/^[A-Z]{2}$/.test(ref.state)||!ref.id||!route.startsWith('?profile=')||new URLSearchParams(route.slice(1)).get('profile')!==routeKey(ref))throw Error('Invalid canonical source context route');
 const groups=projections.flatMap(p=>p.groups),observations:SourceObservation[]=[];
 const counts={mapped:{} as Record<string,number>,unmapped:{} as Record<string,number>};
 const seenGroups=new Set<string>();
 for(const p of projections)for(const type of ['mapped','unmapped'] as const)for(const [k,n] of Object.entries(p.counts[type]))counts[type][k]=(counts[type][k]??0)+n;
 for(const g of groups){if(seenGroups.has(g.id))throw Error('Duplicate source group '+g.id);seenGroups.add(g.id);
  for(const original of g.rows){const fields=original.map(v=>({...v}));if(!fields.length)throw Error('Empty projected row');if(['usfa-operations','usfa-native-metrics'].includes(g.id)&&!(ref.source==='registry'&&ref.id.startsWith('usfa:'+ref.state+':')&&get(fields,'registryKey')===ref.id.replace(/^usfa:/,'FDID:')))throw Error('USFA source row differs from canonical provider');const kind=kinds(g),s=scope(g,fields),l=locator(g,fields,ref),source=sourceFor(g,fields);
   const sourceRecordId='src:'+digest([kind,l.value]),revisionId='rev:'+digest([sourceRecordId,revisionFields(g,fields)]),associationId='assoc:'+digest([sourceRecordId,routeKey(ref),g.id,s]);
   const observationId='obs:'+digest([associationId,revisionId,canonicalFields(fields)]);
   observations.push({groupId:g.id,category:g.category,subject:g.subject,scope:s,kind,sourceRecordId,associationId,observationId,revisionId,identityBasis:l.basis,source,fields,detail:displayDetail(fields),limitation:qualification(g,s,fields),question:question(g,s,fields)});
  }
 }
 const candidates=observations.filter(o=>o.kind==='observation'&&o.scope!=='source-edition'&&o.scope!=='unresolved').sort((a,b)=>(priority[a.category]??99)-(priority[b.category]??99)||cmp(b.source.date,a.source.date)||cmp(a.observationId,b.observationId));
 const used=new Set<string>(),usedOperational=new Set<string>(),preparation:SourceObservation[]=[];
 // Preserve high-priority source breadth and reserve room for independent
 // operational uses. A bounded working brief does not remove original observations.
 const select=(o:SourceObservation)=>{const key=o.revisionId+'/'+o.scope,op=operationalPreparationKey(o);if(used.has(key)||(op&&usedOperational.has(op)))return false;used.add(key);if(op)usedOperational.add(op);preparation.push({...o,source:{...o.source},fields:o.fields.map(f=>({...f}))});return true;};
 const byDimension=new Map<OperationalDimension,SourceObservation>();
 for(const o of candidates){const d=operationalDimension(o);if(d&&!byDimension.has(d))byDimension.set(d,o);}
 const cats=new Set<string>();
 const documentReference=candidates.find(o=>o.groupId==='equipment-document-references');
 const municipalSourceReference=candidates.find(o=>o.groupId==='municipal-purchasing-source');
 const assetReference=candidates.find(o=>o.groupId==='equipment'&&o.fields.some(f=>f.field==='assetContext.scope'));
 const historicalIdentity=candidates.find(o=>o.groupId==='historical-station-identity-only');
 const breadthLimit=12-byDimension.size-(documentReference?1:0)-(assetReference?1:0)-(historicalIdentity?1:0)-(municipalSourceReference?1:0);
 for(const o of candidates){if(preparation.length>=breadthLimit)break;if(cats.has(o.category))continue;if(select(o))cats.add(o.category);}
 if(documentReference)select(documentReference);
 if(municipalSourceReference)select(municipalSourceReference);
 if(assetReference)select(assetReference);
 if(historicalIdentity)select(historicalIdentity);
 for(const d of operationalDimensions){if(preparation.length>=12)break;if(preparation.some(o=>operationalDimension(o)===d))continue;const o=byDimension.get(d);if(o&&select(o))cats.add(o.category);}
 for(const o of candidates){if(preparation.length>=12)break;if(!cats.has(o.category)&&select(o))cats.add(o.category);}
 for(const o of candidates){if(preparation.length>=12)break;select(o);}
 return {provider:{ref,key:routeKey(ref),route},groups,observations,preparation,unavailable:[...new Set(unavailable)].sort(),counts};
}
export function assertProjectionDelivery(context:SourceContext,projections:readonly Projection[]){
 // Independent multiset comparison against every registered projection row, including duplicates.
 const bag=(rows:{groupId:string;fields:FieldValue[]}[])=>{const m=new Map<string,number>();for(const r of rows){const k=JSON.stringify([r.groupId,canonicalFields(r.fields)]);m.set(k,(m.get(k)??0)+1);}return m;};
 const expected=projections.flatMap(p=>p.groups.flatMap(g=>g.rows.map(fields=>({groupId:g.id,fields}))));
 const before=bag(expected),after=bag(context.observations);
 if(before.size!==after.size||[...before].some(([key,count])=>after.get(key)!==count))
  throw Error('Changed, missing, extra or duplicated original projection row');
 for(const item of context.preparation){const match=context.observations.find(o=>o.observationId===item.observationId);if(!match||JSON.stringify(match)!==JSON.stringify(item))throw Error('Preparation item differs from its supporting observation');}
 if(new Set(context.preparation.map(o=>o.revisionId+'/'+o.scope)).size!==context.preparation.length)throw Error('Duplicate preparation evidence');
 const opKeys=context.preparation.flatMap(o=>{const key=operationalPreparationKey(o);return key?[key]:[];});
 if(new Set(opKeys).size!==opKeys.length)throw Error('Duplicate operational preparation evidence');
 if(context.observations.some(o=>o.groupId==='historical-station-identity-only')&&!context.preparation.some(o=>o.groupId==='historical-station-identity-only'))throw Error('Historical site identity missing from bounded preparation');
 if(context.observations.some(o=>o.groupId==='municipal-purchasing-source')&&!context.preparation.some(o=>o.groupId==='municipal-purchasing-source'))throw Error('Original municipal purchasing context missing from bounded preparation');
 if(context.observations.some(o=>o.groupId==='equipment-document-references')&&!context.preparation.some(o=>o.groupId==='equipment-document-references'))throw Error('Equipment reference missing from bounded preparation');
 if(context.observations.some(o=>o.groupId==='equipment'&&o.fields.some(f=>f.field==='assetContext.scope'))&&!context.preparation.some(o=>o.groupId==='equipment'&&o.fields.some(f=>f.field==='assetContext.scope')))throw Error('Asset lifecycle observation missing from bounded preparation');
 const expectedDimensions=new Set(context.observations.map(operationalDimension).filter(Boolean));
 const deliveredDimensions=new Set(context.preparation.map(operationalDimension).filter(Boolean));
 for(const dimension of expectedDimensions)if(!deliveredDimensions.has(dimension))throw Error('Operational preparation dimension missing: '+dimension);
}
export function sourceContextSummary(c:SourceContext){
 const count=(kind:Kind)=>c.observations.filter(o=>o.kind===kind).length;
 return {projectionRows:c.observations.length,sourceRows:count('observation'),summaryRows:count('summary'),metadataRows:count('metadata'),preparationItems:c.preparation.length,registeredFields:c.observations.reduce((n,o)=>n+o.fields.length,0),unmappedFields:Object.values(c.counts.unmapped).reduce((a,b)=>a+b,0),sourceRevisions:new Set(c.observations.filter(o=>o.kind==='observation').map(o=>o.revisionId)).size,contentFallbackRows:c.observations.filter(o=>o.kind==='observation'&&o.identityBasis==='content').length,unavailable:c.unavailable.length};
}
/** Rank the bounded brief by the current qualification shared with territory planning. */
export function selectCommercialPreparation(c:SourceContext,now=Date.now()){
 const asOf=new Date(now).toISOString().slice(0,10);
 const allActions=commercialActionsForQualifications(c.commercialQualification??[],asOf,now);
 const actions=allActions.slice(0,12),projectRanks=new Map<string,number>();
 actions.forEach((a,i)=>{if(a.q.projectId&&!projectRanks.has(a.q.projectId))projectRanks.set(a.q.projectId,i);});
 const rank=(id:string)=>projectRanks.get(id)??Number.MAX_SAFE_INTEGER;
 const allAuthorities=[...(c.procurementAuthorities??[])],allLifecycle=[...(c.purchasingLifecycle??[])];
 const authorities=allAuthorities.sort((a,b)=>rank(a.projectId)-rank(b.projectId)||cmp(a.projectId,b.projectId)||cmp(a.authorityId,b.authorityId)).slice(0,16);
 const lifecycle=allLifecycle.sort((a,b)=>rank(a.projectId)-rank(b.projectId)||cmp(a.projectId,b.projectId)).slice(0,12);
 const allParties=[...(c.commercialParties??[])];
 const parties=allParties.sort((a,b)=>rank(a.projectId??'')-rank(b.projectId??'')||cmp(a.recordId,b.recordId)||cmp(a.role,b.role)).slice(0,16);
 return {asOf,actions,authorities,lifecycle,parties,total:{actions:allActions.length,authorities:allAuthorities.length,lifecycle:allLifecycle.length,parties:allParties.length,observations:c.observations.filter(o=>o.kind==='observation').length}};
}
export function formatSourceContext(c:SourceContext|undefined,now=Date.now()){
 if(!c)return '';
 const p=selectCommercialPreparation(c,now);
 const scope='Preparation summary coverage: commercial qualifications '+p.actions.length+'/'+p.total.actions+'; authority links '+p.authorities.length+'/'+p.total.authorities+'; purchasing lifecycle projects '+p.lifecycle.length+'/'+p.total.lifecycle+'; commercial party relationships '+p.parties.length+'/'+p.total.parties+'; original observation items '+c.preparation.length+'/'+p.total.observations+'. Summary selection is bounded; omitted items are not evidence of absence. Open the complete source observations for detailed evidence.';
 return ['','Published provider context (research only; verify original scope and status)',scope,
 ...(c.billingReview??[]).map(o=>[o.detail,o.source.label,o.source.date,o.source.url,o.limitation,o.question].join(' · ')),
 ...reportedServiceResearchObservations(c).map(o=>o.detail+'\n'+o.source.label+' | '+o.source.date+' | '+o.source.url+'\n'+o.limitation+'\nQuestion: '+o.question),
 ...p.actions.map(a=>commercialActionText(a,now)+'\n'+a.q.sources.map(s=>s.label+' | '+s.date+' | '+s.url).join('\n')),
 ...productAccountPlans(c,now).filter(r=>r.hasResearch).map(r=>productAccountText(r,now)),
 ...p.parties.map(r=>commercialPartyText(r)+'\n'+r.source.label+' | '+r.source.date+' | '+r.source.url),
 ...p.authorities.map(l=>authorityLinkText(l)+'\n'+l.source.label+' | '+l.source.date+' | '+l.source.url),
 ...cooperativeOptions(c.procurementAuthorities??[],p.asOf).filter(o=>o.historicalProjects.length).map(o=>cooperativeText(o)+'\n'+o.sourceUrl+' | '+o.programUrl),
 ...p.lifecycle.map(v=>lifecycleText(v)+'\n'+[...new Set(v.events.map(e=>e.source.label+' | '+e.source.date+' | '+e.source.url))].join('\n')),
 ...(c.researchCandidates?.length?['Unconfirmed account research candidates: '+c.researchCandidates.length+' (showing up to 12 for preparation; never use these as confirmed inputs).',...c.researchCandidates.slice(0,12).map(candidate=>{const o=candidateResearchObservation(c.provider.ref,candidate);return o.detail+'\n'+o.source.label+' | '+o.source.date+' | '+o.source.url+'\nQuestion: '+o.question;})]:[]),
 ...c.preparation.map(o=>o.category+': '+o.detail+'\n'+o.source.label+' | '+o.source.date+' | '+(o.source.url||'Source locator unreported')+'\n'+o.sourceRecordId+' | '+o.observationId+' | '+o.revisionId+'\n'+o.limitation+'\nQuestion: '+o.question),
 c.unavailable.length?'Unavailable sources: '+c.unavailable.join('; '):'','Complete original observations: '+c.provider.route+'#sources'].filter(Boolean).join('\n\n');
}

/** Separate unresolved context used for questions only. Never insert these rows
 * into canonical observation groups, inventory, billing, or opportunity inputs. */
export function candidateResearchObservation(ref:ProviderRef,candidate:ResearchCandidate):SourceObservation{
 const s=researchCandidateSummary(candidate);
 const fields:FieldValue[]=[{field:'sourceId',path:'sourceId',value:candidate.row.id},{field:'relationshipStatus',path:'relationshipStatus',value:candidate.row.status},{field:'reason',path:'reason',value:candidate.row.reason}];
 const sourceRecordId='src:'+sha256(JSON.stringify([candidate.dataset,candidate.row.id]));
 const revisionId='rev:'+sha256(JSON.stringify([sourceRecordId,candidate.row]));
 const associationId='assoc:'+sha256(JSON.stringify([sourceRecordId,routeKey(ref),'research-candidate']));
 const observationId='obs:'+sha256(JSON.stringify([associationId,revisionId]));
 const category=s.topic==='Stations'?'stations':s.topic==='Funding'?'funding':s.topic==='Billing'?'claims':s.topic==='Operations'?'operations':'identity';
 return {groupId:'unconfirmed-research-candidate',category,subject:s.subject,scope:'unresolved',kind:'observation',sourceRecordId,revisionId,associationId,observationId,identityBasis:'native',source:s.source,fields,detail:s.detail,limitation:researchLimitation,question:s.question};
}

/** Exact reported designations, each with its own source and scope. Shared
 * preparation context only; never a new canonical observation or inventory. */
export function reportedServiceResearchObservations(c:SourceContext|undefined):SourceObservation[]{
 if(!c?.serviceClassification)return [];
 const ref=c.provider.ref;
 const review=c.callPrep?.review;
 const checks=review?.route===routeKey(ref)?review.staffingChecks:undefined;
 return c.serviceClassification.observations.map(o=>{
  // Change only the follow-up on the matching NERIS observation, never its identity or service tier.
  const check=o.basis==='neris-reported'&&o.noMedical&&checks?.find(({source})=>
   source.label===o.source&&source.url===o.url&&source.date===o.date);
  const fields:FieldValue[]=[{field:'original',path:'original',value:o.original},
   ...([['clinical',o.clinical?.join(' / ')],['transport',o.transport?.join(' / ')],['credentialId',o.credentialId],['issued',o.issued],['expires',o.expires],['credentialStatus',o.credentialStatus],['credentialScope',o.credentialScope]] as const).flatMap(([field,value])=>value?[{field,path:field,value}]:[]),
   ...(o.noMedical?[{field:'noMedical',path:'noMedical',value:true}]:[]),...(o.communityParamedicine?[{field:'communityParamedicine',path:'communityParamedicine',value:true}]:[])];
  const identity=rosterIdentity(ref,o);
  if(identity)fields.push({field:'operatingNameMatch',path:'operatingNameMatch',value:identity});
  const sourceRecordId='src:'+sha256(JSON.stringify([routeKey(ref),o.basis,o.url,o.credentialId??'',o.original]));
  const revisionId='rev:'+sha256(JSON.stringify(identity?[sourceRecordId,o,identity]:[sourceRecordId,o]));
  const associationId='assoc:'+sha256(JSON.stringify([sourceRecordId,routeKey(ref),'reported-service-classification']));
  const detail='Source-reported service designation: '+o.original+' · '+fields.filter(f=>f.field!=='original').map(f=>f.field+': '+String(f.value)).join(' · ');
  return {groupId:'reported-service-classification',category:'service',subject:o.original,scope:'provider',kind:'observation',sourceRecordId,revisionId,associationId,observationId:'obs:'+sha256(JSON.stringify([associationId,revisionId])),identityBasis:'content',source:{label:o.source,date:o.date??'Date not reported',url:o.url},fields,detail,limitation:'Reported designation only; not proof of current operating authority, county-wide service, device inventory or clinical protocol. Keep each original clinical/transport pairing separate.',question:(check&&check.ask)||'Which of the reported service designations is current, and which crews, operating locations and clinical protocols apply to it?'};
 });
}

export function billingQuestion(ref:ProviderRef,source:SourceObservation['source'],npi:string,subject:string,detail:string):SourceObservation{
 const sourceRecordId='src:'+sha256(JSON.stringify([source,npi,subject]));
 const revisionId='rev:'+sha256(JSON.stringify([sourceRecordId,detail]));
 const associationId='assoc:'+sha256(JSON.stringify([sourceRecordId,routeKey(ref),'billing-review']));
 return {groupId:'billing-review',category:'billing',subject,scope:'billing-organization',kind:'observation',
  sourceRecordId,revisionId,associationId,observationId:'obs:'+sha256(JSON.stringify([associationId,revisionId])),
  identityBasis:'content',source,fields:[{field:'npi',path:'npi',value:npi},{field:'detail',path:'detail',value:detail}],
  detail:subject+' · Billing NPI '+npi+' · '+detail,
  limitation:'Billing evidence only. Rates and service units do not establish current crews, transport authority, call volume or equipment ownership.',
  question:'Which organization operates the service, which sites transport patients and who approves equipment purchases?'};
}
