import minnesotaGrants from './minnesotaAmbulanceGrants.json';
import type { DepartmentMetric, ProviderEvidence } from './providerProfileEvidence';

const ankenySource = {
  label: 'Ankeny Fire Department ambulance billing RFP, section 26', date: '2024',
  url: 'https://www.ankenyiowa.gov/DocumentCenter/View/3176/Ankeny-Fire-Department-Ambulance-Billing-RFP-2024',
};
const douglasSource = {
  label: 'Douglas County EMS billing and collection RFP 21-012', date: 'FY2020 data',
  url: 'https://www.douglascountyga.gov/DocumentCenter/View/5835/21-012-Solicitation-Documents',
};
const warwickSource = {
  label: 'Warwick Fire LIFEPAK 1000 purchase request and supplier quote', date: '2025-05-29',
  url: 'https://www.warwickri.gov/sites/g/files/vyhlif12206/f/agendas/bid_package_06-16-2025.pdf',
};
const ouraySource = {
  label: 'Ouray County EMS equipment grant announcement', date: '2026-05-13',
  url: 'https://www.ouraycountyco.gov/m/newsflash/Archive/Item/945?arcId=1340',
};

const ankenyPayers = [
  ['Iowa Total Care Medicaid', 6, 7, 6], ['Molina Healthcare of Iowa', 0, 0, 2],
  ['Iowa Department of Human Services Medicaid', 1, 0, 0], ['Wellpoint Medicaid', 7, 9, 6],
  ['Medicare', 32, 33, 30], ['Private insurance', 52, 50, 55], ['Self-pay', 2, 1, 1],
] as const;

export const minnesotaGrantSource = {
  label: 'Minnesota Office of EMS operating deficit grant progress report, Table 1', date: '2026-02-15',
  url: 'https://mn.gov/oems/assets/Ambulance%20Operating%20Deficit%20Grant%20Program%202025%20Progress%20Report_tcm1221-725125.pdf',
};

const fallsChurchServiceAgreement = {
  label: 'City of Falls Church · Fire and Rescue Services budget, p. GF-97',
  date: 'FY2027 proposed budget',
  url: 'https://www.fallschurchva.gov/DocumentCenter/View/31974/City-of-Falls-Church-FY2027-Proposed-Budget',
};

export const interstateProviderEvidence: ProviderEvidence[] = [
  {
    registryKey: 'FDID:VA:01300',
    registryName: 'Arlington County Fire Department',
    combinedServices: true,
    serviceAreas: [{ countyFips: '51610', city: 'Falls Church', source: fallsChurchServiceAgreement }],
    operations: [{
      label: 'Calls for service in the City of Falls Church', value: 1066, reportingPeriod: '2024',
      context: 'City of Falls Church call volume for Arlington County Fire Department under the city’s service agreement.',
      source: fallsChurchServiceAgreement,
    }],
  },
  {
    registryKey: 'NERIS:FD51013055',
    registryName: 'Falls Church Volunteer Fire Department',
    combinedServices: true,
    serviceAreas: [{ countyFips: '51610', city: 'Falls Church', source: fallsChurchServiceAgreement }],
  },
  ...minnesotaGrants.flatMap((grant): ProviderEvidence[] => grant.registryKey && grant.registryName ? [{
    registryKey: grant.registryKey, registryName: grant.registryName,
    identitySources: grant.identityUrl ? [{ label: grant.recipient + ' operating identity', date: 'Reviewed 2026-11-27', url: grant.identityUrl }] : undefined,
    funding: [{ title: 'Ambulance Operating Deficit Grant', status: 'Awarded', fiscalYear: 2026,
      amount: grant.amount, basis: grant.purpose + '. The state reported $0 spent as of its February progress report.', source: minnesotaGrantSource }],
  }] : []),
  {
    registryKey: 'FDID:MA:15087', registryName: 'Easthampton Fire Department',
    funding: [{ title: 'FEMA grant for EMS cardiac monitors', status: 'Awarded', amount: 200000,
      basis: 'The department announced federal funding to purchase cardiac monitors.',
      source: { label: 'City of Easthampton grant announcement', date: '2026-09-29', url: 'https://www.easthamptonma.gov/m/newsflash/home/detail/718' } }],
  },
  {
    registryKey: 'FDID:IA:77003', registryName: 'Ankeny Fire Department', combinedServices: true,
    billing: [3990873, 4176358, 4479471].map((value, index): DepartmentMetric => ({
      label: 'Billed for ambulance services', value, format: 'currency', reportingPeriod: String(2021 + index), source: ankenySource,
    })),
    payerMix: ankenyPayers.flatMap(([label, ...values]) => values.map((value, index): DepartmentMetric => ({
      label, value, format: 'percent', reportingPeriod: String(2021 + index), source: ankenySource,
      context: 'City’s published billing payer mix. Values are preserved as reported.',
    }))),
  },
  {
    registryKey: 'FDID:GA:04801', registryName: 'Douglas County Fire Department', combinedServices: true,
    billing: [
      { label: 'EMS claims processed', value: 10896, reportingPeriod: 'FY2020', source: douglasSource },
      { label: 'EMS collections', value: 2473606.26, format: 'currency', reportingPeriod: 'FY2020', source: douglasSource },
    ],
    payerMix: ([['Medicare', 23.88], ['Medicaid', 16.15], ['Commercial insurance', 5.81], ['Private pay', 22.21]] as const)
      .map(([label, value]) => ({
        label, value, format: 'percent', reportingPeriod: 'FY2020', source: douglasSource,
        context: 'The four published categories do not account for the full payer mix. The solicitation does not specify the denominator.',
      })),
  },
  {
    registryKey: 'FDID:RI:03500', registryName: 'Warwick Fire Department',
    equipment: [
      { category: 'aed', manufacturer: 'Stryker', model: 'LIFEPAK 1000', status: 'In service reported',
        details: 'The fire department reports this model in use in its May 2025 procurement memo. No inventory count or later deployment was established.', assetContext:{scope:'department-allocation',quantityBasis:'unresolved'}, source: warwickSource },
      { category: 'aed', manufacturer: 'Stryker', model: 'LIFEPAK 1000', supplier: 'Stryker Sales Corporation', quantity: 2,
        status: 'Proposed purchase', deployment: 'Intended frontline fire apparatus; deployment unverified',
        details: 'Bid 2025-508 requests two additional AEDs through Rhode Island MPA-370 with a $6,018.98 spending limit. Supplier quote 11048999, dated May 7, 2025, expires August 5, 2025; this is a quote expiry, not a solicitation deadline. The packet lists two units at $2,972.34 each and $74.30 freight. No executed order or installed quantity confirmed.',
        assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{
          projectId:'warwick-bid-2025-508',sourceRecordId:'2025-508',relationship:'exact-project',stage:'proposal',eventOn:'2025-05-29',scopeId:'2025-508-aed',purpose:'acquisition',
          reason:'Two additional AEDs for frontline fire apparatus; not a documented replacement.',
          intendedApparatus:'Frontline fire apparatus',procurementMethod:'cooperative',incumbentManufacturer:'Stryker',incumbentModel:'LIFEPAK 1000',
          fundingStatus:'requested',packageAmount:6018.98,fundingBasis:'Requested one-time spending ceiling, including freight, EMS Supplies and Equipment budget code 35-367. Not an available balance or payment.',
          projectContact:'Assistant Chief Jason Umbenhauer (request signatory as of May 29, 2025)',
          limitation:'Historical council request and attached quote, not an independently verified passed resolution, executed order, delivery, open competition or current quote.'
        }}, source: warwickSource },
    ],
  },
  {
    registryKey: 'NPI:1457336489', registryName: 'COUNTY OF OURAY',
    equipment: [
      { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 15', status: 'In service reported',
        deployment: 'Primary ambulances', assetContext:{scope:'response-fleet',quantityBasis:'unresolved',allocations:[{kind:'apparatus-group',label:'Primary ambulances'}]}, details: 'The May 2026 county announcement reports aging LIFEPAK 15 units on primary ambulances and plans their reassignment to quick response vehicles. The later reassignment, actual device age, count and current installation remain unverified.',
        source: ouraySource },
      { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 3, status: 'Proposed purchase',
        details: 'County announcement describes a mixed replacement and expansion plan for three LIFEPAK 35 monitors. The existing LIFEPAK 15 units would be reassigned to quick response vehicles. The split between replacement and additional capacity, actual purchase and deployment remain unknown.',
        assetContext:{scope:'response-fleet',quantityBasis:'requested',events:[{kind:'replacement-proposed',date:'2026-05-13',note:'Replacement of aging primary ambulance monitors and expansion of monitoring capability announced; replacement quantity not isolated.'}],capitalProject:{
          projectId:'ouray-2026-emts-newsflash-945',sourceRecordId:'newsflash-945',relationship:'exact-project',stage:'proposal',eventOn:'2026-05-13',
          reason:'Mixed replacement and expansion across primary ambulances, community paramedicine and quick response operations.',
          incumbentManufacturer:'Stryker',incumbentModel:'LIFEPAK 15',procurementMethod:'unreported',
          fundingStatus:'budget-identified',fundingBasis:'County announces EMTS Provider Grant funding for this equipment plan. Amount, grant number, uncommitted balance and executed terms unreported.',
          projectContact:'Nathan McCullough, Chief Paramedic (listed May 13, 2026)',
          limitation:'County announcement is the source-native project reference, not a grant award identifier, solicitation or contract. No planning deadline, purchase authorization or receipt established.'
        }}, source: ouraySource },
      { category: 'cpr', manufacturer: 'Stryker', model: 'LUCAS', quantity: 2, status: 'Proposed purchase',
        details: 'County announcement identifies two Stryker LUCAS systems for acquisition; exact model generation, delivery, installation and incumbent CPR equipment unreported.',
        assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{
          projectId:'ouray-2026-emts-newsflash-945',sourceRecordId:'newsflash-945',relationship:'exact-project',stage:'proposal',eventOn:'2026-05-13',purpose:'acquisition',procurementMethod:'unreported',
          fundingStatus:'budget-identified',fundingBasis:'Same county-announced EMTS grant as the monitor plan, with no separately reported CPR allocation.',
          projectContact:'Nathan McCullough, Chief Paramedic (listed May 13, 2026)',
          limitation:'No native grant award number, purchase deadline, purchase authorization, delivery or deployment established.'
        }}, source: ouraySource },
    ],
    funding: [{ title: 'Colorado Emergency Medical and Trauma Services Provider Grant', status: 'Awarded',
      transactionId:'ouray-2026-emts-newsflash-945',basis: 'The county announced grant funding for three LIFEPAK 35 monitors and two LUCAS devices. One grant plan, no amount, executed terms, uncommitted balance or completion date published.',
      source: ouraySource }],
  },
];
