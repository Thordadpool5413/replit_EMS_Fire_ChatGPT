import { validateNpiCheckDigit } from './npiVerificationService';

export type EnrollmentRow = {
  npi: string; enrollmentId: string; pacId: string; organization: string;
  enrollmentState: string; multipleNpi: boolean;
};
export type CredentialRow = {
  credential: string; scope: 'ground' | 'emra' | 'air'; classification: string;
  organization: string; street: string; city: string; zip: string; county: string; reportedState: string;
  sourceUrl: string;
};
export type EligibilityRecord = {
  enrollments: EnrollmentRow[]; credentials: CredentialRow[];
};
export type OfficialEligibilityShard = {
  schemaVersion: 1; state: string; enrollmentExtractDate: string; enrollmentSourceUrl: string;
  credentialObservedOn: string; credentialSourceCovered: boolean;
  byProfile: Record<string, EligibilityRecord>;
};
export type MatchCandidate = {
  key: string; state: string; billingNpis: string[];
  locations: { name: string; address: string; city: string; zip: string }[];
};

function normalize(s: string, street = false) {
  const words: Record<string,string> = street
    ? { street:'st',avenue:'ave',road:'rd',boulevard:'blvd',drive:'dr',lane:'ln',court:'ct',highway:'hwy',place:'pl',north:'n',south:'s',east:'e',west:'w',parkway:'pkwy',circle:'cir',terrace:'ter' }
    : { dept:'department',dist:'district',twp:'township',st:'saint',mt:'mount',ft:'fort' };
  return (s.normalize('NFKD').toLowerCase().replace(/&/g,' and ').match(/[a-z0-9]+/g) ?? []).map(x=>words[x] ?? x).join(' ');
}
function locationKey(name:string,address:string,zip:string) {
  const street=normalize(address.split(',')[0],true);
  const postal=zip.slice(0,5);
  const org=normalize(name);
  if(!/^\d+ /.test(street)||!/^\d{5}$/.test(postal)||!org)return undefined;
  return [org,street,postal].join('|');
}
function indexAdd(index:Map<string,Set<string>>,id:string,key:string) {
  const keys=index.get(id)??new Set<string>();keys.add(key);index.set(id,keys);
}
export function reconcileOfficialEligibility(
  state:string, profiles:readonly MatchCandidate[], enrollments:readonly EnrollmentRow[], credentials:readonly CredentialRow[],
) {
  const npis=new Map<string,Set<string>>(), locations=new Map<string,Set<string>>();
  const keys=new Set<string>();
  for(const p of profiles) {
    if(p.state!==state||keys.has(p.key))throw Error('Duplicate or wrong-state provider route');
    keys.add(p.key);
    for(const npi of new Set(p.billingNpis))if(validateNpiCheckDigit(npi).isValid)indexAdd(npis,npi,p.key);
    for(const p0 of p.locations) {
      const loc=locationKey(p0.name,p0.address,p0.zip);
      if(loc)indexAdd(locations,loc,p.key);
    }
  }
  const byProfile:Record<string,EligibilityRecord>={};
  const audit:{type:'enrollment'|'credential';id:string;status:string;candidates:string[]}[]=[];
  const ensure=(key:string)=>byProfile[key]??(byProfile[key]={enrollments:[],credentials:[]});
  const seen=new Set<string>();
  for(const e of enrollments) {
    if(e.enrollmentState!==state||seen.has(e.enrollmentId))throw Error('Invalid enrollment edition');
    seen.add(e.enrollmentId);
    const candidates=Array.from(npis.get(e.npi)??[]).sort();
    const status=!validateNpiCheckDigit(e.npi).isValid?'hold_invalid_npi':
      candidates.length===1?'mapped_same_state_exact_billing_npi':candidates.length>1?'hold_multiple_provider_routes':'hold_no_same_state_billing_npi';
    audit.push({type:'enrollment',id:e.enrollmentId,status,candidates});
    if(status==='mapped_same_state_exact_billing_npi')ensure(candidates[0]).enrollments.push(e);
  }
  for(const c of credentials) {
    const id=c.scope+':'+c.credential;
    if(seen.has(id)||state!=='MO')throw Error('Invalid state credential edition');
    seen.add(id);
    const loc=locationKey(c.organization,c.street,c.zip);
    const candidates=loc?Array.from(locations.get(loc)??[]).sort():[];
    const status=c.scope==='air'?'hold_air_operator_base_scope':c.reportedState!=='MO'?'hold_non_missouri_or_missing_source_address':
      candidates.length===1?'mapped_exact_name_street_zip':
      candidates.length>1?'hold_multiple_provider_routes':'hold_no_exact_name_street_zip';
    audit.push({type:'credential',id,status,candidates});
    if(status==='mapped_exact_name_street_zip')ensure(candidates[0]).credentials.push(c);
  }
  return {byProfile,audit};
}
export function parseOfficialEligibility(value:unknown,state:string):OfficialEligibilityShard {
  const x=value as OfficialEligibilityShard;
  if(!x||x.schemaVersion!==1||x.state!==state||!x.byProfile||typeof x.byProfile!=='object'||
     x.enrollmentExtractDate!=='2026-09-29'||x.credentialObservedOn!=='2026-12-02'||
     typeof x.credentialSourceCovered!=='boolean'||
     !x.enrollmentSourceUrl.startsWith('https://data.cms.gov/'))throw Error('Invalid eligibility shard');
  for(const row of Object.values(x.byProfile)){
    if(!Array.isArray(row.enrollments)||!Array.isArray(row.credentials))throw Error('Invalid eligibility rows');
    if(row.enrollments.some(e=>e.enrollmentState!==state||!validateNpiCheckDigit(e.npi).isValid||
      !e.enrollmentId||!e.organization))throw Error('Invalid enrollment association');
    if(row.credentials.some(c=>state!=='MO'||c.reportedState!=='MO'||c.scope==='air'||!c.credential||
      !c.sourceUrl.startsWith('https://data.mo.gov/')||!c.organization))throw Error('Invalid state credential association');
  }
  return x;
}
