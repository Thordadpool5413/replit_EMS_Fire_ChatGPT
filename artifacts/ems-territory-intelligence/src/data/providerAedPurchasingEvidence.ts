import type { ProviderEvidence } from './providerProfileEvidence';

const bothell = { label: 'Bothell City Council agenda bill 26-012', date: '2026-02-03',
  url: 'https://www.bothellwa.gov/AgendaCenter/ViewFile/Agenda/_02032026-1258' };
const odessa = { label: 'Odessa City Council approved resolution 2025R-40', date: '2025-04-08',
  url: 'https://www.odessa-tx.gov/AgendaCenter/ViewFile/Minutes/_04082025-822' };
const mesa = { label: 'Mesa City Council approved item 4-c', date: '2025-03-17',
  url: 'https://apps.mesaaz.gov/meetingarchive/ArchiveDocuments/ClerkDetailedMinutes/March%2017%2C%202025%20RGL.pdf' };
const mesaCprAward = { label: 'Mesa City Council approved consent item 4-i (file 26-0725)', date: '2026-08-17',
  url: 'https://apps.mesaaz.gov/meetingarchive/ArchiveDocuments/ClerkDetailedMinutes/August%2017,%202026%20RGL.pdf' };
const kingston = { label: 'City of Kingston grant announcement', date: '2025-02-11',
  url: 'https://kingstontn.gov/firehouse-subs-grant-to-increase-lifesaving-capabilities/' };

export const municipalAedPurchases: ProviderEvidence[] = [
  {
    registryKey: 'FDID:WA:17M04', registryName: 'City of Bothell Fire Department', combinedServices: true,
    equipment: [
      { category: 'aed', manufacturer: 'Philips', model: 'HeartStart FR3', quantity: 11, lastPurchasedOn: '2014',
        status: 'Purchase documented', details: 'Council purchase history identifies the 2014 AED purchase.', source: bothell },
      { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 15', supplier: 'Stryker Sales, LLC',
        quantity: 11, status: 'Purchase documented', lastPurchasedOn: 'September 2025',
        assetContext:{scope:'department-allocation',quantityBasis:'purchase',capitalProject:{projectId:'bothell-26-012-monitor-order',sourceRecordId:'26-012',relationship:'exact-project',stage:'ordered',eventOn:'2025-09',packageAmount:184013.10,fundingBasis:'Contract amount reported by subsequent council packet; not verified available balance.',procurementMethod:'named-vendor',authority:'Fire administration (signed order)',limitation:'Exact order day, delivery and replacement scope not established.'}},
        details: 'Fire administration signed a purchase order. The later council packet describes a $184,013.10 contract. The exact order day and delivery are unstated.', source: bothell },
    ],
  },
  {
    registryKey: 'FDID:TX:DZ704', registryName: 'Odessa Fire Department', combinedServices: true,
    equipment: [
      { category: 'aed', quantity: 13, status: 'Purchase approved', approvedOn: '2025-04-08',
        deployment: 'Ambulance and fire truck equipment replacement',
        assetContext:{scope:'response-fleet',quantityBasis:'authorized',capitalProject:{projectId:'odessa-2025r-40',sourceRecordId:'2025R-40',relationship:'exact-project',stage:'authorization',eventOn:'2025-04-08',purpose:'replacement',fundingStatus:'authorized',packageAmount:431680.80,fundingBasis:'Combined monitor and AED package authorization, not additive across categories.',authority:'City Council',limitation:'Receipt, incumbent manufacturer and current available funding unverified.'},events:[{kind:'replacement-authorized',date:'2025-04-08',note:'Council authorized replacement package; receipt and current status unverified.'}]},
        details: 'Council approved a $431,680.80 package with 11 ZOLL monitors and 13 AEDs. The minutes do not separately name the AED make or model.', source: odessa },
      { category: 'monitor', manufacturer: 'ZOLL', quantity: 11, status: 'Purchase approved', approvedOn: '2025-04-08',
        assetContext:{scope:'response-fleet',quantityBasis:'authorized',capitalProject:{projectId:'odessa-2025r-40',sourceRecordId:'2025R-40',relationship:'exact-project',stage:'authorization',eventOn:'2025-04-08',purpose:'replacement',fundingStatus:'authorized',packageAmount:431680.80,fundingBasis:'Combined monitor and AED package authorization, not additive across categories.',authority:'City Council',limitation:'Receipt, incumbent manufacturer and current available funding unverified.'},events:[{kind:'replacement-authorized',date:'2025-04-08',note:'Monitor portion of authorized replacement package; receipt and current status unverified.'}]},
        details: 'Council approved these monitors as part of the AED and monitor replacement package.', source: odessa },
    ],
  },
  {
    registryKey: 'FDID:AZ:08183', registryName: 'Mesa Fire and Medical Department', combinedServices: true,
    equipment: [
      { category: 'aed', supplier: 'ZOLL Medical Corporation', status: 'Purchase approved', approvedOn: '2025-03-17',
        deployment: 'City-building AED program',
        assetContext:{scope:'public-access',quantityBasis:'unresolved',serviceTerm:'Three-year equipment and service contract with two renewal options; delivery unreported'},
        details: 'Approved three-year equipment and service contract with two renewal options. Contract includes AEDs, monitors, ventilators and accessories.', source: mesa },
      { category: 'monitor', manufacturer: 'ZOLL', model: 'X Series Advanced', supplier: 'ZOLL Medical Corporation',
        status: 'Purchase approved', approvedOn: '2025-03-17', details: 'Approved contract includes additional heart monitors and continued support.', source: mesa },
      { category: 'cpr', manufacturer: 'Stryker', model: 'LUCAS 3', supplier: 'Howmedica Osteonics Corp. dba Stryker Sales, LLC',
        status: 'Purchase approved', approvedOn: '2026-08-17',
        assetContext: { scope: 'department-allocation', quantityBasis: 'unresolved',
          serviceTerm: 'Three-year term, two optional renewal years. Execution and delivery dates not independently established.',
          capitalProject: { projectId: 'mesa-council-26-0725', sourceRecordId: '26-0725', scopeId: 'mesa-26-0725-cpr-package', relationship: 'exact-project',
            stage: 'award', documentKind: 'award', eventOn: '2026-08-17', purpose: 'acquisition', procurementMethod: 'competitive',
            authority: 'Mesa City Council; Mesa Procurement Services', packageAmount: 876500,
            fundingBasis: 'Approved first-year not-to-exceed contract amount, partially FEMA AFG funded with 10% city cost share. Not spending or available grant balance.',
            limitation: 'Approved supplier and named department; execution, delivery, quantity, exact federal award ID and current remaining funds unverified.' } },
        details: 'Council approved the consent agenda including item 4-i. The named department and supplier are explicit. Year one ceiling is $876,500; year two and subsequent renewals have $52,800 annual ceilings before allowed increases. No active solicitation, actual expenditure, deployed quantity or present inventory inferred.',
        source: mesaCprAward },
    ],
    funding: [{ title: 'Mechanical CPR equipment and support contract', amount: 876500, status: 'Approved',
      transactionId: 'mesa-council-26-0725', purchasingVehicle: 'Council file 26-0725 / item 4-i',
      basis: 'First-year package ceiling only, with partial FEMA AFG funding. Do not add grant face value or renewal ceilings; no paid amount, remaining balance or exact federal award match established.',
      source: mesaCprAward }],
  },
  {
    registryKey: 'FDID:TN:73133', registryName: 'City of Kingston Fire Department',
    equipment: [{ category: 'aed', manufacturer: 'ZOLL', quantity: 6,
      status: 'Proposed purchase', details: 'The grant announcement identifies six planned AED purchases and related pads and accessories.', source: kingston }],
    funding: [{ title: 'Firehouse Subs Public Safety Foundation grant', amount: 11412, status: 'Awarded', fiscalYear: 2025,
      basis: 'Grant for six AEDs and associated adult and pediatric pads and accessories.', source: kingston }],
  },
];
