// Source-reported manufacturer/brand names only; never infer a manufacturer
// from a product model, supplier, narrative, grant or purchasing authority.
const groups={
 ZOLL:['zoll','zoll medical','zoll medical corporation'],
 'Stryker / Physio-Control':['stryker','stryker corporation','physio-control','physio control','stryker / physio-control'],
 Philips:['philips','philips healthcare','philips medical systems'],
 'Hamilton Medical':['hamilton','hamilton medical'],
 corpuls:['corpuls'],WEINMANN:['weinmann','weinmann medical technology'],
 'Dräger':['dräger','draeger'],Mindray:['mindray'],
 'Nihon Kohden':['nihon kohden'],SCHILLER:['schiller'],
 Medtronic:['medtronic'],
} as const;
export type ReportedVendor=keyof typeof groups;
const normalize=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,' ');
const aliases=new Map<string,ReportedVendor>();
for(const [group,names] of Object.entries(groups))for(const name of names)aliases.set(name,group as ReportedVendor);
export function canonicalReportedVendor(value:unknown):ReportedVendor|undefined{
 return typeof value==='string'?aliases.get(normalize(value)):undefined;
}
