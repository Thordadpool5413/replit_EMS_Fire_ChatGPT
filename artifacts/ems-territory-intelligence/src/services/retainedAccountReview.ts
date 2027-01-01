import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {oversightByRole,heldOversightCredential} from './oversightReview';
import type {DirectoryProvider} from './providerCatalog';
import type {loadDepartmentBrief} from './departmentBrief';
import type {SupplementalEvidence} from './supplementalPublicEvidence';
import {normalizedSourceKey} from './providerSourceContextCore';
import {singleProfileCandidates} from './relationshipResolution';
import {researchCandidateSummary,type ResearchCandidate} from './providerResearchCandidates';
import {stationHistorySource,stationGapQuestions,stationGapLabels} from './stationHistory';
import {stationOperatorReview} from './stationOperatorReview';
import {departmentAliases,profileSourceKey} from './departmentIdentity';
import {formatUsdCents,retainedMedicaidRows,retainedMedicaidSource} from './retainedOrganizationBilling';
import {transportBillingRows} from './cmsAmbulanceEvidence';
import {ambulanceCodes} from './serviceReviewEvidence';

export type CallInputs={
 provider:DirectoryProvider;
 supplemental?:SupplementalEvidence;
 research?:readonly ResearchCandidate[];
};
type Loaded=Awaited<ReturnType<typeof loadDepartmentBrief>>;
export type CallBrief=Pick<Loaded,'medicare'|'payments'|'contacts'|'billingContacts'|'publicActivity'|'awards'|'evidence'>
 & Partial<Pick<Loaded,'records'|'ops'|'nerisActivity'|'nerisDepartmentNative'|'facts'>>;
type Source={label:string;url:string;date?:string|null};
type Detail={group:string;label:string;value:string;source:Source};
const line=(...parts:(string|undefined|false|null)[])=>parts.filter(Boolean).join(' · ');
const count=(v:number)=>v.toLocaleString('en-US');
const cash=(v:number)=>v.toLocaleString('en-US',{style:'currency',currency:'USD'});
const reported=(n:number|undefined)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const staffingAsk='Who staffs each unit today? Which agency handles medical response, transport and equipment for each unit?';
const staffingRequest='Current unit roster and response agreement with effective dates';

// Candidates never enter the list of accepted account evidence.
function otherChecks(p:DirectoryProvider,records:readonly ResearchCandidate[]){
 const result:{id:string;dataset:string;label:string;reason:string;source:Source;ask:string}[]=[];
 const seen=new Set<string>();
 for(const record of records){
  const {row,dataset}=record;
  if(!singleProfileCandidates([row],p.ref.state,p.ref.source+'/'+p.ref.id).length||
    (dataset==='historical-stations'&&row.stationReviewGap==='operator'))continue;
  const key=dataset+'/'+row.id;
  if(seen.has(key))continue;
  seen.add(key);
  const o=row.stationObservation;
  const gap=row.stationReviewGap;
  const {subject,source,question}=researchCandidateSummary(record);
  const reason=o?line(o.name,o.street,o.city,o.state,o.zip,o.reportedFdid?.trim()?'Reported FDID '+o.reportedFdid:'No reported FDID'):subject;
  const ask=gap?stationGapQuestions[gap]:o?
   'Which department ran this site on the archive date? Check the original department identifier and operating name.':
   'Who held this billing NPI, and which operator did its agreement cover?';
  result.push({id:row.id,dataset,label:gap?stationGapLabels[gap]:o?'Compare station identities':'Check the billing relationship',
   reason,source,ask:row.billingReference||o?ask:question});
 }
 return result;
}

/** Add only a question to an existing candidate. Its source row, scope and identity stay unchanged. */
export function callReviewQuestions(ref:ProviderProfileRef,records:readonly ResearchCandidate[],
 review:ReturnType<typeof retainedAccountReview>){
 if(!review||review.route!==[ref.state,ref.source,ref.id].join('/'))return [...records];
 const prompts=new Map<string,string>();
 for(const op of review.operators)prompts.set('historical-stations/'+op.id,op.ask+' Request · '+op.request);
 for(const item of review.pending)prompts.set(item.dataset+'/'+item.id,item.ask);
 return records.map(r=>{
  const question=prompts.get(r.dataset+'/'+r.row.id);
  return question&&singleProfileCandidates([r.row],ref.state,ref.source+'/'+ref.id).length?{...r,reviewQuestion:question}:r;
 });
}

/** Uses only the exact directory route, its already-bound brief and native source projections. */
export function retainedAccountReview(ref:ProviderProfileRef,b:CallBrief,input:CallInputs){
 const {provider:p,supplemental:x,research=[]}=input;
 if(ref.state!==p.ref.state||ref.source!==p.ref.source||ref.id!==p.ref.id)return undefined;
 const key=profileSourceKey(ref);
 const keys=new Set([key,...departmentAliases(ref.state,key)]);
 const trace=p.serviceTrace?.route===[ref.state,ref.source,ref.id].join('/')?p.serviceTrace:undefined;
 const s=p.serviceClassification;
 const operators=stationOperatorReview(p,research);
 const pending=otherChecks(p,research);
 const details:Detail[]=[];
 const staffingChecks:{source:Source;reason:string;ask:string;request:string}[]=[];
 function add(group:string,label:string,value:string,source:Source){
  if(value.trim())details.push({group,label,value,source});
 }
 const allowed=new Set([...keys].map(normalizedSourceKey));
 const records=(b.records??[]).filter(r=>r.stateCode===ref.state&&(!r.registryKey||allowed.has(normalizedSourceKey(r.registryKey))));
 for(const r of records){
  const fields=(r.registryFields??[]).filter(f=>['NPI deactivated','NPI reactivated','Operating name','Other organization name',
   'Roster status','License type','Department type','Entity type','Code status','Registered taxonomies'].includes(f.label));
  const value=line(r.name,r.identifier,r.city,r.stateCode,
    ...fields.map(f=>f.label+' · '+f.value),r.identity?.licenseExpiresAt&&'Listed expiry '+r.identity.licenseExpiresAt);
  add('directory','Directory identity',value,{label:r.source.name,url:r.source.url,date:r.source.date});
 }
 for(const o of s?.observations??[]){
  add('designation','Service as reported',line(o.original,o.credentialId&&'Credential '+o.credentialId,
   o.credentialStatus,o.issued&&'Issued '+o.issued,o.expires&&'Listed expiry '+o.expires),
   {label:o.source,date:o.date,url:o.url});
 }
 const inactive=records.find(r=>r.registryFields?.some(f=>f.label==='NPI deactivated')&&!r.registryFields?.some(f=>f.label==='NPI reactivated'));
 for(const r of trace?.registry??[]){
  const codes=r.codes.map(k=>ambulanceCodes[k]+' ('+k+')');
  add('registration','Ambulance registration',line('NPI '+r.npi, ...codes,
    r.deactivated&&'Deactivation reported '+r.deactivated,r.reactivated&&'Reactivation reported '+r.reactivated),
   {label:'CMS NPPES',date:r.edition,url:'https://npiregistry.cms.hhs.gov/provider-view/'+r.npi});
 }
 for(const r of trace?.roster??[])add('roster','Roster entry',line(r.key,r.description),
  {label:r.source,date:r.edition,url:records.find(v=>v.registryKey===r.key)?.source.url??''});
 for(const d of b.nerisDepartmentNative??[]){
  if(d.jurisdiction!==ref.state||!keys.has(d.nativeKey))continue;
  const n=d.counts;
  const staff=[['full-time',n.ems_only_career_ft],['part-time',n.ems_only_career_pt],['volunteer',n.ems_only_volunteer]] as const;
  if(staff.some(([,v])=>reported(v))){
   const personnel=staff.flatMap(([label,v])=>v!==undefined?[count(v)+' '+label]:[]).join(' · ');
   add('emsStaff','EMS-only personnel',personnel,d.source);
   // One profile can have multiple NERIS IDs. Both fields must belong to this exact row.
   const capabilities=d.capabilities.ems_services;
   if(capabilities?.split(',').some(token=>/^no\s+medical$/i.test(token.trim()))){
    staffingChecks.push({source:d.source,ask:staffingAsk,request:staffingRequest,
     reason:line(d.source.label,d.source.date,'Reported services · '+capabilities,'EMS-only personnel · '+personnel)});
   }
  }
  const stations=line(n.station_count!=null&&count(n.station_count)+' reported stations',
   n.unit_count!=null&&count(n.unit_count)+' registered units of all types');
  if(stations)add('department','Department footprint',stations,d.source);
  if(d.capabilities.fire_services)add('fire','Fire capabilities',d.capabilities.fire_services,d.source);
 }
 const ops=b.ops;
 if(ops&&ops.registryKey===key){
  const stations=ops.metrics.find(m=>m.label==='Fire stations');
  const people=ops.metrics.filter(m=>m.label.includes('firefighters'));
  add('staff','Department staffing and stations',line(ops.departmentType,
   stations&&count(stations.value)+' reported stations',...people.map(m=>count(m.value)+' '+m.label.toLowerCase())),
   {label:'USFA · '+key,date:ops.retrievedAt.slice(0,10),url:ops.sourceUrl});
 }
 for(const m of b.nerisActivity??[]){
  const o=m.nativeOperationalSource;
  if(o?.kind!=='neris-incidents'||o.jurisdiction!==ref.state||!keys.has(o.nativeKey))continue;
  add('activity','NERIS incident records',line(count(o.reportRows)+' report rows',m.reportingPeriod,
   'Rolling release. Rows can include revisions and do not measure annual EMS volume.'),m.source);
 }
 for(const m of b.publicActivity){
  const o=m.nativeOperationalSource;
  if(o?.kind!=='nfirs-2024'||o.nativeKey!==key||o.jurisdiction!==ref.state||o.reportingYear!==2024)continue;
  if(o.primaryReports!=null)add('activity','NFIRS primary reports',line(count(o.primaryReports)+' submitted reports',m.reportingPeriod,'Reporting participation varies.'),m.source);
  if(o.rescueEmsReports!=null)add('rescueReports','NFIRS rescue and EMS reports',
   line(count(o.rescueEmsReports)+' combined reports',m.reportingPeriod,'Includes rescue. Medical calls and transport are not separately counted.'),m.source);
 }
 for(const y of b.payments){
  if(!y.years)continue;
  const rows=retainedMedicaidRows(y.years);
  const latest=rows[0];
  if(!latest)continue;
  add('medicaid','Medicaid and CHIP billing',line('NPI '+y.npi,latest.year,
   count(latest.claimLines)+' published transport and mileage claim lines',formatUsdCents(latest.paidCents)+' paid',
   'Years on file '+rows.map(r=>r.year).join(', ')),{label:'HHS Medicaid',date:latest.year,url:retainedMedicaidSource});
 }
 for(const m of b.medicare){
  if(!m||m.status!=='published-rows')continue;
  const rows=m.rows.filter(r=>r.npi===m.npi);
  if(!rows.length)continue;
  const transport=transportBillingRows(m);
  const detail=transport.map(r=>r.code+' ('+r.place+') '+count(r.units));
  add(transport.length?'transportBilling':'otherBilling','Medicare Part B',line(rows[0].organizationName,'NPI '+m.npi,
   detail.length?'Service units by code and place · '+detail.join(', '):'Published codes '+[...new Set(rows.map(r=>r.hcpcs))].join(', ')),
   {label:'CMS Medicare',date:String(m.reportingYear),url:m.sourceUrl});
 }
 for(const a of b.evidence?.funding??[]){
  if(a.supersededBy?.length||a.evidenceType==='fema-afg')continue;
  const contractor=a.equipmentSource?.role==='contract-recipient'||!!a.federalAwardDetail;
  add(contractor?'contract':'funding',contractor?'Contract recipient':'Funding record',line(a.title,a.recipient,a.awardCode??a.evidenceId,
   a.status,a.fundingStatus,a.awardedOn??a.awardCycle??(a.fiscalYear?'FY '+a.fiscalYear:''),
   a.amount!=null&&cash(a.amount),a.amountBasis||a.basis),a.source);
 }
 for(const a of oversightByRole(b.evidence?.medicalOversight))add('oversight','Medical oversight',
  line(heldOversightCredential(a)&&'Service identity disputed',a.person.name,a.role,a.scope,'Observed '+a.observedOn),a.source);
 for(const e of x?.enrollments??[])add('enrollment','Medicare enrollment',
  line(e.organization,'NPI '+e.npi,e.enrollmentId,e.enrollmentState,e.multipleNpi&&'Multiple NPIs reported'),
  {label:'CMS enrollment',date:e.extractDate,url:e.sourceUrl});
 for(const e of x?.credentials??[])add('credential','Reported credential',
  line(e.organization,e.credential,e.classification,e.city),{label:'Credential directory',date:e.observedOn,url:e.sourceUrl});
 for(const e of x?.rates??[])add('rate','Published rate schedule',
  line(e.gaso_name,'NPI '+e.gaso_npi,e.rate_type,'Effective '+e.effective_date,e.contracted_ambulance_provider_name),
  {label:'Washington ambulance schedule',date:e.observedOn,url:e.sourceUrl});
 for(const e of x?.contractors??[])add('rate','Contractor on rate schedule',
  line(e.row.gaso_name,'NPI '+e.row.gaso_npi,e.row.contracted_ambulance_provider_name,'Effective '+e.row.effective_date),
  {label:'Washington ambulance schedule',date:e.observedOn,url:e.sourceUrl});
 for(const e of x?.practices??[])add('practice','Secondary practice address',line(e.parentName,'NPI '+e.parentNpi,
  e.address.street,e.address.city,e.address.state,e.address.zip,e.relationship==='linked_billing_identity'?'Billing identity':'Practice record',
  'Station assignment unconfirmed'),{label:'CMS NPPES',date:e.parentSourceDate,url:e.sourceUrl});
 // These rows have a reviewed historical binding. No present staffing or device totals are inferred.
 for(const e of x?.stations??[]){
  const onlyOperator=e.identityBasis==='archive_hq_line'||e.identityBasis==='archive_operator_line';
  add('history',onlyOperator?'Historical operator only':'Historical station record',line(e.name,e.address,
   ...Object.entries(e.figures).map(([label,n])=>label+' '+count(n)),
   onlyOperator?'Figures describe the archived site. Confirm current location and operating responsibility.':'Confirm the site and operator today.'),
   {label:'Station archive · '+ref.state+'/'+e.sourceId,date:e.date,url:stationHistorySource+'/'+e.sourceId});
 }
 for(const e of x?.stationIdentities??[])if(keys.has(e.providerKey))add('history','Historical identity only',
  line(e.name,e.street,e.city,e.state,e.zip,'No verified current operations.'),
  {label:'Station archive · '+e.sourceId+' · collected',date:e.date,url:e.sourceUrl});
 const first=(k:string)=>details.find(d=>d.group===k);
 const identity=first('directory');
 const review=operators[0];
 const subject=identity?.value??line(p.name,p.city,ref.state);
 const evidence=(d:Detail)=>line(d.value,d.source.date??undefined);
 function question(group:string,title:string,role:string,reason:string,ask:string,request:string){
  return {group,title,role,reason,ask,request};
 }
 function select(){
  const check=staffingChecks[0];
  if(check)return question('staffing','Confirm unit staffing','Operations chief',check.reason,check.ask,check.request);
  if(review)return question('operator',review.title,review.role,review.reason,review.ask,review.request);
  if(inactive)return question('inactive','Check the registered organization','Registry or contracting office',subject,
   'Which organization succeeded this NPI, if any, and who holds the current service agreement?','Current enrollment and dated transfer record');
  const service=first('designation');
  if(service&&(s?.conflictingMedicalScope||s?.noMedicalReported)){
   const scope=details.find(d=>d.group==='designation'&&/^no\s+medical(?:$| · )/i.test(d.value))??service;
   const rescue=first('rescueReports');
   return question('scope','Confirm response responsibilities','Operations chief',
    line(evidence(scope),rescue&&rescue.label+' · '+rescue.value),
    'Who responds to medical incidents in this area? Which organization supplies crews and equipment?',
    'Current response agreement and the effective date for each station');
  }
  const funding=first('funding')??first('contract');
  if(funding)return question(funding.group,'Follow the reported funding','Contracts or grants office',evidence(funding),
   funding.group==='contract'?'Who delivered the contracted work, and who owns any equipment used?':'Which items were approved, and which sites received them?',
   funding.group==='contract'?'Scope of work and named end user':'Approved project scope and receipt records');
  const rate=first('rate');
  if(rate)return question('rate','Separate the payer and the operator','Contract administrator',evidence(rate),
   'Who sets these rates, who staffs the units and who controls the equipment budget?','Current schedule and service agreement');
  const oversight=first('oversight');
  if(oversight)return question('oversight','Find the clinical review lead','Medical director or quality lead',evidence(oversight),
   'Who reviews resuscitation performance today? Can the team separate adult and pediatric cases by reporting period?',
   'Aggregate quality report with eligible cases, outcomes and reporting period');
  if(service){
   const advanced=s?.clinical.some(l=>l==='ALS'||l==='Paramedic'||l==='ALS Advanced');
   const basic=s?.clinical.some(l=>l==='BLS'||l==='EMR'||l==='EMT');
   const ask=advanced?'Which units carry monitors for 12-lead acquisition, and who sets the replacement schedule?':
    basic?'Which crews carry AEDs, and how is rhythm data handed off to the receiving team?':
    'Who staffs each response unit, and which agency supplies its clinical equipment?';
   return question('designation','Check the reported service','Operations or training lead',evidence(service),ask,
    'Current unit roster, service authorizations and dated equipment list');
  }
  const ems=first('emsStaff');
  if(ems)return question('emsStaff','Check crew assignments','Training officer',evidence(ems),
   'Which units do the listed EMS personnel staff, and who supplies their monitors or AEDs?','Dated staffing and unit assignments');
  const pay=first('transportBilling')??first('medicaid')??first('otherBilling')??first('enrollment');
  if(pay)return question(pay.group,'Establish who staffed the service','Billing or contracts lead',evidence(pay),
   'Which agency operated under this billing arrangement, and which organization makes equipment decisions today?',
   'Operator agreement and current purchasing contact');
  const registration=first('registration')??first('roster')??first('credential')??first('practice');
  if(registration)return question(registration.group,'Check the operating identity','Agency administrator',evidence(registration),
   'Is this an operating agency, a billing office or a related organization? Where are response units based?',
   'Current operating license and service locations');
  const activity=first('rescueReports')??first('activity');
  if(activity)return question('activity','Clarify incident coverage','Incident reporting lead',evidence(activity),
   'Were any medical responses included in this report? Which agency covers those calls today?','Separate EMS response totals and the reporting period');
  const history=first('history');
  if(history)return question('history','Check the historical site','Operations lead',evidence(history),
   'What changed at this location since the archived record? Which agency supplies the units today?','Current station list and apparatus assignments');
  const staff=first('staff')??first('department')??first('fire');
  if(staff)return question(staff.group,'Check station responsibilities','Operations chief',evidence(staff),
   'Which locations are staffed today? Who handles equipment standards and purchases for each site?','Current station and unit assignments');
  return question('directory','Verify the directory listing','Agency administrator',subject,
   'Does this listing identify the operating organization? Who provides emergency response here and manages equipment purchases?',
   'Current operating name, service area and direct contact');
 }
 return {route:[ref.state,ref.source,ref.id].join('/'),operators,pending,details,staffingChecks,lead:select()};
}
