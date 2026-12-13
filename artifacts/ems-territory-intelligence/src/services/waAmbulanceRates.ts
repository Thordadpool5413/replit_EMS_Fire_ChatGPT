import { validateNpiCheckDigit } from './npiVerificationService';
import type { MatchCandidate } from './officialEligibilityEvidence';

export const WA_RATE_CODES = {
  a0425_mileage: 'A0425 Ground mileage (per mile)',
  a0426_als1_ne: 'A0426 ALS1 non-emergency',
  a0427_als1_e: 'A0427 ALS1 emergency',
  a0428_bls_ne: 'A0428 BLS non-emergency',
  a0429_bls_e: 'A0429 BLS emergency',
  a0433_als2: 'A0433 ALS2',
  a0434_sct: 'A0434 Specialty care transport',
  a0998_non_tx: 'A0998 Treatment without transport',
} as const;
type RateCode = keyof typeof WA_RATE_CODES;
export type WaRate = {
  sourceRow: number; gaso_name: string; gaso_npi: string;
  rate_type: 'resident' | 'nonresident' | 'contract1';
  effective_date: string; recorded_date: string;
  service_counties?: string; service_zips?: string;
  contracted_ambulance_provider?: string; contracted_ambulance_provider_name?: string;
} & Partial<Record<RateCode, string>>;
export type WaContractEvidence = { row: WaRate; rateSettingProfile?: string };
export type WaRateShard = { schemaVersion: 2; state: 'WA'; observedOn: string; sourceUrl: string; byProfile: Record<string, WaRate[]>; byContractorProfile: Record<string, WaContractEvidence[]> };
export function validWaRate(row: WaRate) {
  return Number.isSafeInteger(row.sourceRow) && row.sourceRow > 0 &&
    typeof row.gaso_name === 'string' && Boolean(row.gaso_name.trim()) &&
    typeof row.gaso_npi === 'string' && ['resident','nonresident','contract1'].includes(row.rate_type) &&
    [row.effective_date,row.recorded_date].every(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T00:00:00\.000$/.test(x)) &&
    Object.keys(WA_RATE_CODES).every(k => {const v=row[k as RateCode];return v===undefined || (typeof v==='string' && /^\d+(\.\d+)?$/.test(v) && Number.isFinite(Number(v)));});
}
export function reconcileWaRates(rows: readonly WaRate[], candidates: readonly MatchCandidate[]) {
  const index = new Map<string, Set<string>>();
  for (const p of candidates) {
    if (p.state !== 'WA') throw Error('Wrong state in Washington rate reconciliation');
    for (const npi of p.billingNpis) {
      if (!validateNpiCheckDigit(npi).isValid) continue;
      const keys=index.get(npi)??new Set<string>();
      keys.add(p.key);index.set(npi,keys);
    }
  }
  const byProfile: Record<string,WaRate[]> = {};
  const byContractorProfile:Record<string,WaContractEvidence[]>={};
  const contractorAudit:{sourceRow:number;npi:string|null;disposition:string;candidates:string[];rateSettingProfile?:string}[]=[];
  const seen = new Set<number>();
  const audit = rows.map(row=>{
    if (!validWaRate(row)||seen.has(row.sourceRow)) throw Error('Invalid or duplicate Washington rate source row');
    seen.add(row.sourceRow);
    const matches=Array.from(index.get(row.gaso_npi)??[]).sort();
    const disposition=!validateNpiCheckDigit(row.gaso_npi).isValid?'hold_invalid_npi':
      matches.length===1?'mapped_exact_gaso_npi':matches.length?'hold_multiple_routes':'hold_no_exact_gaso_npi';
    if(disposition==='mapped_exact_gaso_npi') (byProfile[matches[0]]??=[]).push(row);
    // Reuse the exact same established organizational NPI index. The contractor
    // association is a distinct source role, never a second rate-owner attribution.
    if(row.rate_type==='contract1'){
      const npi=row.contracted_ambulance_provider??null;
      const contractorMatches=Array.from(index.get(npi??'')??[]).sort();
      const rateSettingProfile=disposition==='mapped_exact_gaso_npi'?matches[0]:undefined;
      const contractorDisposition=!npi||!validateNpiCheckDigit(npi).isValid?'hold_invalid_contractor_npi':
        contractorMatches.length>1?'hold_multiple_contractor_routes':
        !contractorMatches.length?'hold_no_exact_contractor_npi':
        contractorMatches[0]===rateSettingProfile?'same_rate_setting_profile':
        'mapped_exact_contractor_npi';
      if(contractorDisposition==='mapped_exact_contractor_npi')
        (byContractorProfile[contractorMatches[0]]??=[]).push({row,rateSettingProfile});
      contractorAudit.push({sourceRow:row.sourceRow,npi,disposition:contractorDisposition,candidates:contractorMatches,rateSettingProfile});
    }
    return {sourceRow:row.sourceRow,npi:row.gaso_npi,disposition,candidates:matches};
  });
  return {byProfile,audit,byContractorProfile,contractorAudit};
}
export function parseWaRateShard(value:unknown): WaRateShard {
  const x=value as WaRateShard;
  if(!x||x.schemaVersion!==2||x.state!=='WA'||x.observedOn!=='2026-12-02'||
    x.sourceUrl!=='https://data.wa.gov/d/r9b2-b8ff'||!x.byProfile||typeof x.byProfile!=='object'||Array.isArray(x.byProfile)||!x.byContractorProfile||typeof x.byContractorProfile!=='object'||Array.isArray(x.byContractorProfile)) throw Error('Invalid Washington rate shard');
  const seen=new Set<number>();
  for(const rows of Object.values(x.byProfile)){
    if(!Array.isArray(rows)||!rows.length)throw Error('Invalid Washington rate profile');
    for(const row of rows){if(!validWaRate(row)||seen.has(row.sourceRow)||!validateNpiCheckDigit(row.gaso_npi).isValid)throw Error('Invalid Washington rate association');seen.add(row.sourceRow);}
  }
  const contractorSeen=new Set<number>();
  const rateOwners=new Map(Object.entries(x.byProfile).flatMap(([key,rows])=>rows.map(row=>[row.sourceRow,key] as const)));
  for(const [key,entries] of Object.entries(x.byContractorProfile)){
    if(!Array.isArray(entries)||!entries.length)throw Error('Invalid Washington contractor profile');
    for(const entry of entries){
      const row=entry?.row;
      if(!row||!validWaRate(row)||row.rate_type!=='contract1'||!row.contracted_ambulance_provider||
        !validateNpiCheckDigit(row.contracted_ambulance_provider).isValid||contractorSeen.has(row.sourceRow)||
        entry.rateSettingProfile===key||entry.rateSettingProfile!==rateOwners.get(row.sourceRow))
        throw Error('Invalid Washington contractor association');
      contractorSeen.add(row.sourceRow);
    }
  }
  return x;
}

/** Retained native record, including the source's own role and service geography.
 * Never a current rate, reimbursement, verified operating territory or new identity. */
export type WaRateObservation={role:'rate-setting'|'contractor';row:WaRate;observedOn:string;sourceUrl:string};
export function waRateObservation(row:WaRate,role:WaRateObservation['role'],edition:{observedOn:string;sourceUrl:string}):WaRateObservation{
 if(!validWaRate(row)||role==='contractor'&&row.rate_type!=='contract1'||edition.sourceUrl!=='https://data.wa.gov/d/r9b2-b8ff'||edition.observedOn!=='2026-12-02')throw Error('Invalid retained Washington rate observation');
 return {role,row:{...row},observedOn:edition.observedOn,sourceUrl:edition.sourceUrl};
}
export function waReportedServiceCounties(row:WaRate,lookup:(state:string,label:string)=>string|undefined){
 const labels=(row.service_counties??'').split(',').map(s=>s.trim()).filter(Boolean);
 return [...new Set(labels.map(label=>lookup('WA',label)).filter((id):id is string=>!!id))].sort();
}
