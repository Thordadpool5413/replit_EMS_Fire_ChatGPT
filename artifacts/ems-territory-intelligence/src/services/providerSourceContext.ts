import {callReviewQuestions} from './retainedAccountReview';
import {providerCallPrep} from './providerCallPrep';
import {directoryChecks} from './providerVerification';
import {providerAuthorityLinks} from './procurementAuthorityInventory';
import {commercialPartyEvidence} from './commercialPartyEvidence';
import {collectProductAccountEvidence} from './productAccountQualification';
import type {SourceContext} from './providerSourceContextCore';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
import {reconcilePurchasingLifecycle} from './purchasingLifecycleResolution';
import {qualifyProviderOpportunities} from './opportunityQualification';
import {departmentAliases,departmentProfile,profileSourceKey} from './departmentIdentity';
import {loadDepartmentBrief} from './departmentBrief';
import {loadClassifiedProviderCatalog,exactDirectoryProvider} from './providerCatalog';
import {loadSupplementalPublicEvidenceResult,supplementalSourceLabels} from './supplementalPublicEvidence';
import {projectPublicFields,projectSupplementalFields,type PublicBrief} from './publicFieldLineage';
import {providerProfileHref,type ProviderProfileRef} from '../navigation/providerProfileUrl';
import {providerRateSchedule} from './retainedRosterReview';
import {transportBillingRows,billingRowText} from './cmsAmbulanceEvidence';
import {billingQuestion,makeContext,assertProjectionDelivery,uniqueProvider,normalizedSourceKey} from './providerSourceContextCore';
import {reviewedProviderGeography} from './reviewedProviderGeography';
import {loadProviderResearchCandidates} from './providerResearchCandidates';
export * from './providerSourceContextCore';
export function assertBriefBinding(ref:ProviderProfileRef,brief:PublicBrief){
 if(brief.geographyCandidates!==undefined&&JSON.stringify(brief.geographyCandidates)!==JSON.stringify(reviewedProviderGeography(ref)))throw Error('Reviewed geography evidence differs from canonical provider');
 const key=profileSourceKey(ref);
 if(brief.ops&&brief.ops.registryKey!==key)throw Error('USFA operations identity differs from the canonical provider');
 const allowed=new Set([key,...departmentAliases(ref.state,key)].map(normalizedSourceKey));
 for(const row of brief.nerisDepartmentNative??[]){
  if(row.jurisdiction!==ref.state||!allowed.has(normalizedSourceKey(row.nativeKey)))throw Error('Native NERIS department differs from canonical provider: '+row.nativeKey);
 }
 for(const metric of [...(brief.publicActivity??[]),...(brief.nerisActivity??[]),...(brief.evidence?.operations??[])]){
  const source=metric.nativeOperationalSource;
  if(!source)continue;
  if(source.jurisdiction!==ref.state||!allowed.has(normalizedSourceKey(source.nativeKey)))throw Error('Native incident source differs from canonical provider: '+source.nativeKey);
 }
 for(const candidate of [brief.evidence?.registryKey,brief.evidenceRegistryKey,...(brief.records??[]).map(r=>r.registryKey)]){
  if(candidate&&!allowed.has(normalizedSourceKey(candidate)))throw Error('Public brief identity differs from the canonical provider: '+candidate);
 }
}
export function buildProviderSourceContext(ref:ProviderProfileRef,brief:PublicBrief|undefined,supplemental:unknown,unavailable:string[]=[]){
 if(brief)assertBriefBinding(ref,brief);
 const projections=[...(brief?[projectPublicFields(brief)]:[]),...(supplemental?[projectSupplementalFields(supplemental)]:[])];
 const c=makeContext(ref,providerProfileHref(ref),projections,[...(brief?.unavailable??[]),...unavailable]);
 assertProjectionDelivery(c,projections);
 // Supplemental delivery remains independent of the brief. An unavailable brief
 // cannot suppress the four research assessments or available supplemental facts.
 const billingReview=(brief?.medicare??[]).flatMap(edition=>{
  if(!edition)return [];
  const rows=transportBillingRows(edition);
  return rows.length?[billingQuestion(ref,{label:'Original Medicare Part B',date:String(edition.reportingYear),url:edition.sourceUrl},
   edition.npi,'Historical transport billing',rows.map(billingRowText).join(', '))]:[];
 });
 const rate=providerRateSchedule(ref);
 if(rate)billingReview.push(billingQuestion(ref,{label:rate.source.authority,date:rate.source.observedOn,url:rate.source.directoryUrl},
  rate.npi,'Ground ambulance rate schedule',rate.name+' · Effective '+rate.effective+' · '+rate.codes.join(', ')));
 return attachCommercialContext({...c,billingReview},brief?.evidence);
}
/** The same qualification inputs are evaluated in the population build and runtime. */
export function attachCommercialContext(c:SourceContext,evidence:ProviderEvidence|undefined):SourceContext{
 const authorities=providerAuthorityLinks(evidence);
 return {...c,commercialQualification:qualifyProviderOpportunities(evidence?.equipment??[]),procurementAuthorities:authorities,purchasingLifecycle:reconcilePurchasingLifecycle(evidence),commercialParties:commercialPartyEvidence(evidence,authorities),productAccountEvidence:collectProductAccountEvidence(c.observations)};
}
export async function loadProviderSourceContext(input:ProviderProfileRef){
 const rows=await loadClassifiedProviderCatalog(input.state);
 const ref=uniqueProvider(rows,departmentProfile(input));
 const provider=exactDirectoryProvider(rows,ref);
 const serviceClassification=provider?.serviceClassification;
 const [brief,extra,research]=await Promise.allSettled([loadDepartmentBrief(ref),loadSupplementalPublicEvidenceResult(ref),loadProviderResearchCandidates(ref)]);
 if(brief.status==='rejected'&&extra.status==='rejected'&&research.status==='rejected')throw Error('Public source pathways unavailable');
 const failures=[...(brief.status==='rejected'?['Canonical public brief']:[]),...(extra.status==='rejected'?['Supplemental public evidence']:extra.value.unavailable.map(k=>supplementalSourceLabels[k]))];
 if(research.status==='rejected')failures.push('Account research candidates');
 const context=buildProviderSourceContext(ref,brief.status==='fulfilled'?brief.value:undefined,extra.status==='fulfilled'?extra.value.evidence:undefined,failures);
 const callPrep=brief.status==='fulfilled'?providerCallPrep(ref,serviceClassification,brief.value,provider?{
  provider,supplemental:extra.status==='fulfilled'?extra.value.evidence:undefined,
  research:research.status==='fulfilled'?research.value:[],
 }:undefined):undefined;
 return {...context,callPrep,serviceClassification,directoryChecks:provider?directoryChecks(provider):undefined,researchCandidates:callReviewQuestions(ref,research.status==='fulfilled'?research.value:[],callPrep?.review),unavailable:serviceClassification?context.unavailable:[...new Set([...context.unavailable,'Shared provider service classification'])].sort()};
}
