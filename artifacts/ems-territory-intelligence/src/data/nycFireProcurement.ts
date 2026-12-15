import type { ProviderEvidence } from './providerProfileEvidence';

const aedAward = {
  label: 'NYC City Record · FDNY EMS Technical Services · PIN 05726W0030001',
  date: '2025-12-26',
  url: 'https://a856-cityrecord.nyc.gov/RequestDetail/20251218027',
};
const zollAward = {
  label: 'NYC City Record · FDNY · PIN 05726S0005001',
  date: '2026-06-16',
  url: 'https://a856-cityrecord.nyc.gov/RequestDetail/20260610056',
};
const strykerAward = {
  label: 'NYC City Record · DCAS award for FDNY · PIN 85726B0014001',
  date: '2026-10-15',
  url: 'https://a856-cityrecord.nyc.gov/RequestDetail/20261008007',
};
const fleetNotice = {
  label: 'NYC City Record · FDNY Fleet Maintenance · PIN 05727Y0677',
  date: '2026-11-19',
  url: 'https://a856-cityrecord.nyc.gov/RequestDetail/20261112022',
};

export const nycFireProcurement = {
  equipment: [
    {
      category: 'aed', manufacturer: 'Stryker / Physio-Control', model: 'LIFEPAK CR2',
      supplier: 'Wingglee, LLC', quantity: 66, status: 'Purchase documented',
      deployment: 'Ordered by FDNY EMS Technical Services',
      assetContext:{scope:'department-allocation',quantityBasis:'ordered-bundles',capitalProject:{projectId:'nyc-pin-05726W0030001',sourceRecordId:'20251218027',relationship:'exact-project',stage:'award',eventOn:'2025-12-26',documentKind:'award',procurementMethod:'named-vendor',packageAmount:122991,fundingBasis:'Published award for 66 AED bundles, not current funding or expenditure.',authority:'FDNY EMS Technical Services (ordering department)',limitation:'Award notice; exact order date, receipt, deployed count and future need unverified.'}},
      details: 'The published award identifies 66 bundles ordered, part 99512-001261. The exact order, delivery and payment dates and the number currently in service were not published in this notice.',
      source: aedAward,
    },
    {
      category: 'aed', supplier: 'RediCare LLC', status: 'Proposed purchase',
      assetContext:{scope:'maintenance-scope',quantityBasis:'unresolved',capitalProject:{
        projectId:'nyc-pin-05727Y0677',sourceRecordId:'20261112022',relationship:'exact-project',
        scopeId:'05727Y0677:AED-2100-service',stage:'solicitation-closed',eventOn:'2026-12-15',
        documentKind:'status-check',noticeId:'05727Y0677',noticeStatus:'closed',
        noticeDeadline:'2026-11-30',noticeDeadlineAt:'2026-11-30T19:00:00Z',noticeTimeZone:'America/New_York',
        noticeSubmissionChannel:'PASSPort (EPIN 05727Y0677)',officialStatusCheckedOn:'2026-12-15',
        noticeStatusSourceUrl:fleetNotice.url,procurementMethod:'sole-source',
        authority:'FDNY Fleet Maintenance',
        limitation:'City Record displayed Archived on 2026-12-15. Intent to award / RFI, not a confirmed award, equipment purchase, delivery, owned inventory, current competition or current supplier eligibility. Original publication 2026-11-19; archive observation date is not an asserted closure date.'
      }},
      details:'Historical notice title PIN 057270000481; CROL record 20261112022; EPIN 05727Y0677. The service scope includes ten AED-2100 service-and-parts units, not a device inventory count. Other vendors could express interest exclusively through PASSPort before the published deadline.',
      source:fleetNotice,
    },
    {
      category: 'ventilator', manufacturer: 'ZOLL', supplier: 'ZOLL Medical Corporation',
      status: 'Service agreement', deployment: 'FDNY Rescue Paramedics',
      assetContext:{scope:'maintenance-scope',quantityBasis:'unresolved'},
      details: 'The published sole-source award covers repairs for the existing portable ventilator fleet. The notice gives approximately 731 as the numeric inventory figure at the time and does not specify a model or acquisition date.',
      source: zollAward,
    },
  ],
  funding: [
    {
      title: 'Brand-specific Stryker equipment catalog contract',
      status: 'Awarded', amount: 76561530, purchasingVehicle: '85726B0014001', transactionId:'nyc-pin-85726B0014001',
      basis: 'DCAS names FDNY as sponsor and Howmedica Osteonics Corp as the vendor. The published amount is for a five-year requirements contract with a possible one-year renewal. Individual orders and payments are unspecified.',
      source: strykerAward,
    },
    {
      title: 'LIFEPAK CR2 AED bundle order', status: 'Awarded', amount: 122991, purchasingVehicle: '05726W0030001',
      transactionId:'nyc-pin-05726W0030001',basis: 'The published amount covers 66 AED bundles awarded to Wingglee, LLC.',
      source: aedAward,
    },
    {
      title: 'ZOLL portable ventilator repair agreement', status: 'Awarded', amount: 43355, purchasingVehicle: '05726S0005001', transactionId:'nyc-pin-05726S0005001',
      basis: 'The award names ZOLL Medical Corporation as the sole-source service provider.',
      source: zollAward,
    },
    {
      title: 'First aid kits, AEDs and replenishment service', status: 'Requested', purchasingVehicle: '05727Y0677', transactionId:'nyc-pin-05727Y0677',
      basis: 'FDNY Fleet Maintenance published an intent to negotiate with RediCare LLC for supplies and monthly inventory service. The notice records a November 30, 2026, 2:00 p.m. New York local response deadline via PASSPort (EPIN 05727Y0677). The City Record displayed Archived on December 15, 2026; no award or payment inferred.',
      source: fleetNotice,
    },
  ],
} satisfies Pick<ProviderEvidence, 'equipment' | 'funding'>;
