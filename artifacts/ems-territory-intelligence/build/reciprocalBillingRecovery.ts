import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {readFile} from './directBuildReads';
import type {SourceDirectoryRecord} from '../src/services/nationalSourceDirectory';
import {validateNpiCheckDigit} from '../src/services/npiVerificationService';

export const reciprocalBillingReportSha='1d3cef364553555c883bfa9646814a9e5c6afccbcf82452387cef17ff034dc4d';
const archiveSha='cdcf7a2906f271c997d4699a0fe8b9a807c6ee304ba3579cfa19a32edd00eb1f';
export const reciprocalBillingPairCount=307;
export const reciprocalBillingCorroborationUrl='https://apps.usfa.fema.gov/registry/api/download/national';
export type NativeBillingPair={
 key:string;donorPrimaryKey:string;state:string;primaryName:string;donorOriginalName:string;
 nativeCountyBinding:{countyFips:string}|null;
 nameBasis:{rule:string;cmsNameField:string;cmsNativeName:string;usfaNativeName:string};
 reciprocalPhoneOwners:{cmsType2AmbulanceOrganizations:number;usfaNativeDepartments:number};
 cmsNativeRecord:{npi:string;name:string;native:Record<string,string>;primaryAddress:{state:string;city:string;postalCode:string;country:string}};
 usfaNativeRecord:{sourceRowNumber:number;native:Record<string,string>};
};
const hash=(v:Uint8Array)=>createHash('sha256').update(v).digest('hex');
const norm=(v:string|undefined)=>(v??'').normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g,'');
const zip=(v:string|undefined)=>v?.trim().match(/^(\d{5})(?:-?\d{4})?$/)?.[1];
export async function loadNativeBillingPairs():Promise<NativeBillingPair[]>{
 const root=new URL('../../../scripts/data/evidence/primary-nppes-phone-dba-identity/2026-11-26/',import.meta.url);
 const manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'));
 const bytes=await readFile(new URL('original.zip',root));
 assert.equal(hash(bytes),archiveSha,'Pinned reciprocal identity archive');
 assert.equal(manifest.archiveSha256,archiveSha);
 assert.equal(manifest.reportSha256,reciprocalBillingReportSha);
 assert.equal(manifest.candidatePairCount,reciprocalBillingPairCount);
 const files=unzipSync(bytes);assert.deepEqual(Object.keys(files),['report.json']);
 const raw=files['report.json'];assert.equal(hash(raw),reciprocalBillingReportSha);
 const report=JSON.parse(strFromU8(raw));
 assert.equal(report.schemaVersion,3);
 assert.equal(report.identityProfile,'native-dba-reference');
 const pairs=report.candidatePairs as NativeBillingPair[];
 assert.equal(pairs.length,reciprocalBillingPairCount);
 assert.equal(new Set(pairs.map(p=>p.key)).size,pairs.length);
 for(const p of pairs){
  assert.equal(p.key,'NPI:'+p.cmsNativeRecord.npi);
  assert.ok(p.donorPrimaryKey.startsWith('FDID:'+p.state+':'));
  assert.equal(p.donorPrimaryKey,'FDID:'+p.usfaNativeRecord.native['HQ state']+':'+p.usfaNativeRecord.native.FDID);
  assert.equal(p.cmsNativeRecord.native.NPI,p.cmsNativeRecord.npi);
  assert.equal(p.cmsNativeRecord.native['Entity Type Code'],'2');
  assert.equal(p.reciprocalPhoneOwners.cmsType2AmbulanceOrganizations,1);
  assert.equal(p.reciprocalPhoneOwners.usfaNativeDepartments,1);
 }
 return pairs;
}

export type ReciprocalBillingDecision={
 npi:string;state:string;target:string;nameRule:string;
 status:'no-retained-payer'|'source-identity-mismatch'|'target-unavailable'|'existing-relationship'|'conflicting-relationship'|'county-unconfirmed'|'name-scope-review'|'payer-scope-review'|'linked';
 payerBasis:'ground-emergency-medicare'|'positive-medicaid-land-taxonomy'|'none';
 route?:{state:string;route:string};
};
type ReviewInput={
 pair:NativeBillingPair;nppes?:SourceDirectoryRecord;usfa?:SourceDirectoryRecord;
 target?:{name:string;county?:string;route:string};activeNppesName?:string;
 hasRetainedPayer:boolean;medicare?:{state:string;groundEmergency2024:boolean};positiveMedicaid:boolean;
 targetPairCount:number;existingSame:boolean;reserved:boolean;
};
/** Existing verified relationships always win. Only a complete native name/DBA
 * pair with intact current registry identity and a corroborated ground payer
 * role can fill an empty billing-only link. A payer does not create an operator. */
export function reviewReciprocalBilling(x:ReviewInput):ReciprocalBillingDecision{
 const p=x.pair,npi=p.cmsNativeRecord.npi,src=p.cmsNativeRecord.primaryAddress,fire=p.usfaNativeRecord.native,n=x.nppes,u=x.usfa;
 const land=Object.entries(p.cmsNativeRecord.native).some(([k,v])=>/^Healthcare Provider Taxonomy Code_\d+$/.test(k)&&v==='3416L0300X');
 const ground=Object.entries(p.cmsNativeRecord.native).some(([k,v])=>/^Healthcare Provider Taxonomy Code_\d+$/.test(k)&&['341600000X','3416L0300X'].includes(v));
 const payerBasis:ReciprocalBillingDecision['payerBasis']=ground&&x.medicare?.state===p.state&&x.medicare.groundEmergency2024?'ground-emergency-medicare':
   land&&!x.medicare&&x.positiveMedicaid?'positive-medicaid-land-taxonomy':'none';
 const base={npi,state:p.state,target:p.donorPrimaryKey,nameRule:p.nameBasis.rule,payerBasis};
 const decide=(status:ReciprocalBillingDecision['status'],route?:ReciprocalBillingDecision['route']):ReciprocalBillingDecision=>({...base,status,...(route?{route}:{})});
 if(!x.hasRetainedPayer)return decide('no-retained-payer');
 if(!validateNpiCheckDigit(npi).isValid||!n||n[0]!=='nppes:'+npi||n[1]!=='NPPES'||n[3]!==p.state||n[9]||
    !norm(p.primaryName)||norm(n[2])!==norm(p.primaryName)||norm(n[2])!==norm(p.cmsNativeRecord.name)||norm(n[2])!==norm(x.activeNppesName)||
    src.state!==p.state||!['','US'].includes(src.country)||!norm(src.city)||norm(n[4])!==norm(src.city)||!zip(src.postalCode)||zip(n[5])!==zip(src.postalCode))
  return decide('source-identity-mismatch');
 const expectedId='usfa:'+p.donorPrimaryKey.slice(5),expectedRoute='registry/'+expectedId;
 if(!x.target||x.target.route!==expectedRoute||!u||u[0]!==expectedId||u[1]!=='USFA'||u[3]!==p.state||
    !norm(p.donorOriginalName)||norm(u[2])!==norm(p.donorOriginalName)||norm(u[2])!==norm(fire['Fire dept name'])||norm(x.target.name)!==norm(u[2])||
    !norm(fire['HQ city'])||norm(u[4])!==norm(fire['HQ city'])||!zip(fire['HQ zip'])||zip(u[5])!==zip(fire['HQ zip']))
  return decide('target-unavailable');
 const route={state:p.state,route:expectedRoute};
 if(x.existingSame)return decide('existing-relationship',route);
 if(x.reserved||x.targetPairCount!==1)return decide('conflicting-relationship',route);
 if(!p.nativeCountyBinding?.countyFips||x.target.county!==p.nativeCountyBinding.countyFips)return decide('county-unconfirmed',route);
 if(p.nameBasis.rule!=='normalized-complete-native-name')return decide('name-scope-review',route);
 if(payerBasis==='none')return decide('payer-scope-review',route);
 return decide('linked',route);
}
