// Mirrors report-intelligence-coverage.py. A review population is not a license.
export type ScopeInputs={
 sources?:{key:string;level?:string;taxonomies?:string}[];
 medicalCapabilities?:{value:string}[];
 officialMoCredentialRows?:number;namedMedicalRoles?:number;sourcedCurrentDeviceRows?:number;
 structuredClinicalMeasures?:{kind:string;denominator:number|null;numerator:number|null;reportingPeriod:string|null;cohort:string|null;sourceUrl:string|null}[];
 billingNpis:string[];medicareTransportNpis:string[];
};
const positive=new Set(['BLS NO TRANSPORT','BLS TRANSPORT','ALS NO TRANSPORT','ALS TRANSPORT','AERO TRANSPORT','COMMUNITY MED']);
const levels=new Set(['PARAMEDIC','EMT','AEMT','EMR','BLS','ALS - PARAMEDIC','ALS - ADVANCED','CRITICAL CARE','ALS/T','ALS/N','BLS/T','BLS/N','AIR/I','AIR/IR','AIR/IP','AIR/P']);
const normal=(v?:string)=>String(v??'').trim().toUpperCase();
export const scopeText={
 documented:'Medical evidence on file',provisional:'Possible medical role',unknown:'Medical role unknown',
 sourceReportedOutside:'Source reports no medical service',conflict:'Medical sources disagree'
};
export function providerReview(kind:string,f:ScopeInputs,fields:string[]){
 if(!Array.isArray(f.sources)||!f.sources.length||!Array.isArray(f.medicalCapabilities))return;
 const values=f.medicalCapabilities.flatMap(m=>m.value.split(',').map(normal)).filter(Boolean);
 const negative=values.includes('NO MEDICAL');
 const unknown=values.some(v=>v!=='NO MEDICAL'&&!positive.has(v));
 const credential=f.sources.some(s=>/^(?:STATE-EMS:(?:FL|MA):license:|TX-DSHS:(?:license|registration):)/.test(s.key))||!!f.officialMoCredentialRows;
 const stateLevel=f.sources.some(s=>s.key.startsWith('STATE-EMS:')&&levels.has(normal(s.level)));
 const taxonomy=f.sources.some(s=>s.key.startsWith('NPI:')&&normal(s.taxonomies).split(/[\s,;]+/).some(t=>/^3416(?:00000|A0800|L0300|S0300)X$/.test(t)));
 const reasons=[
  values.some(v=>positive.has(v))&&'Reported capabilities',credential&&'Credential record',stateLevel&&'State service level',
  !!f.namedMedicalRoles&&'Medical oversight',!!f.structuredClinicalMeasures?.length&&'Clinical measures',
  !!f.medicareTransportNpis.length&&'Transport billing'
 ].filter(Boolean);
 const clues=[(kind==='ems'||kind==='combined')&&'Organization type',taxonomy&&'Ambulance taxonomy',!!f.billingNpis.length&&'Billing identity'].filter(Boolean);
 const status:keyof typeof scopeText=negative&&(reasons.length||clues.length||unknown)?'conflict':
  reasons.length?'documented':unknown?'unknown':clues.length?'provisional':negative?'sourceReportedOutside':'unknown';
 const basis=[...reasons,...clues,negative&&'No medical designation',unknown&&'Unclassified service wording'].filter(Boolean).join(' · ');
 const has=(k:string)=>fields.includes(k);
 const measures=f.structuredClinicalMeasures??[];
 const clinical=has('providerClinicalObservation');
 const pediatric=measures.some(m=>/^(?:pa?ediatric|children|infants|neonates)\b/i.test(m.cohort?.trim()??'')&&!/\b(?:adults?|mixed|all ages)\b/i.test(m.cohort??''));
 const outcomes=measures.filter(m=>m.kind==='outcome');
 const processes=measures.filter(m=>m.kind==='process');
 const incompleteOutcomes=outcomes.filter(m=>!(typeof m.denominator==='number'&&Number.isSafeInteger(m.denominator)&&m.denominator>0&&
   typeof m.numerator==='number'&&Number.isSafeInteger(m.numerator)&&m.numerator>=0&&m.numerator<=m.denominator&&m.reportingPeriod?.trim()&&m.cohort?.trim()&&m.sourceUrl?.trim()));
 const denominator=outcomes.length>incompleteOutcomes.length;
 const outside=status==='sourceReportedOutside';
 const questions=[
  status==='conflict'?'Which service report reflects current response responsibilities?':
  outside?'Who handles medical calls in this area?':
  status!=='documented'?'Does this department provide patient care, support another crew or only dispatch?':
  !clinical?'Which agency reports outcomes, and where is the latest quality report?':
  !outcomes.length?'Which outcomes are tracked separately from care processes?':
  incompleteOutcomes.length?'How many eligible cases were included in each result?':'Which outcomes changed in the latest reporting period?',
  pediatric?'What age range and case count underlie the reported pediatric measure?':outside?'Which agency responds to pediatric calls?':'Does this team treat children? Confirm age range, eligible cases and reporting period.',
  !!f.sourcedCurrentDeviceRows?'Which deployed units have replacement dates?':
   has('brief.equipment')?'Which listed models were delivered and remain in service?':'Who maintains the device inventory and service contracts?',
  has('brief.procurement')?'Who signed the order and what was delivered?':
   has('brief.funding')?'Was funding obligated, spent or returned? Ask for the purchase order.':'Who controls the capital budget and when does it open?',
  has('brief.claims')?'Which organization operated the billed units?':
   f.billingNpis.length?'Which years and payers does the linked billing entity cover?':'Who bills for patient transport, if provided?'
 ];
 return {status,basis,clinical,denominator,pediatric,outcomes:outcomes.length,processes:processes.length,incompleteOutcomes:incompleteOutcomes.length,questions};
}
