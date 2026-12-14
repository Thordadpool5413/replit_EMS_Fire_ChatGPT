import {readFileSync} from './directBuildReads';
import assert from 'node:assert/strict';
import type {DirectoryProvider} from '../src/services/providerCatalog';
import {departmentProfile,profileSourceKey,departmentAliases} from '../src/services/departmentIdentity';
import type {FederalGrantArchiveGroup} from '../src/services/retainedFederalGrantArchive';
import type {OpenFemaAfgRow} from '../src/services/openFemaAfgAwards';
import {bindReviewedFemaRecipients,type ReviewedFemaRecipient} from './reviewedFemaRecipientContract';
const file=JSON.parse(readFileSync(new URL('./data/reviewed-fema-recipient-links.json',import.meta.url),'utf8')) as {schemaVersion:number;records:ReviewedFemaRecipient[]};
assert.equal(file.schemaVersion,1);
assert.equal(new Set(file.records.map(r=>r.recordId)).size,file.records.length);
export function reviewedFemaRecipientLinks(state:string,rows:DirectoryProvider[],originals:readonly OpenFemaAfgRow[],archive:ReadonlyMap<string,FederalGrantArchiveGroup>){
 return bindReviewedFemaRecipients(state,rows,originals,archive,file.records,{
  canonicalKey:p=>profileSourceKey(departmentProfile(p.ref)),
  nativeKey:p=>profileSourceKey(p.ref),
  aliases:departmentAliases,
 });
}
