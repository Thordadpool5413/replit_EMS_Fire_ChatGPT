import {readFile} from './directBuildReads';
import { createHash } from 'node:crypto';
import { unzipSync, strFromU8 } from 'fflate';
import type { LegacyParent } from '../src/services/usfaStationCatalog';
import type { NerisCatalogDepartment } from '../src/services/nerisStationCatalog';
import { stationHistorySource, type ArchivedStation, type StationSourceObservation } from '../src/services/stationHistory';
import { departmentProfile, profileSourceKey } from '../src/services/departmentIdentity';

export type HistoricStationSite = {
  OBJECTID: number;
  NAME: string;
  TELEPHONE: string;
  PHONELOC: string;
  ADDRESS: string;
  ADDRESS2?: string;
  CITY: string;
  STATE: string;
  ZIP: string;
  FDID: string;
  CONTDATE: number | null;
  COUNTY?: string;
  FIPS?: string | null;
  GEOPREC?: string | null;
  EMS?: string;
  LEVEL_?: string;
  EMSLICENSE?: string;
  SPECIALTY?: string;
  NUMTRKS: number;
  NUMABUL: number;
  TOTAL_VEHI: number;
  FRST_MBRS: number;
  EMS_MBRS: number;
  TOTALPERS: number;
};
const root = new URL('../../../scripts/data/evidence/primary-hifld-fire/2026-11-26/', import.meta.url);
export type HistoricReportedPoint={latitude:number;longitude:number};
export function reportedStationCounty(row:HistoricStationSite):string|undefined{
 return typeof row.FIPS==='string'&&row.FIPS.trim()?row.FIPS:undefined;
}
export async function historicSites(points?:Map<string,HistoricReportedPoint>) {
  const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
  const bytes = await readFile(new URL('original.zip', root));
  if (createHash('sha256').update(bytes).digest('hex') !== manifest.archiveSha256)
    throw Error('Station source archive mismatch');
  const shards = unzipSync(bytes, { filter: (entry) => /^source\/pages\/\d+\.json$/.test(entry.name) });
  const states = new Map<string, HistoricStationSite[]>();
  let count = 0;
  for (const data of Object.values(shards)) {
    const page=JSON.parse(strFromU8(data)) as {geometryType?:string;spatialReference?:{wkid?:number;latestWkid?:number};features:{attributes:HistoricStationSite;geometry?:{x?:unknown;y?:unknown}|null}[]};
    const wgs84=page.geometryType==='esriGeometryPoint'&&(page.spatialReference?.latestWkid??page.spatialReference?.wkid)===4326;
    for (const { attributes: r,geometry } of page.features) {
      const x=geometry?.x,y=geometry?.y;
      if(points&&wgs84&&typeof x==='number'&&typeof y==='number'&&Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=180&&Math.abs(y)<=90&&(x!==0||y!==0)){
        points.set(r.STATE+'/'+r.OBJECTID,{latitude:y,longitude:x});
      }
      const list = states.get(r.STATE) ?? [];
      list.push(r);
      states.set(r.STATE, list);
      count++;
    }
  }
  if (count !== manifest.sourceCount) throw Error('Station source count mismatch');
  return states;
}
/** Additional historical source county context only. Never use these points
 * as current provider locations, service areas or identity evidence.
 * An existing ZIP/locality result is preserved; an existing contradictory or
 * unusable crosswalk cannot be bypassed by this additional fallback. */
export function corroboratedHistoricalStationCounty(
 row:HistoricStationSite,point:HistoricReportedPoint|undefined,state:string,
 zipCounties:Readonly<Record<string,string>>,localityCounties:Readonly<Record<string,string>>,
 countyState:ReadonlyMap<string,string>,countyNames:Readonly<Record<string,string>>,
 countyAtPoint:(point:[number,number],state:string)=>string,
):{county:string;countyBasis:string}|undefined{
 const fips=reportedStationCounty(row),postal=(row.ZIP??'').trim();
 const city=(row.CITY??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
 if(!point||!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)||Math.abs(point.latitude)>90||Math.abs(point.longitude)>180||(!point.latitude&&!point.longitude)||row.STATE!==state||!fips||!/^\d{5}$/.test(fips)||countyState.get(fips)!==state||!Object.hasOwn(countyNames,fips))return;
 if(!['ONENTITY','BLOCKFACE'].includes(row.GEOPREC??'')||!/^\d{5}(?:-\d{4})?$/.test(postal)||!city||!/^\d+\s+\S/.test((row.ADDRESS??'').trim()))return;
 const zip=postal.slice(0,5);
 if(Object.hasOwn(zipCounties,zip)||Object.hasOwn(localityCounties,state+':'+city+':'+zip))return;
 if(countyAtPoint([point.latitude,point.longitude],state)!==fips)return;
 return {county:fips,countyBasis:'HIFLD historical reported county FIPS and '+(row.GEOPREC==='ONENTITY'?'on-entity':'blockface')+' point agree with bundled county boundary'};
}
const words = (s: string | null | undefined) =>
  (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const streetWords: Record<string, string> = {
  road: 'rd',
  avenue: 'ave',
  street: 'st',
  boulevard: 'blvd',
  drive: 'dr',
  highway: 'hwy',
  north: 'n',
  south: 's',
  east: 'e',
  west: 'w',
};
function siteKey(street: string | null, city: string | null, zip: string | null) {
  if (!street || !/^\d/.test(street) || !city || !zip) return;
  return [
    words(street)
      .split(' ')
      .map((w) => streetWords[w] || w)
      .join(' '),
    words(city),
    zip.slice(0, 5),
  ].join('/');
}
export type NativeUsfaHeadquarters={name:string;state:string;street:string;city:string;zip:string};
/** The native registry edition can corroborate a historical relationship only
 * with a unique full headquarters street, locality and postal address. */
export function nativeHeadquartersSiteKey(row:NativeUsfaHeadquarters){
  if(!/^[A-Z]{2}$/.test(row.state)||!/^\d{5}(?:-\d{4})?$/.test(row.zip)||!words(row.city)||!/[a-z]/i.test(row.street))return;
  const key=siteKey(row.street,row.city,row.zip);
  return key&&row.state+'/'+key;
}
function exactHeadquartersOperator(value:string){
 return operatorName(value).replace(/\bfire co\b/g,'fire company')
  .replace(/\bvfd\b/g,'volunteer fire department').replace(/\bfd\b/g,'fire department')
  .replace(/\s+(?:inc|incorporated)$/,'').trim();
}
export function corroboratesNativeHeadquarters(row:HistoricStationSite,native:NativeUsfaHeadquarters){
 if(row.ADDRESS2?.trim())return false;
 const address=nativeHeadquartersSiteKey(native);
 if(!address||address!==nativeHeadquartersSiteKey({name:row.NAME,state:row.STATE,street:row.ADDRESS,city:row.CITY,zip:row.ZIP}))return false;
 const name=exactHeadquartersOperator(native.name),reported=exactHeadquartersOperator(row.NAME);
 if(!/\b(?:fire|rescue|ems|emergency)\b/.test(name)||
   !/[a-z]/.test(name.replace(/\b(?:fire|department|rescue|district|volunteer|station|county|ems|emergency|services|service|city|town|township|village|company|of|the)\b/g,'')))return false;
 return reported===name||reported.startsWith(name+' ')&&/^(?:fire )?(?:station|house|headquarters)(?: (?:no|number))?(?: [a-z0-9]+)?$/.test(reported.slice(name.length+1));
}
function operatorName(s: string) {
  return words(s)
    .replace(/^(city|town|village) of /, '')
    .replace(/\bdept\b/g, 'department')
    .replace(/\bvol\b/g, 'volunteer')
    .replace(/\band\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// Require a meaningful operating name and either exact equality or a specific
// station suffix. This stricter rule is used only for additional alias recovery.
function aliasAgrees(site:string,department:string){
  const full=operatorName(site),name=operatorName(department);
  if(!/[a-z]/.test(name.replace(/\b(fire|department|rescue|district|volunteer|station|county|ems)\b/g,'')))return false;
  if(full===name)return true;
  if(!full.startsWith(name+' '))return false;
  return /^(?:fire )?(?:station|company|engine|house|headquarters)(?: (?:no|number))?(?: [a-z0-9]+)?$/.test(full.slice(name.length+1));
}
function namesAgree(site: string, department: string) {
  const name = operatorName(department),
    full = operatorName(site);
  return (
    /[a-z]/.test(name.replace(/\b(fire|department|rescue|district|volunteer|station|county)\b/g, '')) &&
    (full === name || full.startsWith(name + ' '))
  );
}

/** Explicit ordinal agreement, not fuzzy station-name or address-only matching. */
function stationOrdinal(name:string|null|undefined){
 return words(name).match(/^(?:fire )?station (?:(?:no|number) )?([0-9]+[a-z]?)$/)?.[1];
}
function exactParentStationLabel(historical:string,parent:string,current:string|null){
 const source=operatorName(historical),owner=operatorName(parent);
 if(!/\b(?:fire|rescue|ems)\b/.test(owner)||!/[a-z]/.test(owner.replace(/\b(city|town|township|village|county|fire|department|rescue|district|volunteer|station|ems|service|services|of|the)\b/g,'')))return false;
 if(!source.startsWith(owner+' '))return false;
 const sourceOrdinal=stationOrdinal(source.slice(owner.length+1));
 const currentName=operatorName(current??'');
 const currentOrdinal=stationOrdinal(currentName.startsWith(owner+' ')?currentName.slice(owner.length+1):currentName);
 return !!sourceOrdinal&&sourceOrdinal===currentOrdinal;
}
/** Narrow organizational-form variation, only with a unique physical NERIS
 * site and matching explicit station ordinal. A distinctive complete stem
 * must agree; a common place token, name similarity, address or FDID alone
 * is insufficient. Never change the original FDID or infer current ownership. */
function fireCompanyStem(name:string){
 const value=operatorName(name).replace(/\s+(?:inc|incorporated)$/,'');
 const stem=value.match(/^(.+?) (?:volunteer )?fire(?: rescue)? (?:department|company|district)$/)?.[1];
 return stem&&/[a-z]/.test(stem.replace(/\b(city|town|township|village|county|fire|department|rescue|district|volunteer|station|ems|service|services|company|of|the)\b/g,''))?stem:undefined;
}
function exactOperatorFormStationLabel(historical:string,parent:string,current:string|null){
 const name=operatorName(historical).match(/^(.+?) ((?:fire )?station (?:(?:no|number) )?[0-9]+[a-z]?)$/);
 if(!name)return false;
 const stem=fireCompanyStem(name[1]);
 return !!stem&&stem===fireCompanyStem(parent)&&stationOrdinal(name[2])===stationOrdinal(current);
}
// Reconcile the historical department only. A station suffix on the archive
// is not an assertion that this is the current station with that ordinal.
function historicOperator(value:string, removeStation=false){
 const label=exactHeadquartersOperator(value);
 // Some archive labels include both an ordinal and a headquarters marker.
 // Strip one combined suffix only. Never remove a second operating name.
 const site=removeStation?label.replace(/ (?:fire )?station (?:(?:no|number) )?[0-9]+[a-z]? (?:headquarters|main station|central station)$/,''):label;
 const operator=removeStation&&site===label?label.replace(/ (?:fire )?(?:(?:main|central) station|(?:station|house|headquarters)(?: (?:no|number))?(?: [0-9]+[a-z]?)?)$/,''):site;
 return operator.replace(/ (inc|incorporated)$/,'')
   .replace(/\bemergency medical services\b/g,'ems')
   .replace(/\bvolunteer fire\b/g,'fire')
   .replace(/\b(fire company|fire district|fire protection district) (?:no|number) (\d+)$/,'$1 $2');
}
function distinctiveFireOperator(value:string){
 return /\bfire\b/.test(value)&&!(/\b(?:station|headquarters|engine|ladder)\b/.test(value))&&
  /[a-z]/.test(value.replace(/\b(?:city|town|township|village|county|fire|protection|department|rescue|district|volunteer|station|ems|emergency|service|services|company|association|inc|of|the|no|number)\b/g,''));
}
function sameFireDepartmentAtHeadquarters(a:string,b:string){
 // Require the entire distinguishing name and a fire department or rescue
 // designation on both sides. Never interchange districts or companies.
 const department=(s:string)=>s.match(/^(.+) fire (?:rescue(?: department)?|department(?: rescue)?)$/)?.[1];
 return !!department(a)&&department(a)===department(b);
}
// Compare public lines only in memory. A shared dispatch number must not
// establish the operator of a station, even with a matching department ID.
export function publicLine(raw:string|undefined){
 if(!raw||!/^[+()0-9. \-]+$/.test(raw))return;
 const n=raw.replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'');
 if(/^[2-9]\d{2}[2-9]\d{6}$/.test(n)&&!/(\d)\1{6}$/.test(n))return n;
 return undefined;
}
export class OperatorIndex {
 readonly phones=new Map<string, number>();
 readonly addresses=new Map<string, Set<string>>();
 readonly departments=new Map<string, {name:string;city:string;zip:string;county:string;line?:string}>();
 observe(row:Record<string,string>){
  const line=publicLine(row['HQ phone']);
  if(line)this.phones.set(line,(this.phones.get(line)??0)+1);
  const site=siteKey(row['HQ addr1'],row['HQ city'],row['HQ zip']);
  if(!site)return;
  const key=row['HQ state']+'/'+site;
  const occupants=this.addresses.get(key)??new Set<string>();
  occupants.add('FDID:'+row['HQ state']+':'+row.FDID);
  this.addresses.set(key,occupants);
 }
 // Only the archive's exact FDID, state, name, city and ZIP crosswalk
 // can enroll a department. Unmatched native rows still count above.
 accept(key:string,row:Record<string,string>){
  this.departments.set(key,{name:row['Fire dept name'],city:row['HQ city'],zip:row['HQ zip'],
   county:row.County,line:publicLine(row['HQ phone'])});
 }
}
// Compare the entire jurisdiction, retaining numbers and directional words.
// A different suffix requires an independent unique physical HQ AND phone.
function headquartersStem(name:string){
 const stem=name.match(/^(.+) fire (?:department(?: rescue)?|rescue(?: department| services?)?|protection district|district|services?|ems|emergency services?|department ems)$/)?.[1];
 return stem&&/[a-z]{3}/.test(stem)&&!/\b(?:district|department|fire|company|station|rescue|authority|ems)\b/.test(stem)?stem:undefined;
}
// A company may be a subordinate station. Only pair its unnumbered
// label with a department under the exclusive HQ + phone checks below.
function companyStem(name:string){
 return headquartersStem(name.replace(/ fire company$/,' fire department'));
}
function expandPlace(value:string){
 // Only used under the exclusive HQ, FDID, locality and phone gates.
 return value.replace(/^the /,'').replace(/^st /,'saint ').replace(/^mt /,'mount ')
  .replace(/^ft /,'fort ').replace(/\btwp (?=fire )/,'township ')
  .replace(/ fire prot dist$/,' fire protection district')
  .replace(/ fire dist$/,' fire district');
}
function fireFamily(name:string){
 return name.replace(/ fire (?:rescue(?: department)?|department(?: rescue)?)$/,' fire department');
}
// Additional forms must preserve both fire and EMS, or the exact numbered
// organization and its type. A station number cannot supply a missing ordinal.
function explicitOperatorForm(value:string){
 const ems=value.match(/^(.+) fire (?:ems(?: department)?|department ems)$/);
 const numbered=value.match(/^(.+) (fire(?: rescue)? (?:department|company)) (?:(?:no|number) )?([1-9][0-9]*|one)$/);
 const place=ems?.[1]??numbered?.[1];
 if(!place||headquartersStem(place+' fire department')!==place)return;
 return numbered?place+' '+numbered[2]+' '+(numbered[3]==='one'?'1':numbered[3]):place+' fire ems';
}
function firePlace(value:string){
 return expandPlace(value).match(/^(.+?) fire(?: |$)/)?.[1];
}
export type HistoricStationDisposition={sourceId:number;status:'linked'|'identity_conflict'|'unmatched'|'no_historical_measure';providerKey?:string;stationId?:string;basis?:'native_fdid_and_name'|'native_station_address_and_parent'|'native_fdid_and_confirmed_alias'|'native_fdid_and_station_name_address'|'native_station_name_address_parent_retired_key'|'native_shared_address_unique_station_name'|'native_station_label_address_parent_unresolved_fdid'|'native_station_operator_form_ordinal_address'|'native_fdid_name_verified_usfa_hq_address'|'fdid_operator_usfa_site'|'fdid_operator_usfa_station'|'operator_neris_site'|'archive_operator_line'|'archive_hq_line';stationReviewGap?:import('../src/services/stationHistory').StationReviewGap;claimedKey?:string;candidateKeys?:string[];sourceName?:string;sourceAddress?:string};
export function matchHistoricStations(
  state: string,
  sites: HistoricStationSite[],
  parents: NerisCatalogDepartment[],
  agencyNames: Map<string, string>,
  dispositions?:HistoricStationDisposition[],
  confirmedNames:ReadonlyMap<string,readonly string[]>=new Map(),
  usfaHeadquarters:ReadonlyMap<string,NativeUsfaHeadquarters>=new Map(),
  legacy:readonly LegacyParent[]=[],
  index?:OperatorIndex,
) {
  const sourceSites = new Map<string, { key: string; id: string; parent: string; name:string|null; postal:string|null; parentState:string; unit:string|null }[]>();
  for (const parent of parents) {
    const key = profileSourceKey(departmentProfile({ state, source: 'neris', id: parent.id }));
    for (const station of parent.stations) {
      if (station.parentNameConflict || !station.physicalStreetFormat || station.address[3]!==state) continue;
      const k = siteKey(station.address[0], station.address[2], station.address[4]);
      if (!k) continue;
      const list = sourceSites.get(k) ?? [];
      list.push({ key, id: station.id, parent: parent.name, name:station.name, postal:station.address[4], parentState:parent.state, unit:station.address[1] });
      sourceSites.set(k, list);
    }
  }
  const legacyAtSite=new Map<string,LegacyParent[]>();
  for(const parent of legacy){
    if(parent.state!==state||parent.key!=='FDID:'+state+':'+parent.fdid)continue;
    for(const station of parent.stations){
      const [street,,city,region,zip]=station.address;
      const k=region===state&&siteKey(street,city,zip);
      if(k)legacyAtSite.set(k,[...(legacyAtSite.get(k)??[]),parent]);
    }
  }
  const archiveSites=new Map<string,number>();
  const lineClaims=new Map<string,Set<string>>();
  for(const row of sites){
    const archiveSite=siteKey(row.ADDRESS,row.CITY,row.ZIP);
    if(archiveSite)archiveSites.set(archiveSite,(archiveSites.get(archiveSite)??0)+1);
    const line=publicLine(row.TELEPHONE);
    if(row.PHONELOC!=='YES'||!line)continue;
    const ids=lineClaims.get(line)??new Set<string>();
    ids.add(row.FDID.trim());
    lineClaims.set(line,ids);
  }
  const firePlaces=new Map<string,number>();
  const placeStems=new Map<string,number>();
  const companyStems=new Map<string,number>();
  const stems=new Map<string,number>();
  const families=new Map<string,number>();
  const operators=new Map<string,number>();
  for(const name of agencyNames.values()){
    const norm=historicOperator(name);
    const fireName=firePlace(norm);
    if(fireName)firePlaces.set(fireName,(firePlaces.get(fireName)??0)+1);
    const place=companyStem(expandPlace(norm));
    if(place)placeStems.set(place,(placeStems.get(place)??0)+1);
    const candidate=companyStem(norm);
    if(candidate)companyStems.set(candidate,(companyStems.get(candidate)??0)+1);
    const stem=headquartersStem(norm);
    if(stem)stems.set(stem,(stems.get(stem)??0)+1);
    const family=fireFamily(norm);
    families.set(family,(families.get(family)??0)+1);
    operators.set(norm,(operators.get(norm)??0)+1);
  }
  const results: Record<string, ArchivedStation[]> = {};
  for (const r of sites) {
    const k = siteKey(r.ADDRESS, r.CITY, r.ZIP);
    const matched = k ? sourceSites.get(k) : undefined;
    const site = matched?.length === 1 ? matched[0] : undefined;
    // Multiple retained stations may legitimately share an address within a
    // single department. Recover only a unique exact named site, and never
    // resolve across competing canonical departments.
    const exactNamedSites=(matched??[]).filter(m=>!!m.name&&!!words(r.NAME)&&words(m.name)===words(r.NAME));
    const sharedNamedSite=matched&&matched.length>1&&new Set(matched.map(m=>m.key)).size===1&&exactNamedSites.length===1
      ?exactNamedSites[0]:undefined;
    const claimed = r.FDID.trim() ? 'FDID:' + state + ':' + r.FDID.trim() : undefined;
    const own = claimed && agencyNames.get(claimed);
    const exact = !!own && namesAgree(r.NAME, own);
    const paired = !!site && namesAgree(r.NAME, site.parent) && (!claimed || claimed === site.key);
    const alias=!!own&&!!claimed&&(confirmedNames.get(claimed)??[]).some(name=>aliasAgrees(r.NAME,name));
    const stationCorroborated=!!own&&!!site&&site.key===claimed&&!!site.name&&
      !!words(site.name)&&words(r.NAME)===words(site.name);
    const candidateKeys=[...new Set([...(own&&claimed?[claimed]:[]),...(matched??[]).map(m=>m.key).filter(key=>agencyNames.has(key))])].sort();
    const sourceAddress=[r.ADDRESS,r.CITY,r.STATE,r.ZIP].map(v=>(v??'').trim()).filter(Boolean).join(', ');
    const sourceContext={sourceId:r.OBJECTID,claimedKey:claimed,candidateKeys,sourceName:r.NAME,sourceAddress};
    // A shared or contradictory station address must not authorize an additional match.
    const additional=(alias||stationCorroborated)&&(!matched?.length||matched.every(m=>m.key===claimed));
    // A historical FDID absent from the current canonical directory does not prove
    // a different operating identity. Recover only a named physical site when the
    // single retained current station and its named parent independently agree.
    // Do not create or rewrite the historical FDID relationship.
    const retiredSite=!!claimed&&!own&&!!site&&agencyNames.has(site.key)&&!!site.name&&
      words(r.NAME)===words(site.name)&&aliasAgrees(r.NAME,site.parent)&&
      candidateKeys.length===1&&candidateKeys[0]===site.key;
    const sharedRecovery=!!sharedNamedSite&&agencyNames.has(sharedNamedSite.key)&&
      (own?claimed===sharedNamedSite.key:aliasAgrees(r.NAME,sharedNamedSite.parent))&&
      candidateKeys.length===1&&candidateKeys[0]===sharedNamedSite.key&&
      r.STATE===state;
    // The old FDID remains unresolved; only the historical site association
    // is recovered, using the exact physical site, named parent and ordinal.
    const stationLabelRecovery=!!claimed&&!own&&!!site&&agencyNames.has(site.key)&&
      r.STATE===state&&/^\d{5}(?:-\d{4})?$/.test(r.ZIP)&&
      candidateKeys.length===1&&candidateKeys[0]===site.key&&
      exactParentStationLabel(r.NAME,site.parent,site.name);
    const operatorFormRecovery=!!site&&agencyNames.has(site.key)&&(!claimed||claimed===site.key)&&
      r.STATE===state&&site.parentState===state&&/^\d{5}(?:-\d{4})?$/.test(r.ZIP)&&/^\d{5}(?:-\d{4})?$/.test(site.postal??'')&&
      candidateKeys.length===1&&candidateKeys[0]===site.key&&
      exactOperatorFormStationLabel(r.NAME,site.parent,site.name);
    // Resolve the historical source relationship, not present station ownership.
    // The source FDID must remain a canonical key, the native USFA headquarters
    // address was unique in the full retained USFA edition, and every retained
    // current physical station candidate must agree with that same provider.
    const hq=claimed?usfaHeadquarters.get(claimed):undefined;
    const hqRecovery=!!own&&!!claimed&&!!hq&&r.STATE===state&&
      candidateKeys.length===1&&candidateKeys[0]===claimed&&
      (!matched?.length||matched.every(m=>m.key===claimed))&&corroboratesNativeHeadquarters(r,hq);
    // A single candidate is only a starting point. Recheck all physical
    // parents, including those absent from the canonical directory.
    const operator=historicOperator(r.NAME,true);
    const sole=candidateKeys.length===1?candidateKeys[0]:undefined;
    const legacyParents=k?legacyAtSite.get(k):undefined;
    // A station ordinal alone cannot identify an operator. Test only the
    // complete locality followed by a defined fire station or service suffix.
    const city=words(r.CITY);
    const owner=sole?historicOperator(agencyNames.get(sole)!):'';
    const qualifiers=['city','municipal','township','town','village','community','rural','area'];
    const singlePlace=()=>[city,...qualifiers.map(q=>city+' '+q)].reduce((n,v)=>n+(placeStems.get(expandPlace(v))??0),0)===1;
    const stationStem=exactHeadquartersOperator(r.NAME).match(/^(.+?) (?:volunteer )?fire station(?: (?:no |number )?[0-9]+[a-z]?)?$/)?.[1];
    const stationPair=!!city&&stationStem===city&&owner===city+' fire department'&&
      headquartersStem(owner)===city&&singlePlace();
    const clean=!!sole&&!!k&&r.STATE===state&&!r.ADDRESS2?.trim()&&
      /^\d{5}(?:-\d{4})?$/.test(r.ZIP)&&/[a-z]/i.test(r.ADDRESS)&&
      (!claimed||claimed===sole)&&(!matched||matched.every(m=>m.key===sole&&m.parentState===state))&&
      !legacyParents?.some(parent=>parent.key!==sole)&&(distinctiveFireOperator(operator)||stationPair);
    const native=clean&&hq&&own&&claimed===sole&&hq.state===state&&
      historicOperator(hq.name)===owner&&distinctiveFireOperator(owner)&&
      words(hq.city)===words(r.CITY)&&hq.zip.slice(0,5)===r.ZIP.slice(0,5);
    const identical=operator===owner&&operators.get(owner)===1;
    const sameHq=native&&nativeHeadquartersSiteKey(hq)===state+'/'+k;
    const legacyMatch=legacyParents?.length===1&&legacyParents[0].key===claimed&&
      historicOperator(legacyParents[0].name)===owner&&legacyParents[0].stations.some(station=>{
        const addr=station.physicalAddressCandidate;
        return addr?.state===state&&!station.address[1]?.trim()&&!station.duplicateSourceFields&&
          siteKey(addr.street,addr.city,addr.zip)===k;
      });
    const siteBasis=sameHq&&operators.get(owner)===1&&(identical||sameFireDepartmentAtHeadquarters(operator,owner))?'fdid_operator_usfa_site':
      clean&&claimed&&legacyMatch&&identical?'fdid_operator_usfa_station':
      clean&&identical&&site&&!site.unit?.trim()&&site.key===sole&&historicOperator(site.parent)===owner&&
      /^\d{5}(?:-\d{4})?$/.test(site.postal??'')?'operator_neris_site':undefined;
    // Deliberately assign only the historical operator. A headquarters
    // phone corroborates identity but cannot locate a present-day station.
    const stem=headquartersStem(owner);
    const variant=fireFamily(operator)!==fireFamily(owner);
    const company=companyStem(owner);
    const companyPair=company&&companyStems.get(company)===1&&companyStem(operator)===company&&
      ((owner.endsWith(' fire company')&&operator.endsWith(' fire department'))||
       (operator.endsWith(' fire company')&&owner.endsWith(' fire department')));
    // Expand only a leading place abbreviation. Keep the exact service suffix.
    const place=headquartersStem(expandPlace(owner));
    const samePlace=place&&placeStems.get(place)===1&&owner!==operator&&expandPlace(owner)===expandPlace(operator);
    // An inserted CITY must describe the complete source locality. Keep
    // the fire department suffix and exclude competing registry stems.
    const cityPair=city.length>=3&&operator===city+' city fire department'&&
      owner===city+' fire department'&&placeStems.get(expandPlace(city))===1&&
      !placeStems.has(expandPlace(city+' city'));
    // Locality-qualified department aliases only. Neither station numbers
    // nor company/district designations may be discarded. A second catalog
    // operator with any allowed locality qualifier blocks this recovery.
    const localityPair=city.length>=3&&/^[a-z]/.test(city)&&!!headquartersStem(city+' fire department')&&
      qualifiers.some(q=>(operator===city+' '+q+' fire department'&&owner===city+' fire department')||
       (owner===city+' '+q+' fire department'&&operator===city+' fire department'))&&
      singlePlace();
    // Keep a district distinct from a department. Added service words are
    // historical names only and convey no present-day EMS capability.
    const servicePair=!!stem&&stems.get(stem)===1&&placeStems.get(expandPlace(stem))===1&&
      ((operator===stem+' fire ems department'&&owner===stem+' fire department')||
       (operator===stem+' fire rescue district'&&owner===stem+' fire district'));
    const corroboratedVariant=variant&&sameHq&&(stationPair||servicePair||localityPair||cityPair||samePlace||companyPair||(stem&&headquartersStem(operator)===stem&&stems.get(stem)===1));
    // Extra spelling forms require a unique historical site in addition to
    // the native address, exclusive public line and all physical parent checks.
    const form=variant&&!corroboratedVariant&&sameHq&&k&&archiveSites.get(k)===1?explicitOperatorForm(owner):undefined;
    const spellingPair=!!form&&form===explicitOperatorForm(operator)&&firePlaces.get(firePlace(owner)!)===1;
    const gap=()=>{
      const contact=claimed&&index?.departments.get(claimed);
      if(!contact)return 'registry';
      if((!distinctiveFireOperator(operator)&&!stationPair)||!distinctiveFireOperator(owner)||
         historicOperator(contact.name)!==owner||(variant&&!corroboratedVariant&&!spellingPair)||
         families.get(fireFamily(owner))!==1)return 'operator';
      if(!words(r.CITY)||!words(r.COUNTY)||words(r.CITY)!==words(contact.city)||
         words(r.COUNTY)!==words(contact.county)||!/^\d{5}(?:-\d{4})?$/.test(contact.zip)||
         !/^\d{5}(?:-\d{4})?$/.test(r.ZIP)||r.ZIP.slice(0,5)!==contact.zip.slice(0,5))return spellingPair?'operator':'locality';
      if(!clean||!k||[...(index?.addresses.get(state+'/'+k)??[])].some(key=>key!==claimed))return spellingPair?'operator':'site';
      const line=publicLine(r.TELEPHONE);
      if(!line||r.PHONELOC!=='YES'||contact.line!==line||index?.phones.get(line)!==1||
         lineClaims.get(line)?.size!==1)return spellingPair?'operator':'line';
      return undefined;
    };
    const sameId=!!claimed&&claimed===sole&&!!own;
    const stationReviewGap=sameId?gap():undefined;
    const phoneBasis=sameId&&!stationReviewGap?(variant?'archive_hq_line':'archive_operator_line'):undefined;
    const basis=exact?'native_fdid_and_name':paired?'native_station_address_and_parent':additional?(alias?'native_fdid_and_confirmed_alias':'native_fdid_and_station_name_address'):retiredSite?'native_station_name_address_parent_retired_key':sharedRecovery?'native_shared_address_unique_station_name':stationLabelRecovery?'native_station_label_address_parent_unresolved_fdid':operatorFormRecovery?'native_station_operator_form_ordinal_address':hqRecovery?'native_fdid_name_verified_usfa_hq_address':siteBasis??phoneBasis;
    if (!basis || ((exact||additional||hqRecovery) && site && site.key !== claimed)) {
      dispositions?.push({...sourceContext,...(stationReviewGap?{stationReviewGap}:{}),status:(own||site||matched?.length)?'identity_conflict':'unmatched'});
      continue;
    }
    const key = exact||additional||hqRecovery ? claimed! : basis===siteBasis||basis===phoneBasis?sole!:(site??sharedNamedSite)!.key;
    if (!agencyNames.has(key)) {dispositions?.push({...sourceContext,status:'unmatched'});continue;}
    const stationId=(paired||stationCorroborated||retiredSite||stationLabelRecovery||operatorFormRecovery||additional&&site?.key===key)?site?.id:sharedRecovery&&sharedNamedSite?.key===key?sharedNamedSite.id:undefined;
    const digits = r.TELEPHONE.replace(/\D/g, '');
    const phone =
      r.PHONELOC === 'YES' && /^(?:1)?[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? r.TELEPHONE : undefined;
    const figures: Record<string, number> = {};
    for (const [label, value] of Object.entries({
      Trucks: r.NUMTRKS,
      Ambulances: r.NUMABUL,
      'Total vehicles': r.TOTAL_VEHI,
      'Fire personnel': r.FRST_MBRS,
      'EMS personnel': r.EMS_MBRS,
      'Total personnel': r.TOTALPERS,
    })) {
      if (Number.isSafeInteger(value) && value > 0) figures[label] = value;
    }
    if (!phone && !Object.keys(figures).length) {dispositions?.push({...sourceContext,status:'no_historical_measure',providerKey:key,stationId,basis});continue;}
    const date =
      r.CONTDATE && Number.isFinite(new Date(r.CONTDATE).getTime())
        ? new Date(r.CONTDATE).toISOString().slice(0, 10)
        : undefined;
    dispositions?.push({...sourceContext,status:'linked',providerKey:key,stationId,basis});
    (results[key] ??= []).push({
      sourceId: r.OBJECTID,
      name: r.NAME,
      address: [r.ADDRESS, r.CITY, r.STATE, r.ZIP]
        .map((v) => v.trim())
        .filter(Boolean)
        .join(', '),
      phone,
      date,
      figures,
      stationId,
      identityBasis:basis,
    });
  }
  return results;
}

export function historicStationObservation(row:HistoricStationSite):StationSourceObservation{
 return {name:row.NAME,street:row.ADDRESS,city:row.CITY,state:row.STATE,zip:row.ZIP,reportedFdid:row.FDID,
  contactDateAsReported:row.CONTDATE??null,
  ...(row.EMS?.trim()?{emsFlag:row.EMS}:{}),
  ...(row.LEVEL_?.trim()?{serviceLevel:row.LEVEL_}:{}),
  ...(row.EMSLICENSE?.trim()?{emsLicense:row.EMSLICENSE}:{}),
  ...(row.SPECIALTY?.trim()?{specialty:row.SPECIALTY}:{}),
  measurements:{NUMTRKS:row.NUMTRKS??null,NUMABUL:row.NUMABUL??null,TOTAL_VEHI:row.TOTAL_VEHI??null,FRST_MBRS:row.FRST_MBRS??null,EMS_MBRS:row.EMS_MBRS??null,TOTALPERS:row.TOTALPERS??null},
  sourceUrl:stationHistorySource+'/'+row.OBJECTID,archiveCollectionDate:'2026-11-26'};
}

// Reuse the matcher's comparisons in the offline, review-only station audit.
export {words,siteKey,exactHeadquartersOperator,historicOperator,distinctiveFireOperator,fireFamily,firePlace};
