// Retained geographic counts are not owned equipment or distance-based observations.
const stateFips = Object.freeze({AL:'01',AK:'02',AZ:'04',AR:'05',CA:'06',CO:'08',CT:'09',DE:'10',DC:'11',FL:'12',GA:'13',HI:'15',ID:'16',IL:'17',IN:'18',IA:'19',KS:'20',KY:'21',LA:'22',ME:'23',MD:'24',MA:'25',MI:'26',MN:'27',MS:'28',MO:'29',MT:'30',NE:'31',NV:'32',NH:'33',NJ:'34',NM:'35',NY:'36',NC:'37',ND:'38',OH:'39',OK:'40',OR:'41',PA:'42',RI:'44',SC:'45',SD:'46',TN:'47',TX:'48',UT:'49',VT:'50',VA:'51',WA:'53',WV:'54',WI:'55',WY:'56'} as Record<string,string>);
const fipsState = new Map(Object.entries(stateFips).map(([s,f])=>[f,s]));
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const countyInState=(county:unknown,state:string):county is string=>typeof county==='string'&&/^\d{5}$/.test(county)&&Object.hasOwn(stateFips,state)&&county.slice(0,2)===stateFips[state];
export type AedInventory={schemaVersion:1;source:'OpenStreetMap';sourceDate:string;sourceRows:number;unassigned:number;byState:Record<string,number>;byCounty:Record<string,number>};
export type AedScope={kind:'state';state:string}|{kind:'county';state:string;county:string};
export function parsePublicAedInventory(value:unknown):AedInventory{
 if(!record(value)||value.schemaVersion!==1||value.source!=='OpenStreetMap'||typeof value.sourceDate!=='string'||!Number.isFinite(Date.parse(value.sourceDate))||!count(value.sourceRows)||!count(value.unassigned)||!record(value.byState)||!record(value.byCounty))throw Error('Invalid public AED inventory snapshot');
 const states=value.byState,counties=value.byCounty,totals=new Map<string,number>();
 if(Object.keys(states).length!==Object.keys(stateFips).length||Object.keys(stateFips).some(s=>!Object.hasOwn(states,s)||!count(states[s])))throw Error('Invalid public AED state counts');
 for(const [county,n] of Object.entries(counties)){
  const state=fipsState.get(county.slice(0,2));
  if(!state||!countyInState(county,state)||!count(n))throw Error('Invalid public AED county count');
  totals.set(state,(totals.get(state)??0)+n);
 }
 let assigned=0;
 for(const [state,n] of Object.entries(states)){
  if(!count(n)||n!==(totals.get(state)??0))throw Error('Public AED county/state total mismatch');
  assigned+=n;
 }
 if(!Number.isSafeInteger(assigned)||assigned+value.unassigned!==value.sourceRows)throw Error('Public AED national total mismatch');
 return value as AedInventory;
}
export function resolveRegionalAedScope(state:string,county:string|undefined,nerisId:string|undefined,headquarters:Readonly<Record<string,string>>|undefined,profile:boolean):AedScope|undefined{
 if(!Object.hasOwn(stateFips,state))return;
 if(county!==undefined)return countyInState(county,state)?{kind:'county',state,county}:undefined;
 if(nerisId){
  if(!/^FD\d{8}$/.test(nerisId)||nerisId.slice(2,4)!==stateFips[state]||!headquarters||!Object.hasOwn(headquarters,nerisId))return;
  const reported=headquarters[nerisId];
  return countyInState(reported,state)?{kind:'county',state,county:reported}:undefined;
 }
 // A profile cannot substitute a state total for missing local geography.
 return profile?undefined:{kind:'state',state};
}
export function regionalAedCount(inventory:AedInventory|undefined,scope:AedScope|undefined):number|undefined{
 if(!inventory||!scope)return;
 const rows=scope.kind==='county'?inventory.byCounty:inventory.byState,key=scope.kind==='county'?scope.county:scope.state;
 return Object.hasOwn(rows,key)?rows[key]:undefined;
}
