import type { ProviderEvidence } from './providerProfileEvidence';

const lauderhillAnnual = {
  label: 'City of Lauderhill Accomplishments & Goals Annual Report, Fire Department', date: '2021–2022',
  url: 'https://www.lauderhill-fl.gov/home/showpublisheddocument/30929/638217268528200000',
};
const lauderhill = {
  label: 'Lauderhill City Commission · adopted resolution 24R-12-298',
  date: '2024-12-09',
  excerpt: 'TWELVE (12) LIFEPAK 35 CARDIAC MONITORS/DEFIBRILLATORS FROM STRYKER CORPORATION',
  url: 'https://lauderhill-fl.legistar.com/LegislationDetail.aspx?GUID=9E2451A9-FC61-4165-AEEE-189C4D4921AD&ID=7041862',
};
const westbrook = {
  label: 'Westbrook City Council · item 2025-9, packet page 8',
  date: '2025-01-06',
  excerpt: 'one on each rescue unit and one on Engine 3 and the other on Ladder 4',
  url: 'https://www.westbrookmaine.gov/AgendaCenter/ViewFile/ArchivedAgenda/_01062025-828#page=8',
};
const gainesville = {
  label: 'Gainesville Fire Rescue · 2024 annual report',
  date: '2024',
  excerpt: 'ROSC in Field to Emergency Dept 16/79',
  url: 'https://www.gainesvillefl.gov/files/assets/public/v/1/fire-rescue/documents/gfr-annual-report-2024.pdf',
};
const dover = {
  label: 'City of Dover · FY2026 Fire and Rescue budget presentation',
  date: 'FY2026 presentation',
  url: 'https://www.dover.nh.gov/Assets/government/open-government/budget-revealed/FY2026-documents/citycouncil-documents/FY2026%20Budget%20Presentation%2C%20Fire%20and%20Rescue.pdf',
};

const marysville = {
  label: 'Marysville Fire District · budget workshop, Ambulance Transports slide',
  date: '2025-10-30',
  url: 'https://www.marysvillefiredistrict.org/files/a2ca0dfdf/10-30-25%2BMFD%2BBudget%2BWorkshop%2BPacket.pdf',
};
export const departmentCouncilRecords: ProviderEvidence[] = [
  {
    registryKey: 'FDID:TX:AA403',
    registryName: 'Elmwood Volunteer Fire Department, Inc.',
    funding: [
      {
        title: 'Vehicle extrication cutter and spreader',
        amount: 13900,
        status: 'Awarded',
        fiscalYear: 2017,
        basis: 'Texas A&M Forest Service reports the department used the cost-share grant to replace 15-year-old rescue tools.',
        source: {
          label: 'Texas A&M Forest Service · Elmwood rescue tools grant',
          date: '2017-05-30',
          url: 'https://tfsweb.tamu.edu/elmwood-vfd-receives-grant-to-update-rescue-tools/',
        },
      },
    ],
    operations: [
      {
        label: 'Freightliner water tender added to the fleet',
        value: 1,
        reportingPeriod: '2019',
        context: 'The department took delivery of a 2019 Freightliner through a Texas A&M Forest Service cost-share grant. The current fleet count and grant amount were not reported by this source.',
        source: {
          label: 'Texas A&M Forest Service · Elmwood water tender delivery',
          date: '2019',
          url: 'https://tfsweb.tamu.edu/elmwood-volunteer-fire-department-readies-for-fire-season-with-new-tender/',
        },
      },
    ],
  },
  {
    registryKey: 'FDID:FL:10062',
    registryName: 'Lauderhill Fire-Rescue',
    quality: [{
      label: 'Return of spontaneous circulation (ROSC)', value: 23, format: 'percent',
        clinicalObservation: {measureId: "lauderhill-2021-22-rosc", scope: "provider", kind: "outcome", reporter: "Lauderhill Fire-Rescue", cohort: "City report, fire department cardiac arrests, ROSC eligibility unspecified", numerator: null, denominator: null},
      reportingPeriod: '2021–2022 annual report',
      context: 'The city reports 107 cardiac arrests and a 23% ROSC measure in its Fire Department section.',
      source: lauderhillAnnual,
    }, {
      label: 'Reported cardiac arrests', value: 107, reportingPeriod: '2021–2022 annual report',
      source: lauderhillAnnual,
      context: 'The report lists the arrest volume alongside the ROSC rate. Ask which cases were eligible for ROSC reporting before using a denominator.',
    }],
    equipment: [
      {
        category: 'monitor',
        model: 'LIFEPAK 35',
        manufacturer: 'Stryker',
        supplier: 'Stryker Corporation',
        quantity: 12,
        status: 'Purchase approved',
        approvedOn: '2024-12-09',
        assetContext:{scope:'department-allocation',quantityBasis:'authorized',capitalProject:{projectId:'lauderhill-24r-12-298',sourceRecordId:'24R-12-298',relationship:'exact-project',stage:'authorization',eventOn:'2024-12-09',fundingStatus:'authorized',packageAmount:822594.32,fundingBasis:'Maximum lease-purchase and service authorization; not current funds or expenditure.',procurementMethod:'sole-source',authority:'City Commission',limitation:'No delivery, service commencement or current open notice established.'},serviceTerm:'Seven years of ProCare; start date unreported'},
        details:
          'Commission-approved sole-source lease-purchase for the fire department with seven years of ProCare service. Service commencement and delivery dates were not specified.',
        source: lauderhill,
      },
    ],
    funding: [
      {
        title: 'Monitor lease-purchase and service ceiling',
        amount: 822594.32,
        status: 'Approved',
        purchasingVehicle: 'Resolution 24R-12-298',
        basis: 'Maximum authorized for twelve monitors and the service plan combined.',
        source: lauderhill,
      },
    ],
  },
  {
    registryKey: 'FDID:ME:C0260',
    registryName: 'Westbrook Fire & Rescue Department',
    equipment: [
      {
        category: 'monitor',
        manufacturer: 'ZOLL',
        quantity: 6,
        status: 'Documented historically',
        deployment: 'Rescue units, Engine 3 and Ladder 4',
        assetContext:{scope:'response-fleet',quantityBasis:'dated-inventory',allocations:[{kind:'apparatus-group',label:'Rescue units'},{kind:'apparatus',label:'Engine 3',quantity:1},{kind:'apparatus',label:'Ladder 4',quantity:1}]},
        details:
          'The January 2025 packet reports one monitor on each rescue unit and one on each of the two named fire apparatus.',
        source: westbrook,
      },
      {
        category: 'monitor',
        manufacturer: 'ZOLL',
        supplier: 'ZOLL Medical Corporation',
        quantity: 2,
        status: 'Proposed purchase',
        assetContext:{scope:'response-fleet',quantityBasis:'requested',capitalProject:{projectId:'westbrook-fy2025-monitor-replacement',sourceRecordId:'westbrook-fy2025-first-reading',relationship:'exact-project',stage:'proposal',eventOn:westbrook.date,fundingStatus:'budget-identified',packageAmount:87017.92,fundingBasis:'FY2025 capital improvement plan; proposed amount net of trade-in, not a paid transaction.',authority:'City Council (first-reading proposal)',incumbentManufacturer:'ZOLL',limitation:'Approval, award, receipt and current need not verified; fiscal-year budget reference is not a future buying window.'},events:[{kind:'replacement-proposed',date:westbrook.date,note:'First-reading proposal; FY2025 capital improvement plan funding identified. Approval, execution and current status unverified.'}]},
        details:
          'First-reading proposal for two replacement monitors with an $8,500 trade-in allowance for one replaced unit.',
        source: westbrook,
      },
    ],
    funding: [
      {
        title: 'Replacement cardiac monitors',
        amount: 87017.92,
        status: 'Requested',
        fiscalYear: 2025,
        basis:
          'Combined proposed price after the trade-in allowance, with funding identified in the FY2025 capital improvement plan.',
        source: westbrook,
      },
    ],
  },
  {
    registryKey: 'FDID:FL:11012',
    registryName: 'Gainesville Fire Rescue',
    quality: [
      {
        label: 'Field ROSC sustained to the emergency department',
        value: 20,
        format: 'percent',
        reportingPeriod: '2024',
        clinicalObservation: { measureId: 'gainesville-2024-field-rosc-to-ed', scope: 'provider', kind: 'outcome', reporter: 'Gainesville Fire Rescue', cohort: 'Cardiac arrests reported by the department; field ROSC to emergency department', numerator: 16, denominator: 79 },
        context: '16 of 79 cardiac arrests. The department reported 20% after rounding.',
        source: gainesville,
      },
    ],
  },
  {
    registryKey: 'FDID:WA:31M08',
    registryName: 'Marysville Fire District',
    payerMix: [
      {
        label: 'Medicare and Medicaid combined',
        value: 76,
        format: 'percent',
        context:
          'Share of ambulance transports in the workshop payer-mix chart. Sample size and measurement period unspecified.',
        source: marysville,
      },
      {
        label: 'Commercial',
        value: 19,
        format: 'percent',
        context: 'Share of transports using the district’s payer classification.',
        source: marysville,
      },
      {
        label: 'Private',
        value: 5,
        format: 'percent',
        context: 'Share of transports using the district’s payer classification.',
        source: marysville,
      },
    ],
  },
  {
    registryKey: 'FDID:NH:80230',
    registryName: 'Dover Fire & Rescue Service',
    billing: [
      {
        label: 'Ambulance revenue collection rate',
        value: 77,
        format: 'percent',
        reportingPeriod: '2024',
        context:
          'Department-reported revenue collections. The presentation does not give a payer-specific claim denial count.',
        source: dover,
      },
    ],
  },
];
