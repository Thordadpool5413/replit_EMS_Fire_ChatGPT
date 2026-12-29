export const topics:Record<string,string>={
 departmentregistry:'Registry key',provideraddress:'Reported address',
 organization:'Organization',operations:'Operations',vehicles:'Fleet count',finance:'Financial period',purchasing:'Purchasing authority',
 operator:'Staffing agency',medical:'Medical oversight',leadership:'Operations leadership',fleet:'Equipment',outcome:'Clinical outcome',grant:'Grant recipient'};
export const fields:Record<string,string[]>={
 departmentregistry:['value'],provideraddress:['value'],
 organization:['parent','relationship','site','effective'],operations:['service','level','transport','staffing','area'],
 vehicles:['apparatus','units','assignment'],finance:['entity','category','amount','currency','start','end'],
 purchasing:['leader','role','scope','effective'],operator:['operator','site'],medical:['director','base'],leadership:['leader','role'],grant:['recipient','award'],fleet:['equipment','custodian','units','replacement'],outcome:['measure','start','end','numerator','denominator','cohort','unit']};
export const supplements:Record<string,string[]>={
 "fleet": [
  "manufacturer",
  "owner",
  "purchased",
  "deployed",
  "warranty",
  "replaceDate",
  "model",
  "competitor",
  "price",
  "currency",
  "serviceEnd",
  "station",
  "apparatusId",
  "deployment"
 ],
 "outcome": [
  "population",
  "definition",
  "registry"
 ],
 "medical": [
  "contact",
  "effective",
  "through",
  "authority"
 ],
 "leadership": [
  "contact",
  "authority",
  "effective",
  "through"
 ],
 "purchasing": [
  "contact",
  "through",
  "limitAmount",
  "currency"
 ],
 "operations": [
  "crew",
  "calls",
  "transports",
  "year",
  "mutualAid",
  "station"
 ],
 "finance": [
  "payer",
  "billingId",
  "basis",
  "fiscalYear"
 ],
 "grant": [
  "amount",
  "currency",
  "awarded",
  "purpose"
 ],
 "organization": [
  "through",
  "legalId"
 ],
 "vehicles": [
  "station",
  "frontline",
  "reserve"
 ]
};
export const labels:Record<string,string>={
 value:'Reported value',
model:"Model",
competitor:"Competing manufacturer",
price:"Unit purchase price",
serviceEnd:"Service contract ends",
station:"Assigned station",
apparatusId:"Apparatus identifier",
deployment:"Deployment status",
crew:"Crew size",
calls:"Annual EMS calls",
transports:"Annual transports",
year:"Reporting year",
mutualAid:"Mutual aid arrangement",
payer:"Payer",
billingId:"Billing organization ID",
basis:"Budget, award, claim or payment",
fiscalYear:"Fiscal year",
population:"Age group",
definition:"Measure definition",
unit:"Reported unit",
registry:"Registry or program",
authority:"Oversight scope",
through:"Relationship ends",
limitAmount:"Approval limit",
awarded:"Award date",
purpose:"Approved purpose",
legalId:"Legal entity identifier",
frontline:"Frontline count",
reserve:"Reserve count",
 parent:'Legal entity',relationship:'Relationship to this site',effective:'Effective from',service:'Service designation',
 level:'Clinical level',transport:'Transport capability',staffing:'Staffing and crew size',area:'Service area',
 apparatus:'Vehicle type',assignment:'Frontline or reserve',entity:'Reporting entity',category:'Financial measure',
 amount:'Reported amount',currency:'Currency code (USD or CAD, etc.)',scope:'Purchasing scope',contact:'Business contact',
 manufacturer:'Manufacturer',owner:'Owner',deployed:'Deployment date',purchased:'Purchase date',warranty:'Warranty end',
 replaceDate:'Confirmed replacement date',cohort:'Population and cohort',due:'Follow-up date',
 operator:'Agency staffing this location',site:'Station or service area',director:'Medical director',base:'Licensed service and base',leader:'Operations contact',role:'Position',recipient:'Legal recipient',award:'Award identifier',equipment:'Equipment type or reported model',custodian:'Current custodian and location',units:'Units in service',replacement:'Approved replacement year or unknown',measure:'Outcome and case definition',start:'Period start',end:'Period end',numerator:'Cases meeting outcome',denominator:'Eligible cases',source:'Source or contact role',observed:'Date verified',note:'Evidence or next step'};
export const register={fields,supplements,labels,topics};
