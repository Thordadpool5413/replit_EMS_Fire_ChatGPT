import {candidateResearchObservation,reportedServiceResearchObservations,sameProvider,publicSourceUrl,operationalDimension,operationalPreparationKey,type OperationalDimension,type SourceContext,type SourceObservation,type FieldValue,type ProviderRef} from './providerSourceContextCore';
import {commercialActionsForQualifications,commercialActionText} from './commercialTerritoryPlanning';
import {commercialPartyText} from './commercialPartyEvidence';
import {productAccountPlans,productAccountDiscoveryText,productAccountSource,workflowQuestionText,type AccountProductFamily,type ProductWorkflowQuestion} from './productAccountQualification';
export type DiscoveryFact={topic:string;detail:string;source:{label:string;date:string;url:string};commercialBasis?:'qualification'};
export type DiscoveryContextFact=DiscoveryFact&{sourceContext?:SourceObservation;fields?:FieldValue[];researchFamily?:AccountProductFamily;workflowQuestion?:ProductWorkflowQuestion};
const topics:Record<string,string>={equipment:'Equipment',procurement:'Procurement',funding:'Funding',quality:'Quality',operations:'Operations',people:'People',stations:'Stations',claims:'Billing',identity:'Registry',license:'Registry',staff:'Operations',service:'Operations'};

/** Only structured equipment evidence can enter the device comparison, never a
 * grant/contract mention, even when the same model name appears in both. */
export function equipmentComparisonFacts(facts:readonly DiscoveryContextFact[]){
 return facts.filter(f=>f.topic==='Equipment'&&(!f.sourceContext||
  (f.sourceContext.kind==='observation'&&f.sourceContext.scope==='provider'&&f.sourceContext.groupId==='equipment')));
}
export function mergeDiscoverySourceContext(existing:DiscoveryFact[],ref:ProviderRef|undefined,c:SourceContext|undefined,now=Date.now()):DiscoveryContextFact[]{
 const bound=c&&ref&&sameProvider(c.provider.ref,ref)?c:undefined;
 const retained:DiscoveryContextFact[]=bound?bound.observations.filter(o=>o.kind==='observation'&&o.scope!=='source-edition'&&o.scope!=='unresolved').map(o=>({topic:topics[o.category]??'Registry',detail:o.detail,source:o.source,sourceContext:o,fields:o.fields})):[];
 const day=new Date(now).toISOString().slice(0,10);
 // Use the same canonical qualifications as TPS and field coaching. Re-evaluate
 // at the current clock so a cached active notice never becomes a current claim.
 const qualifications:DiscoveryContextFact[]=commercialActionsForQualifications(bound?.commercialQualification??[],day,now).flatMap(action=>{
  const source=action.q.sources[0];
  return source?[{topic:'Capital planning',commercialBasis:'qualification' as const,detail:commercialActionText(action,now)+' · '+action.q.limitations.join(' · '),source}]:[];
 });
 const parties:DiscoveryContextFact[]=(bound?.commercialParties??[]).map(r=>({topic:'Procurement',detail:commercialPartyText(r),source:r.source}));
 const plans=productAccountPlans(bound,now).filter(p=>p.hasResearch);
 const productResearch:DiscoveryContextFact[]=plans.flatMap(p=>{const source=productAccountSource(p);return source?[{topic:p.basis==='exploratory'?(p.workflowQuestions.some(q=>q.kind!=='operational'&&q.kind!=='service-review')?'Quality':'Operations'):'Capital planning',detail:productAccountDiscoveryText(p),source,researchFamily:p.family}]:[];});
 const workflowResearch:DiscoveryContextFact[]=plans.flatMap(p=>p.workflowQuestions.map(q=>({topic:q.kind==='asset-review'?'Equipment':q.kind==='purchase-review'?'Procurement':q.kind==='operational'||q.kind==='service-review'?'Operations':'Quality',detail:workflowQuestionText(q),source:q.sources[0].source,researchFamily:p.family,workflowQuestion:q})));
 const candidateFacts:DiscoveryContextFact[]=(bound?.researchCandidates??[]).map(candidate=>{
  const o=candidateResearchObservation(bound!.provider.ref,candidate);
  return {topic:topics[o.category]??'Registry',detail:o.detail+' · Question: '+o.question,source:o.source,sourceContext:o,fields:o.fields};
 });
 const serviceFacts:DiscoveryContextFact[]= [...reportedServiceResearchObservations(bound),...(bound?.billingReview??[])].map(o=>({topic:o.category==='billing'?'Billing':'Operations',detail:o.detail+' · '+o.limitation+' · Question: '+o.question,source:o.source,sourceContext:o,fields:o.fields}));
 const fallback=bound?.commercialQualification!==undefined?existing.filter(f=>f.commercialBasis!=='qualification'):existing;
 // Do not discard independently loaded dynamic records solely on URL equality.
 const seen=new Set<string>();return [...qualifications,...productResearch,...workflowResearch,...parties,...serviceFacts,...retained,...candidateFacts,...fallback].filter(f=>{const k='sourceContext' in f&&f.sourceContext?(f.sourceContext as SourceObservation).observationId:JSON.stringify([f.topic,f.detail,f.source.label,f.source.date,f.source.url]);if(seen.has(k))return false;seen.add(k);return true;});
}
function oAwardMatch(f:DiscoveryContextFact,query:string){const ids=[...f.detail.matchAll(/\bEMW-\d{4}-[A-Z]{2}-\d+\b/gi)].map(x=>x[0]);for(const v of f.fields??[])if(typeof v.value==='string'&&/^EMW-\d{4}-[A-Z]{2}-\d+$/i.test(v.value))ids.push(v.value);return ids.some(id=>query.includes(id.toLowerCase()));}
const hints:Record<string,string[]>={'Capital planning':['replacement','replace','capital','budget','purchase','procurement','bid','solicitation','award','funding','decision','authority','sell','when'],Equipment:['device','equipment','monitor','aed','defibrillator','ventilator'],Procurement:['purchase','procurement','contract','price','vendor','bid','award','authorization'],Funding:['funding','grant','award','budget'],Quality:['clinical','quality','outcome','physician','medical director'],Billing:['medicare','medicaid','billing','reimbursement','npi','rate','payment'],Stations:['station','fleet','apparatus'],People:['chief','contact','director','authority','stakeholder'],Operations:['operations','response','staffing','calls','incident','rescue','personnel','registered units','capabilities','neris','nfirs','firefighter','annual volume'],Registry:['identity','license','registry']};
const operationalQuery:Record<OperationalDimension,RegExp>={
 fleet:/\b(fleet|apparatus|vehicles?|registered units?|unit counts?|spares?)\b/i,
 staffing:/\b(staffing|personnel|workforce|training|competenc(?:y|ies)|onboarding|refresher|volunteers?|shifts?|firefighters?)\b/i,
 services:/\b(capabilit(?:y|ies)|service levels?|ALS|BLS|transport ventilation|protocols?|scope of practice)\b/i,
 activity:/\b(incidents?|calls?|responses?|call volume|annual volume|NFIRS|NERIS incident|reporting coverage|rescue|EMS volume)\b/i,
 stations:/\b(stations?|locations?|deployment|crew assignments?|logistics)\b/i,
};
/** Search the same retained typed observations that feed the existing source catalog.
 * Do not limit matching to the short display summary, which can omit late fields.
 */
export function matchesDiscoverySourceSearch(f:DiscoveryContextFact,search:string){
 const terms=search.trim().toLowerCase().split(/\s+/).filter(Boolean);
 if(!terms.length)return true;
 const searchable=[f.topic,f.detail,f.source.label,f.source.date,...(f.fields??f.sourceContext?.fields??[]).flatMap(v=>[v.field,v.path,String(v.value)])].join(' ').toLowerCase();
 return terms.every(term=>searchable.includes(term));
}
const queryPhrase=(value:string)=>(value.toLowerCase().match(/[a-z0-9]+/g)??[]).join(' ');
const identifierField=(field:string)=>/(?:^|\.|_)(?:id|identifier|number|key|npi|uei|fain|fdid|piid)$/i.test(field)||/(?:Id|ID|Identifier|Number|Key|Uei|UEI)$/.test(field);
function requestedRetainedField(v:FieldValue,query:string){
 if(/^source\.(?:url|excerpt|label|date)$/.test(v.field))return 0;
 const terminal=v.field.split('.').at(-1)??v.field;
 const raw=String(v.value),value=queryPhrase(raw);
 // Exact source identifiers (contracts, projects, stations, credentials,
 // awards, etc.) outside the original specialized FEMA/NPI cases.
 if(identifierField(terminal)&&raw.length>=5&&raw.length<=120&&value.length>=5&&(/\d/.test(value)||value.length>=8)&&(' '+query+' ').includes(' '+value+' '))return 160;
 const key=queryPhrase(terminal.replace(/([a-z0-9])([A-Z])/g,'$1 $2'));
 const dimensions=['warranty','deployment','maintenance','replacement','purchase','purchasing','acquisition','delivery','expiration','deadline','eligibility','taxonomies','taxonomy','recipient','supplier','solicitation','payment','denial','quantity','manufacturer','model','certificate','credential','license','other name','budget','appropriation','milestone','reimbursement','transport','station','apparatus','staffing','protocol','cohort','denominator'];
 return dimensions.some(word=>key.includes(word)&&(' '+query+' ').includes(' '+word+' '))?20:0;
}
export function serializeDiscoveryCoachFacts(facts:DiscoveryContextFact[],message:string):string[]{
 const query=message.toLowerCase(),normalizedQuery=queryPhrase(query);
 const score=(f:DiscoveryContextFact)=>{
  const d=f.sourceContext&&operationalDimension(f.sourceContext);
  const family=f.researchFamily??(f.sourceContext?.groupId==='equipment-document-references'?f.sourceContext.fields.find(v=>v.field==='family')?.value:f.sourceContext?.groupId==='equipment'?f.sourceContext.fields.find(v=>v.field==='category')?.value:undefined);
  const matches=family==='aed'?/\b(aeds?|defibrillators?|public access)\b/i.test(query):family==='monitor'?/\b(monitors?|defibrillators?|lifepak|zenix)\b/i.test(query):family==='cpr'?/\b(cpr|lucas|autopulse|compressions?)\b/i.test(query):family==='ventilator'?/\b(ventilat\w*|hamilton|z vent)\b/i.test(query):false;
  const requestedWorkflow=!!f.workflowQuestion&&matches;
  const clinicalQuery=/\b(clinical|quality|medical direct\w*|physician|protocol\w*|training|competenc\w*|workflow|outcome\w*)\b/i.test(query);
  const exactAward=oAwardMatch(f,query);
  const intended=f.sourceContext?.fields.find(v=>v.field==='assetContext.capitalProject.intendedApparatus')?.value;
  const phrase=(v:string)=>(v.toLowerCase().match(/[a-z0-9]+/g)??[]).join(' ');
  const exactApparatus=typeof intended==='string'&&!!phrase(intended)&&(' '+phrase(query)+' ').includes(' '+phrase(intended)+' ');
  const billingGroup=f.sourceContext?.groupId??(f.topic==='Medicare'?'medicare':f.topic==='Medicaid'?'medicaid':undefined);
  const requestedPayer=billingGroup==='medicaid'?/\bmedicaid\b/i.test(query):billingGroup==='medicare'?/\bmedicare\b/i.test(query):false;
  const year=f.fields?.find(v=>v.field==='year'||v.field==='reportingYear')?.value;
  const exactYear=requestedPayer&&year!==undefined&&(' '+phrase(query)+' ').includes(' '+String(year)+' ');
  const npi=f.fields?.find(v=>v.field==='npi')?.value;
  const exactNpi=requestedPayer&&typeof npi==='string'&&/^\d{10}$/.test(npi)&&(' '+phrase(query)+' ').includes(' '+npi+' ');
  const retainedMatch=(f.fields??f.sourceContext?.fields??[]).reduce((best,v)=>Math.max(best,requestedRetainedField(v,normalizedQuery)),0);
  return retainedMatch+(requestedWorkflow&&clinicalQuery?72:0)+(f.sourceContext?.groupId==='reported-service-classification'&&operationalQuery.services.test(query)?64:0)+(requestedPayer?48:0)+(exactYear?80:0)+(exactNpi?80:0)+(exactApparatus?120:0)+(exactAward?120:0)+(f.topic==='Capital planning'&&/\b(replace\w*|capital|budget|purchas\w*|procurement|bid|solicitation|award|funding|sell|opportunit\w*)\b/i.test(query)?64:0)+(hints[f.topic]??[]).filter(w=>query.includes(w)).length*4+Number(!!f.sourceContext)+(d&&operationalQuery[d].test(query)?32:0)+(matches?40:0)+(matches&&f.sourceContext?.fields.some(v=>v.field==='assetContext.scope')?8:0);
 };
 // Retain all projected rows in the visible source catalog. Equivalent native
 // metric projections must not crowd out independent evidence in the AI budget.
 const seenOperational=new Set<string>();
 const seenWorkflow=new Set<string>();let workflowCount=0;
 return facts.map((f,i)=>({f,i,score:score(f)})).sort((a,b)=>b.score-a.score||a.i-b.i).filter(({f})=>{
  if(f.workflowQuestion){
   const q=f.workflowQuestion;
   const key=q.id.split('/').slice(1).join('/')+'|'+q.sources[0].observationId;
   if(workflowCount>=3||seenWorkflow.has(key))return false;
   workflowCount++;seenWorkflow.add(key);
  }
  const key=f.sourceContext&&operationalPreparationKey(f.sourceContext);
  if(!key)return true;
  if(seenOperational.has(key))return false;
  seenOperational.add(key);return true;
 }).slice(0,12).map(({f})=>{
  const o=f.sourceContext;const safe=(s:string,n:number)=>s.replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,n);
  const url=publicSourceUrl(f.source.url)??'Source URL unreported';
  // The identity, limitations and date are prioritized, and truncation never silently clips a numeric field.
  const dimension=o&&operationalDimension(o);
  const prefix=[safe(f.topic,60),safe(f.source.label,150),safe(f.source.date,80),safe(url,300),o?`${o.sourceRecordId} ${o.observationId} ${o.revisionId}`:f.workflowQuestion?'Derived verification question, not an observation':'Dynamic source; verify scope',safe(o?.limitation??'Source-reported record only; do not infer agency outcomes, current inventory or buying intent.',dimension?400:260)].join(' | ');
  let out=prefix;
  if(f.workflowQuestion){
   const q=f.workflowQuestion;
   // Reserve both primary and corroborating source identity before optional detail.
   const links=q.sources.slice(0,2).map(source=>source.sourceRecordId+' '+source.observationId+' '+source.revisionId+' '+safe(source.source.date,60));
   let head=[safe(f.topic,60),'Derived verification question, not an observation',safe(q.role,90)+': '+safe(q.question,330),safe(q.limitations,300),...links].join(' | ');
   const optional=[safe(f.source.label,110),url,...(q.sources.length>1&&q.sources[1].source.url!==url?[q.sources[1].source.url]:[]),q.sources.length>2?'Additional supporting observations: '+(q.sources.length-2)+'. See full account assessment.':'','Original supporting context: '+safe(q.sources[0].detail,200)];
   for(const part of optional){if(part&&head.length+part.length+3<=1800)head+=' | '+part;}
   return head;
  }
  if(o){const prioritized=(v:FieldValue)=>requestedRetainedField(v,normalizedQuery)>0||v.field==='assetContext.capitalProject.intendedApparatus'||/^(federalGrantArchive\.|federalGrantDetail\.|federalAwardDetail\.|identityReview\.)/.test(v.field)&&/(awardNumber|award_id_fain|recipient_uei|recipientUei|action_date|federal_action_obligation|modification_number|obligation|outlay|method|authority|description|limitation|status|opportunityDisposition)$/i.test(v.field);
   const fields=[...o.fields.filter(prioritized),...o.fields.filter(v=>!prioritized(v)&&(v.field.startsWith('assetContext.')||/^(amount|quantity|family|matchedText|sourceField|role|contractStartsOn|contractEndsOn|title|status|model|manufacturer|eventDate|amountBasis|transactionId|npi|reportingYear|reportingPeriod|label|value|unit|rate_type|claimLines|paidCents)$/i.test(v.field))),...o.fields.filter(v=>!prioritized(v)&&!v.field.startsWith('assetContext.')&&!/^(amount|quantity|family|matchedText|sourceField|role|contractStartsOn|contractEndsOn|title|status|model|manufacturer|eventDate|amountBasis|transactionId|npi|reportingYear|reportingPeriod|label|value|unit|rate_type|claimLines|paidCents)$/i.test(v.field))];for(const v of fields){if(/^source\./.test(v.field))continue;const part=' | '+safe(v.path,120)+': '+String(v.value).replace(/[\u0000-\u001f\u007f]/g,' ');if(out.length+part.length+55<=1800)out+=part;}
   if(dimension){const q=' | Discovery question: '+safe(o.question,320);if(out.length+q.length+48<=1800)out+=q;}
   if(out.length+48<=1800)out+=' | See full retained values in Sources.';
  }else {
   // Dynamic records keep their native IDs, zero values and other requested
   // fields whole rather than relying on an arbitrarily truncated description.
   const fields=[...(f.fields??[])].sort((a,b)=>requestedRetainedField(b,normalizedQuery)-requestedRetainedField(a,normalizedQuery));
   for(const v of fields){const part=' | '+safe(v.path,120)+': '+String(v.value).replace(/[\u0000-\u001f\u007f]/g,' ');if(out.length+part.length+180<=1800)out+=part;}
   const detail=safe(f.detail,Math.max(0,1800-out.length-3));if(detail)out+=' | '+detail;
  }
  return out.slice(0,1800);
 });
}
