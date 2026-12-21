import type {ProviderSourceKind} from '@workspace/api-zod/provider-sources';
// Column definitions shared by the authorized source snapshot renderer and contract tests.
export function privateProviderSourceColumns(kind:ProviderSourceKind):string[][] {
  return kind === 'billing' ? [
    ['start', 'Period start'], ['end', 'Period end'], ['payer', 'Payer category'], ['payerName', 'Payer or plan name'], ['claims', 'Claims'], ['adjudicated', 'Adjudicated'],
    ['initial', 'Initial denials'], ['final', 'Final denials'], ['billed', 'Billed'], ['paid', 'Paid'],
  ] : kind === 'clinical' ? [
    ['start', 'Period start'], ['end', 'Period end'], ['measure', 'Measure'], ['cohort', 'Reported cohort'],
    ['value', 'Value'], ['unit', 'Unit'], ['numerator', 'Achieved'], ['denominator', 'Eligible cases'], ['rate', 'Reported rate'],
    ['geography', 'Geography level'], ['geographyId', 'Geography ID'], ['scopeReference', 'Scope reference'], ['sourceRecordId', 'Source record'],
  ] : kind === 'inventory' ? [
    ['asOf', 'As of'], ['category', 'Category'], ['manufacturer', 'Make'], ['model', 'Model'], ['owned', 'Owned units'], ['scope', 'Scope'], ['scopeReference', 'Scope reference'],
  ] : kind === 'purchases' ? [
    ['eventDate', 'Event date'], ['event', 'Status'], ['reference', 'Source record'], ['category', 'Category'], ['manufacturer', 'Make'],
    ['model', 'Model'], ['supplier', 'Supplier'], ['quantity', 'Units'], ['amount', 'Source amount'],
  ] : kind === 'funding' ? [
    ['eventDate', 'Event date'], ['program', 'Program'], ['awardNumber', 'Award number'], ['status', 'Status'],
    ['amount', 'Amount'], ['localMatch', 'Local match'], ['spendBy', 'Spend by'], ['relationship', 'Recipient relationship'],
    ['geographyId', 'Geography ID'], ['scopeReference', 'Scope reference'], ['sourceRecordId', 'Source record'],
  ] : [
    ['start', 'Period start'], ['end', 'Period end'], ['measure', 'Measure'], ['value', 'Value'], ['unit', 'Unit'],
    ['numerator', 'Numerator'], ['denominator', 'Denominator'], ['geography', 'Geography level'],
    ['geographyId', 'Geography ID'], ['scopeReference', 'Scope reference'], ['sourceRecordId', 'Source record'],
  ];
}

/** Functional destinations only. The caller must enforce account and workspace access. */
export function privateProviderSourceKindsForSection(section:string,surface:'public-linked'|'saved'):ProviderSourceKind[]{
  if(surface==='saved'){
    switch(section){
      case 'equipment':return ['inventory'];
      case 'purchasing':return ['purchases','funding'];
      case 'operations':return ['operations','clinical'];
      case 'medicare':return ['billing'];
      default:return [];
    }
  }
  switch(section){
    case 'equipment':return ['inventory','purchases','funding'];
    case 'grants':return ['purchases','funding'];
    case 'operations':return ['operations'];
    case 'quality':return ['clinical'];
    case 'claims':return ['billing'];
    default:return [];
  }
}

/** Every authorized snapshot kind appears once in the source overview. */
export function publicProfileSnapshotKinds(section:string):ProviderSourceKind[]{
 return section==='sources'?['inventory','purchases','clinical','operations','funding','billing']:privateProviderSourceKindsForSection(section,'public-linked');
}

/** Bind current and historical reads to the expected native primary identity. */
export function providerSnapshotReadPath(agencyId:string,kind:ProviderSourceKind,registryKey:string,revision?:number){
 const params=new URLSearchParams({registryKey});
 if(revision!==undefined)params.set('revision',String(revision));
 return '/api/agencies/'+encodeURIComponent(agencyId)+'/source-snapshots/'+kind+'?'+params;
}
export function assertProviderSnapshotRead(value:unknown,registryKey:string,revision?:number):void{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid provider source response.');
 const row=value as Record<string,unknown>;
 if(row.registryKey!==registryKey||typeof row.binding!=='string'||!/^[a-f0-9]{64}$/.test(row.binding)||typeof row.canWrite!=='boolean')throw Error('Account identity changed. Refresh the profile.');
 if(row.snapshot===null&&revision===undefined)return;
 const report=row.snapshot as Record<string,unknown>|undefined;
 if(!report||typeof report!=='object'||Array.isArray(report)||!Number.isSafeInteger(report.revision)||Number(report.revision)<1||
    (revision!==undefined&&report.revision!==revision)||!Array.isArray(report.rows)||typeof report.source!=='string'||typeof report.savedAt!=='string'||!Number.isFinite(Date.parse(report.savedAt)))throw Error('Invalid provider source revision.');
}
