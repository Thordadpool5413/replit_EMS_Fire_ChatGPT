import type {ProviderEvidence,ProviderEvidenceSource} from './providerProfileEvidence';
const boca:ProviderEvidenceSource={label:'Boca Raton FY2026-27 through FY2031-32 Proposed CIP, pp. 83, 85; budget message August 12, 2026',date:'2026-08-12',url:'https://myboca.us/DocumentCenter/View/44551/FY2026-27-through-FY2031-32-Proposed-CIP#page=85'};
const bocaApproved:ProviderEvidenceSource={label:'Boca Raton FY2026-27 through FY2031-32 Approved CIP, pp. 87-88; city manager message p. 9 dated October 1, 2026',date:'2026-10-01',url:'https://www.myboca.us/DocumentCenter/View/46521#page=87'};
const north:ProviderEvidenceSource={label:'North Lauderdale FY2026 proposed budget, July 2025, Fire Lifepacks, p. 202',date:'2025-07',url:'https://cms7files1.revize.com/northlauderdale/2026%20Proposed%20Budget%20Book.pdf#page=208'};
/** Proposed and approved capital plans, never current inventory, purchase authorization or verified uncommitted appropriations.
 * Source text identifies the municipal fire/rescue departments; registry keys
 * already appear in retained Florida roster and reciprocal USFA/CMS links. */
export const capitalPlanningBudgetEvidence:ProviderEvidence[]=[
 {registryKey:'STATE-EMS:FL:license:5003',registryName:'Boca Raton Fire Rescue',equipment:[{
  category:'monitor',status:'Proposed purchase',deployment:'EMS response vehicles',
  details:'Proposed CIP project 1250322 covers replacement of all cardiac monitors/defibrillators on EMS response vehicles. FY2027 request $1,825,000. Device count and make are unreported.',
  source:boca,assetContext:{scope:'response-fleet',quantityBasis:'requested',capitalProject:{
   projectId:'boca-cip-1250322',sourceRecordId:'FY2027-P01-1250322',relationship:'exact-project',stage:'proposal',eventOn:'2026-08-12',documentKind:'capital-plan',purpose:'replacement',scopeId:'response-vehicle-monitor-program',
   fundingStatus:'requested',packageAmount:1825000,fundingBasis:'Proposed FY2027 CIP project amount; not an independently verified adopted appropriation or available balance.',
   plannedFiscalYear:2027,plannedProjectStartsOn:'2026-10-01',plannedProjectEndsOn:'2027-09-30',projectContact:'Assistant Chief Robert Parks (listed project contact; current role and purchasing authority unverified)',
   limitation:'Estimated project dates are not solicitation or purchase dates. At the proposal stage, no subsequent procurement or execution was established.'
  },events:[{kind:'replacement-proposed',date:'2026-08-12',note:'FY2027 replacement of response-vehicle monitors proposed.'}]}
 },{
  category:'monitor',status:'Proposed purchase',deployment:'EMS response vehicles',
  details:'Approved CIP project 1250322 retains FY2027 replacement of the cardiac monitor/defibrillator fleet across EMS response vehicles. The city reports the existing monitors will be more than ten years old during FY2027; the plan lists a ten-year estimated useful life. Exact manufacture, purchase and warranty dates, manufacturer and device count are not reported.',
  source:bocaApproved,assetContext:{scope:'response-fleet',quantityBasis:'requested',capitalProject:{
   projectId:'boca-cip-1250322',sourceRecordId:'FY2027-approved-P01-1250322',relationship:'exact-project',stage:'proposal',eventOn:'2026-10-01',documentKind:'capital-plan',purpose:'replacement',scopeId:'response-vehicle-monitor-program',
   reason:'Approved plan reports aging cardiac monitors exceeding ten years in FY2027; exact device ages and acquisition dates are not established.',
   fundingStatus:'budget-identified',packageAmount:1825000,fundingBasis:'FY2027 approved CIP planned capital equipment cost and funding allocation from the 5 YR Capital Improvements Program (CIP) Fund (pp. 87-88). Same project amount as the prior proposed edition; not additive, not a verified available balance or purchase authorization.',
   plannedFiscalYear:2027,plannedProjectStartsOn:'2026-10-01',plannedProjectEndsOn:'2027-09-30',projectContact:'Assistant Chief Robert Parks (listed project contact; current role and purchasing authority unverified)',
   limitation:'October 1 is the dated approved-plan transmittal, not a purchase or procurement authorization date. Estimated project dates are not purchasing deadlines. No current notice, addenda, uncommitted balance, order, payment, delivery or installed inventory established.'
  }}
 }],funding:[{title:'Approved FY2027 cardiac monitor replacement capital plan',amount:1825000,status:'Approved',fiscalYear:2027,transactionId:'boca-cip-1250322',
  basis:'Approved CIP planned capital equipment cost, not a verified adopted line-item appropriation, purchase authorization, uncommitted balance or expenditure. Prior editions are revisions of the identical project, not additive funding.',
  source:bocaApproved,previousReports:[
   {amount:1750000,note:'October 2025 approved CIP projected FY2027 cost of $1,750,000 for the same project 1250322 (p. 87). Historical planning estimate, not an additional allocation.',source:{label:'Boca Raton FY2025-26 through FY2030-31 Approved CIP, pp. 8, 87',date:'2025-10-01',url:'https://www.myboca.us/DocumentCenter/View/39805#page=88'}},
   {amount:1825000,note:'August 2026 proposed CIP requested $1,825,000 for the identical FY2027 project, subsequently retained in the approved edition. Not additional funding.',source:boca}
  ]}]},
 {registryKey:'FDID:FL:10132',registryName:'North Lauderdale Fire Rescue',equipment:[{
  category:'monitor',status:'Proposed purchase',details:'July 2025 proposed FY2026 budget projects $400,000 for Fire Lifepacks in FY2028. The document reports six LIFEPAK units expected to reach end of service in 2028; it does not state the replacement quantity or exact model.',
  source:north,assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{
   projectId:'north-lauderdale-fy2028-fire-lifepacks',sourceRecordId:'FY2026-proposed-Fire-Lifepacks',relationship:'exact-project',stage:'proposal',eventOn:'2025-07',documentKind:'capital-plan',scopeId:'fire-lifepacks',purpose:'replacement',
   reason:'Source reports six existing LIFEPAK devices are expected to reach end of service in 2028; later manufacturer and actual asset status require verification.',
   incumbentModel:'LIFEPAK (exact model unreported)',fundingStatus:'requested',packageAmount:400000,fundingBasis:'Projected FY2028 Fire/Rescue Fund 115 capital cost; not appropriated or available funds.',
   plannedFiscalYear:2028,limitation:'Historical proposed budget only. Verify the latest adopted CIP, current scope and approval. Six existing units are not a replacement quantity.'
  },events:[{kind:'replacement-proposed',date:'2025-07',note:'Projected FY2028 Fire Lifepacks capital project.'}]}
 }],funding:[{title:'Projected FY2028 Fire Lifepacks capital project',amount:400000,status:'Requested',fiscalYear:2028,transactionId:'north-lauderdale-fy2028-fire-lifepacks',basis:'Projected capital amount, not available funds or expenditure.',source:north}]}
];
