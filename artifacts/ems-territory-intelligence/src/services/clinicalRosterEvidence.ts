import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
// These records describe source-reported oversight, not verified canonical
// provider assignments or verified individual physician identities.
export type HeldClinicalRosterRecord={
 id:string; state:'MO'|'OH'; agency:string; person:string; role:string;
 sourceUrl:string; observedOn:string; disposition:string;
 credential?:string; rosterScope?:string; classification?:string;
 street?:string; city?:string; zip?:string; reportedState?:string; reportedCounty?:string;
 sourceCounty?:string;
};
export function scopedHeldClinicalRoster(rows:readonly HeldClinicalRosterRecord[],state='all',county?:string){
 return rows.filter(row=>(state==='all'||row.state===state)&&(!county||row.sourceCounty===county));
}

export type ResolvedClinicalRosterRecord=HeldClinicalRosterRecord&{providerRef:ProviderProfileRef;roleId:string;reviewBasis:string};
