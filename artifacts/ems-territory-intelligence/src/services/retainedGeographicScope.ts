// Shared 50-state and District of Columbia geography contract. No operating service-area inference.
export const stateFips = Object.freeze({AL:'01',AK:'02',AZ:'04',AR:'05',CA:'06',CO:'08',CT:'09',DE:'10',DC:'11',FL:'12',GA:'13',HI:'15',ID:'16',IL:'17',IN:'18',IA:'19',KS:'20',KY:'21',LA:'22',ME:'23',MD:'24',MA:'25',MI:'26',MN:'27',MS:'28',MO:'29',MT:'30',NE:'31',NV:'32',NH:'33',NJ:'34',NM:'35',NY:'36',NC:'37',ND:'38',OH:'39',OK:'40',OR:'41',PA:'42',RI:'44',SC:'45',SD:'46',TN:'47',TX:'48',UT:'49',VT:'50',VA:'51',WA:'53',WV:'54',WI:'55',WY:'56'} as Record<string,string>);
export const fipsState = new Map(Object.entries(stateFips).map(([s,f])=>[f,s]));
export const countyInState=(county:unknown,state:string):county is string=>typeof county==='string'&&/^\d{5}$/.test(county)&&Object.hasOwn(stateFips,state)&&county.slice(0,2)===stateFips[state];
export type RetainedGeographicScope={kind:'national'}|{kind:'state';state:string}|{kind:'county';state:string;county:string};
export function retainedGeographicScope(state?:string,county?:string):RetainedGeographicScope|undefined{
 if(state===undefined)return county===undefined?{kind:'national'}:undefined;
 if(!Object.hasOwn(stateFips,state))return;
 if(county!==undefined)return countyInState(county,state)?{kind:'county',state,county}:undefined;
 return {kind:'state',state};
}
export function retainedGeographicArea(scope:RetainedGeographicScope):string{
 return scope.kind==='national'?'US':scope.kind==='state'?scope.state:scope.county;
}
