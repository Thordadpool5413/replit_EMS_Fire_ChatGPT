import type { SourceDirectoryRecord } from './nationalSourceDirectory';
import type {SnapshotLocation} from './nationalLocationSnapshot';
import {isPhysicalStreet,validNpi} from './providerLocationContract';

export type BillingIdentityCandidate = {
  profileKey: string;
  stateCode: string;
  identities: Array<{ name: string; city: string; postalCode: string }>;
};

export type BillingIdentityLink = {
  npi: string;
  sourceUrl: string;
  matchBasis: 'Exact organization name, city, and ZIP'
    | 'Reciprocal CMS and USFA source identity'
    | 'Exact fire organization name and practice address'
    | 'CMS registered DBA and public agency ambulance record';
  corroborationUrl?: string;
};

const keyPart = (value: string) =>
  value.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g, '');

function identityKey(stateCode: string, name: string, city: string, postalCode: string) {
  const zip = postalCode.match(/\d{5}/)?.[0];
  const state = stateCode.trim().toUpperCase();
  const normalizedName = keyPart(name);
  const normalizedCity = keyPart(city);
  return /^[A-Z]{2}$/.test(state) && zip && normalizedName && normalizedCity
    ? [state, normalizedName, normalizedCity, zip].join('|')
    : undefined;
}

/**
 * Cross-reference source identities for billing data only. A match requires an
 * exact organization name, city, and five-digit ZIP, and must be unique in both
 * directions. It does not merge the NPPES identity into operational facts.
 */
export function buildExactBillingIdentityLinks(
  candidates: BillingIdentityCandidate[],
  records: SourceDirectoryRecord[],
): Record<string, BillingIdentityLink> {
  const nppesByAddress = new Map<string, Set<string>>();
  for (const row of records) {
    if (row[1] !== 'NPPES' || row[9] || !/^nppes:\d{10}$/.test(row[0])) continue;
    const key = identityKey(row[3], row[2], row[4], row[5]);
    if (!key) continue;
    const npis = nppesByAddress.get(key) ?? new Set<string>();
    npis.add(row[0].slice(6));
    nppesByAddress.set(key, npis);
  }

  const candidateMatches = new Map<string, Set<string>>();
  const ownersByNpi = new Map<string, Set<string>>();
  for (const candidate of candidates) {
    const matches = new Set<string>();
    for (const identity of candidate.identities) {
      const key = identityKey(candidate.stateCode, identity.name, identity.city, identity.postalCode);
      if (!key) continue;
      for (const npi of nppesByAddress.get(key) ?? []) matches.add(npi);
    }
    for (const npi of matches) {
      const profileKeys = ownersByNpi.get(npi) ?? new Set<string>();
      profileKeys.add(candidate.profileKey);
      ownersByNpi.set(npi, profileKeys);
    }
    candidateMatches.set(candidate.profileKey, matches);
  }

  const links: Record<string, BillingIdentityLink> = {};
  for (const [profileKey, matches] of candidateMatches) {
    if (matches.size !== 1) continue;
    const [npi] = matches;
    if (ownersByNpi.get(npi)?.size !== 1) continue;
    links[profileKey] = {
      npi,
      sourceUrl: 'https://npiregistry.cms.hhs.gov/provider-view/' + npi,
      matchBasis: 'Exact organization name, city, and ZIP',
    };
  }
  return links;
}

/** Billing-only recovery. Institutional abbreviation equivalence is deliberately
 * finite and does not authorize a canonical alias, station association, or
 * service-area inference. Both retained original physical sites must agree.
 * All native candidate rows participate in ambiguity checks before eligibility. */
const fireWord=(value:string)=>value.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
function fireInstitution(value:string){
 const words=fireWord(value).split(' ');
 const expansions:Record<string,string>={VOL:'VOLUNTEER',VFD:'VOLUNTEER FIRE DEPARTMENT',FD:'FIRE DEPARTMENT',DEPT:'DEPARTMENT',DIST:'DISTRICT',TWP:'TOWNSHIP',SSD:'SPECIAL SERVICES DISTRICT'};
 const name=words.map(word=>expansions[word]??word).join(' ').replace(/ (?:INC|INCORPORATED)$/,'').trim();
 return /\bFIRE\b/.test(name)&&/\b(?:DEPARTMENT|DISTRICT|COMPANY|AUTHORITY)\b/.test(name)?name:undefined;
}
function fireStreet(value:string){
 const expansions:Record<string,string>={STREET:'ST',ROAD:'RD',AVENUE:'AVE',BOULEVARD:'BLVD',DRIVE:'DR',LANE:'LN',COURT:'CT',HIGHWAY:'HWY',NORTH:'N',SOUTH:'S',EAST:'E',WEST:'W'};
 return fireWord(value).split(' ').map(word=>expansions[word]??word).join(' ');
}
export function buildExactFirePracticeBillingLinks(
 state:string, records:readonly SourceDirectoryRecord[], locations:ReadonlyMap<string,SnapshotLocation>,
 verifiedGroundNpis:ReadonlySet<string>, eligibleTargets:ReadonlySet<string>,
 occupiedTargets:ReadonlySet<string>, occupiedNpis:ReadonlySet<string>,
):Record<string,BillingIdentityLink>{
 const fire=new Map<string,Set<string>>(), billing=new Map<string,Set<string>>();
 for(const row of records){
  if(row[3]!==state||row[9])continue;
  const isFire=row[1]==='USFA'&&row[0].startsWith('usfa:'+state+':');
  const isBilling=row[1]==='NPPES'&&/^nppes:\d{10}$/.test(row[0]);
  if(!isFire&&!isBilling)continue;
  const id=isFire?'FDID:'+row[0].slice(5):'NPI:'+row[0].slice(6);
  const loc=locations.get(id),name=fireInstitution(row[2]);
  // No inferred site, directory donor, unverified county, or mailing address.
  if(!name||!loc||loc.state!==state||loc.source!==row[1]||loc.name!==row[2]||
     loc.status!=='mapped'||!loc.match||loc.primaryAddressEvidence||loc.officialAddressEvidence||
     !loc.address||!loc.address.zip||!isPhysicalStreet(loc.address.street)||
     !/^\d{5}$/.test(loc.countyFips)||loc.sourceCounty&&loc.sourceCounty!==loc.countyFips||
     row[6]&&row[6]!==loc.countyFips||isFire&&!row[6])continue;
  if(loc.address.state!==state||fireWord(loc.address.city)!==fireWord(row[4])||loc.address.zip!==row[5].slice(0,5))continue;
  if(row[10]&&fireStreet(row[10])!==fireStreet(loc.address.street))continue;
  const key=JSON.stringify([state,name,fireStreet(loc.address.street),fireWord(loc.address.city),loc.address.zip,loc.countyFips]);
  const index=isFire?fire:billing,items=index.get(key)??new Set<string>();
  items.add(isFire?id:id.slice(4));index.set(key,items);
 }
 const pairs=new Map<string,Set<string>>(),owners=new Map<string,Set<string>>();
 for(const [key,targets] of fire){
  for(const target of targets)for(const npi of billing.get(key)??[]){
   const npis=pairs.get(target)??new Set<string>();npis.add(npi);pairs.set(target,npis);
   const linked=owners.get(npi)??new Set<string>();linked.add(target);owners.set(npi,linked);
  }
 }
 const result:Record<string,BillingIdentityLink>={};
 for(const [target,npis] of pairs){
  if(npis.size!==1||!eligibleTargets.has(target)||occupiedTargets.has(target))continue;
  const [npi]=npis;
  if(owners.get(npi)?.size!==1||!validNpi(npi)||!verifiedGroundNpis.has(npi)||occupiedNpis.has(npi))continue;
  result[target]={npi,sourceUrl:'https://npiregistry.cms.hhs.gov/provider-view/'+npi,
   matchBasis:'Exact fire organization name and practice address'};
 }
 return result;
}
