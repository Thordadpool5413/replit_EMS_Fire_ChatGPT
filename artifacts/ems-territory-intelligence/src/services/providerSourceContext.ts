import {providerAuthorityLinks} from './procurementAuthorityInventory';
import {commercialPartyEvidence} from './commercialPartyEvidence';
import {reconcilePurchasingLifecycle} from './purchasingLifecycleResolution';
import {qualifyProviderOpportunities} from './opportunityQualification';
import {departmentAliases,departmentProfile,profileSourceKey} from './departmentIdentity';
import {loadDepartmentBrief} from './departmentBrief';
import {loadProviderCatalog} from './providerCatalog';
import {loadSupplementalPublicEvidenceResult,supplementalSourceLabels} from './supplementalPublicEvidence';
import {projectPublicFields,projectSupplementalFields,type PublicBrief} from './publicFieldLineage';
import {providerProfileHref,type ProviderProfileRef} from '../navigation/providerProfileUrl';
import {makeContext,assertProjectionDelivery,uniqueProvider,normalizedSourceKey} from './providerSourceContextCore';
import {reviewedProviderGeography} from './reviewedProviderGeography';
export * from './providerSourceContextCore';
export function assertBriefBinding(ref:ProviderProfileRef,brief:PublicBrief){
 if(brief.geographyCandidates!==undefined&&JSON.stringify(brief.geographyCandidates)!==JSON.stringify(reviewedProviderGeography(ref)))throw Error('Reviewed geography evidence differs from canonical provider');
 const key=profileSourceKey(ref),allowed=new Set([key,...departmentAliases(ref.state,key)].map(normalizedSourceKey));
 for(const candidate of [brief.evidence?.registryKey,brief.evidenceRegistryKey,...(brief.records??[]).map(r=>r.registryKey)]){
  if(candidate&&!allowed.has(normalizedSourceKey(candidate)))throw Error('Public brief identity differs from the canonical provider: '+candidate);
 }
}
export function buildProviderSourceContext(ref:ProviderProfileRef,brief:PublicBrief|undefined,supplemental:unknown,unavailable:string[]=[]){
 if(brief)assertBriefBinding(ref,brief);
 const projections=[...(brief?[projectPublicFields(brief)]:[]),...(supplemental?[projectSupplementalFields(supplemental)]:[])];
 const c=makeContext(ref,providerProfileHref(ref),projections,[...(brief?.unavailable??[]),...unavailable]);
 assertProjectionDelivery(c,projections);
 const authorities=brief?providerAuthorityLinks(brief.evidence):undefined;
 return {...c,commercialQualification:brief?qualifyProviderOpportunities(brief.evidence?.equipment??[]):undefined,procurementAuthorities:authorities,purchasingLifecycle:brief?reconcilePurchasingLifecycle(brief.evidence):undefined,commercialParties:brief?commercialPartyEvidence(brief.evidence,authorities):undefined};
}
export async function loadProviderSourceContext(input:ProviderProfileRef){
 const ref=uniqueProvider(await loadProviderCatalog(input.state),departmentProfile(input));
 const [brief,extra]=await Promise.allSettled([loadDepartmentBrief(ref),loadSupplementalPublicEvidenceResult(ref)]);
 if(brief.status==='rejected'&&extra.status==='rejected')throw Error('Both public source pathways unavailable');
 const failures=[...(brief.status==='rejected'?['Canonical public brief']:[]),...(extra.status==='rejected'?['Supplemental public evidence']:extra.value.unavailable.map(k=>supplementalSourceLabels[k]))];
 return buildProviderSourceContext(ref,brief.status==='fulfilled'?brief.value:undefined,extra.status==='fulfilled'?extra.value.evidence:undefined,failures);
}
