/** Public contract deliberately excludes professional identifiers, names, and affiliations. */
export type PhysicianCandidateCoverage = {schemaVersion:1;scope:'state-only-unconfirmed-candidate-rows';observedOn:string;candidateRows:number;states:Record<string,number>};
const stateCodes=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
export function validatePhysicianCandidateCoverage(raw:unknown):PhysicianCandidateCoverage{
 const value=raw as PhysicianCandidateCoverage|null;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='candidateRows,observedOn,schemaVersion,scope,states'||
 value.schemaVersion!==1||value.scope!=='state-only-unconfirmed-candidate-rows'||typeof value.observedOn!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.observedOn)||
 !Number.isSafeInteger(value.candidateRows)||value.candidateRows<0||!value.states||typeof value.states!=='object'||Array.isArray(value.states)||
 Object.entries(value.states).some(([state,count])=>!stateCodes.has(state)||!Number.isSafeInteger(count)||count<=0)||
 Object.values(value.states).reduce((n,count)=>n+count,0)!==value.candidateRows)throw Error('Invalid unconfirmed candidate coverage');
 return value;
}
export function physicianCandidateCount(value:PhysicianCandidateCoverage,state='all',county?:string){
 if(county)return undefined;
 return state==='all'?value.candidateRows:stateCodes.has(state)?value.states[state]??0:undefined;
}
