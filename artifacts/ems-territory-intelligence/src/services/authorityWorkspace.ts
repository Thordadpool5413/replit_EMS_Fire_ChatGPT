import {authorityIdentityMaterial} from '../../../../shared/authorityIdentity.mjs';
import type {Agency} from '../types';
export {authorityIdentityMaterial};
export async function authorityBindingForAgency(agency:Agency){
 const material=authorityIdentityMaterial(agency);
 if(material===undefined)throw Error('Saved account identity unavailable.');
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(material)))].map(v=>v.toString(16).padStart(2,'0')).join('');
}
export async function loadAuthorityWorkspace(agency:Agency,coverage=false,signal?:AbortSignal,fetcher:typeof fetch=fetch){
 const identity=await authorityBindingForAgency(agency);
 signal?.throwIfAborted();
 const path='/api/agencies/'+encodeURIComponent(agency.id)+'/authority'+(coverage?'-coverage':'')+'?'+new URLSearchParams({identity});
 const r=await fetcher(path,{credentials:'include',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(typeof e.error==='string'?e.error:'Authority records unavailable.');}
 const result=await r.json();
 if(!result||typeof result!=='object'||Array.isArray(result)||result.identity!==identity)throw Error('Authority account identity mismatch.');
 if(coverage){
  if(result.agencyId!==agency.id||result.name!==agency.name||result.stateCode!==agency.stateCode)throw Error('Authority coverage account mismatch.');
  if(typeof result.complete!=='boolean'||!Number.isSafeInteger(result.recentReviewed)||result.recentReviewed<0||!Array.isArray(result.roles)||!result.roles.every((v:unknown)=>typeof v==='string'))throw Error('Invalid authority coverage.');
 }else{
  if(typeof result.canWrite!=='boolean'||typeof result.more!=='boolean'||!Number.isSafeInteger(result.withheld)||result.withheld<0||!Array.isArray(result.rows)||result.rows.length>100)throw Error('Invalid authority evidence list.');
  if(result.rows.some((row:Record<string,unknown>)=>!row||typeof row.submissionId!=='string'||typeof row.canReview!=='boolean'||![null,'accepted','rejected'].includes(row.decision as string|null)||!row.observation||typeof row.observation!=='object'))throw Error('Invalid authority evidence row.');
 }
 return result;
}
