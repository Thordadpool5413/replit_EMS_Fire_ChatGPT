import roster from '../data/stateNativeEmsRosters.json';
import type {ServiceClassificationObservation} from './providerServiceClassification';

type Ref={state:string;source:string;id:string};
type NameLink={name:string;row:number;license:string;authority:string};
const byProfile=new Map<string,NameLink>();
for(const [state,data] of Object.entries(roster.states)){
 if(!('exactNativeLinks' in data))continue;
 for(const link of data.exactNativeLinks){
  if(!('operatingName' in link)||link.matchBasis!=='unique-nppes-dba-city')continue;
  const key=state+'/nppes:'+link.key.slice(4);
  if(!link.operatingName||typeof link.otherNameRow!=='number'||!/^NPI:[12]\d{9}$/.test(link.key)||byProfile.has(key))throw Error('Invalid operating name linkage');
  byProfile.set(key,{name:link.operatingName,row:link.otherNameRow,license:link.licenseId,authority:data.source.authority});
 }
}
export function operatingName(ref:Ref){
 return ref.source==='registry'?byProfile.get(ref.state+'/'+ref.id)?.name:undefined;
}
export function rosterIdentity(ref:Ref,o:ServiceClassificationObservation){
 const link=ref.source==='registry'&&byProfile.get(ref.state+'/'+ref.id);
 if(!link||link.license!==o.credentialId||!o.basis.startsWith(ref.state.toLowerCase()+'-')||o.source!==link.authority)return;
 return 'Operating name · '+link.name+' · NPI '+ref.id.slice(6)+' · NPPES type 3, row '+link.row+' · Matched by operating name and city. Confirm current operator and service scope.';
}
