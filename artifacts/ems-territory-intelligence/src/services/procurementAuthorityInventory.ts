import portals from '../../public/data/state-procurement-portals.json';
import {FEDERAL_STATES} from './federalDiscoveryContract';
import {localWatches} from './localProcurementContract';
import {departmentKey} from './departmentIdentity';
import type {ProviderEvidence,ProviderEvidenceSource} from '../data/providerProfileEvidence';
export type AuthorityRole='approving-body'|'proposed-approving-body'|'requesting-department'|'contracting-office'|'proposed-ordering-office'|'cooperative-vehicle'|'project-contact'|'program-sponsor'|'authorized-executing-role';
type Binding={state:string;providerKey:string;projectId:string;recordId:string;authorityId:string;name:string;role:AuthorityRole;categories:readonly string[];basis:string;vehicle?:string};
const b=(state:string,providerKey:string,projectId:string,recordId:string,authorityId:string,name:string,role:AuthorityRole,categories:readonly string[],basis:string,vehicle?:string):Binding=>({state,providerKey,projectId,recordId,authorityId,name,role,categories,basis,vehicle});
/** Reviewed historical project claims, not current delegation or standing eligibility. */
export const reviewedAuthorityBindings:readonly Binding[]=[
 b('FL','FDID:FL:19182','brevard-legistar-7981','brevard-legistar-7981-approval','brevard-bocc','Brevard County Board of County Commissioners','approving-body',['transport equipment'],'Adopted purchase authorization; not an issued order.'),
 b('FL','FDID:FL:10062','lauderhill-24r-12-298','24R-12-298','lauderhill-commission','Lauderhill City Commission','approving-body',['monitor'],'Recorded commission authorization.'),
 b('FL','FDID:FL:10082','pembroke-26-2757','26-2757','pembroke-commission','Pembroke Pines City Commission','approving-body',['monitor'],'Recorded sole-source authorization.'),
 b('FL','FDID:FL:10082','pembroke-26-2757','26-2757','pembroke-fire-rescue','Pembroke Pines Fire Rescue','requesting-department',['monitor'],'Requesting department; no delegated purchase authority inferred.'),
 b('FL','FDID:FL:61091','flagler-2026-public-aed-program','flagler-2026-06-15-item-7e','flagler-bocc','Flagler County Board of County Commissioners','proposed-approving-body',['aed'],'Reserve transfer request; approval not established.'),
 b('FL','STATE-EMS:FL:license:5003','boca-cip-1250322','FY2027-P01-1250322','boca-cip-contact','Assistant Chief Robert Parks','project-contact',['monitor'],'Named in proposed CIP; current position and delegation unverified.'),
 b('CA','FDID:CA:24030','merced-council-26-798','merced-council-26-798-approval','merced-council','Merced City Council','approving-body',['monitor'],'Passed authorization using cited cooperative vehicle.','041823-STY'),
 b('CA','FDID:CA:24030','merced-council-26-798','merced-council-26-798-approval','sourcewell','Sourcewell','cooperative-vehicle',['monitor'],'Cited vehicle only, not standing membership or delegated buyer.','041823-STY'),
 b('CA','FDID:CA:07090','contra-costa-board-25-683','contra-costa-board-25-683-approval','contra-costa-board','Contra Costa County Board of Supervisors','approving-body',['monitor service'],'Authorized agreement execution; no executed agreement established.'),
 b('CA','FDID:CA:07090','contra-costa-board-25-683','contra-costa-board-25-683-approval','contra-costa-fire-chief','Contra Costa County Fire Protection District Fire Chief','authorized-executing-role',['monitor service'],'Board authorized this role to execute the maintenance agreement. Named incumbent, execution and current standing delegation not established.'),
 b('CA','FDID:CA:30060','orange-council-25-0359','orange-council-25-0359-approval','orange-council','Orange City Council','approving-body',['supplies','equipment service'],'Blanket order authorization only.'),
 b('CA','FDID:CA:30055','newport-26-1985','26-1985','newport-council','Newport Beach City Council','proposed-approving-body',['monitor','cpr'],'Staff recommendation, not adopted action.','PS 25850'),
 b('CA','FDID:CA:30055','newport-26-1985','26-1985','newport-administrative-services','Newport Beach Administrative Services','proposed-ordering-office',['monitor','cpr'],'Proposed order authority; delegation unverified.','PS 25850'),
 b('CA','FDID:CA:30055','newport-26-1985','26-1985','nppgov','NPPGov','cooperative-vehicle',['monitor','cpr'],'Cited proposed vehicle, not an executed contract.','PS 25850'),
 b('MI','FDID:MI:08108','pittsfield-board-2026-10-28-9-7','pittsfield-board-2026-10-28-9-7-approval','pittsfield-board','Pittsfield Township Board','approving-body',['monitor'],'Documented authorization.'),
 b('MI','FDID:MI:08108','pittsfield-board-2026-10-28-9-7','pittsfield-board-2026-10-28-9-7-approval','sourcewell','Sourcewell','cooperative-vehicle',['monitor'],'Sourcewell pricing cited; eligibility unverified.'),
 b('MI','FDID:MI:08101','ann-arbor-council-21-0125','ann-arbor-council-21-0125-approval','ann-arbor-council','Ann Arbor City Council','approving-body',['cpr'],'Adopted base authorization; contingency separate.'),
 b('TX','FDID:TX:KZ601','borger-council-2025-02-04-lifepak35','borger-council-2025-02-04-lifepak35-approval','borger-council','Borger City Council','approving-body',['monitor'],'Recorded carried motion.'),
 b('TX','FDID:TX:BV701','brownsville-commission-2026-12-01-lp35','city-announcement-3664','brownsville-commission','Brownsville City Commission','approving-body',['monitor'],'Subsequent city announcement confirms approval.'),
 b('TN','FDID:TN:71333','cookeville-council-2026-03-19-6d','cookeville-council-2026-03-19-6d-approval','cookeville-council','Cookeville City Council','approving-body',['monitor'],'Recorded sole-source approval.'),
 b('OK','FDID:OK:72002','broken-arrow-council-26-1516','broken-arrow-council-26-1516-approval','broken-arrow-council','Broken Arrow City Council','approving-body',['monitor'],'Carried consent motion.','041823-STY'),
 b('OK','FDID:OK:72002','broken-arrow-council-26-1516','broken-arrow-council-26-1516-approval','sourcewell','Sourcewell','cooperative-vehicle',['monitor'],'Cited vehicle only.','041823-STY'),
 b('OK','FDID:OK:72002','broken-arrow-council-26-1517','broken-arrow-council-26-1517-approval','broken-arrow-council','Broken Arrow City Council','approving-body',['cpr'],'Carried consent motion.'),
 b('NC','NPI:1437159613','durham-county-26-0145','durham-county-26-0145-approval','durham-bocc','Durham County Board of Commissioners','approving-body',['monitor','aed'],'One package for County EMS, not City of Durham Fire.'),
 b('NC','NPI:1437159613','durham-county-26-0160','durham-county-26-0160-approval','durham-bocc','Durham County Board of Commissioners','approving-body',['supplies'],'Additional supplies authorization only.'),
 b('ME','FDID:ME:C0260','westbrook-fy2025-monitor-replacement','westbrook-fy2025-first-reading','westbrook-council','Westbrook City Council','proposed-approving-body',['monitor'],'First-reading proposal only.'),
 b('NY','FDID:NY:31000','nyc-pin-05726W0030001','20251218027','fdny-ems-tech','FDNY EMS Technical Services','requesting-department',['aed'],'Ordering department identified; individual delegation unknown.'),
 b('NY','FDID:NY:31000','nyc-pin-05726S0005001','05726S0005001','fdny','Fire Department City of New York','contracting-office',['ventilator service'],'Published sole-source repairs award, not a replacement.'),
 b('NY','FDID:NY:31000','nyc-pin-85726B0014001','85726B0014001','nyc-dcas','NYC Department of Citywide Administrative Services','contracting-office',['equipment catalog'],'Requirements contract sponsored by FDNY; individual orders unknown.'),
 b('NY','FDID:NY:31000','nyc-pin-85726B0014001','85726B0014001','fdny','Fire Department City of New York','program-sponsor',['equipment catalog'],'Named sponsor, not the contracting office.'),
 b('NY','FDID:NY:31000','nyc-pin-05727Y0677','05727Y0677','fdny-fleet','FDNY Fleet Maintenance','requesting-department',['aed','supplies'],'Intent to negotiate, not an award or open competition.'),
 b('IL','FDID:IL:CS931','chicago-243444','chicago-243444-original-award','chicago-fire','Chicago Fire Department','requesting-department',['monitor','aed'],'Original department in contract register; individual authority not established.')
];
export type AuthorityLink=Binding&{procurementMethod?:string;source:ProviderEvidenceSource;scope:'historical-project';currentDelegationVerified:false};
function canonical(state:string,key:string){return departmentKey(state,key)??key;}
const extraSources:Record<string,string>={
 'pembroke-26-2757':'https://ppines.legistar.com/LegislationDetail.aspx?FullText=1&GUID=AA3CD82E-5581-4F49-97B0-DC4FBCE8389C&ID=8156411',
 'flagler-2026-public-aed-program':'https://www.flaglercounty.gov/files/assets/county/v/6/admin/documents/bocc-agenda-documents/2026-bocc-documents/updated-2026-06-15-bocc-regular-agenda-and-links.pdf',
 'newport-26-1985':'https://newportbeach.legistar.com/LegislationDetail.aspx?G=40777422-16DC-4CA0-B6D7-28AC6D96FE42&GUID=27FD4F66-67B1-4751-B0BD-C8239A618588&ID=7954308&Options=&Search=',
 'pittsfield-board-2026-10-28-9-7':'https://www.pittsfield-mi.gov/AgendaCenter/ViewFile/Agenda/_11182026-1032#page=7',
 'borger-council-2025-02-04-lifepak35':'https://www.borgertx.gov/AgendaCenter/ViewFile/Minutes/_02042025-481#page=7',
 'cookeville-council-2026-03-19-6d':'https://www.cookeville-tn.gov/AgendaCenter/ViewFile/Minutes/_03192026-783#page=2',
 'broken-arrow-council-26-1516':'https://brokenarrow.legistar.com/View.ashx?GUID=C27D136F-6DCB-45A9-BE60-5EB18E3B361D&ID=16107475&M=F#page=2',
 'broken-arrow-council-26-1517':'https://brokenarrow.legistar.com/View.ashx?GUID=C27D136F-6DCB-45A9-BE60-5EB18E3B361D&ID=16107475&M=F#page=2',
 'durham-county-26-0160':'https://dconc.gov/Board-of-Commissioners1/Agendas-and-Minutes/2026/4.13.2026-RS.pdf#page=34',
 'westbrook-fy2025-monitor-replacement':'https://www.westbrookmaine.gov/AgendaCenter/ViewFile/ArchivedAgenda/_01062025-828#page=8',
 'nyc-pin-05726W0030001':'https://a856-cityrecord.nyc.gov/RequestDetail/20251218027',
 'nyc-pin-05726S0005001':'https://a856-cityrecord.nyc.gov/RequestDetail/20260610056',
 'nyc-pin-85726B0014001':'https://a856-cityrecord.nyc.gov/RequestDetail/20261008007',
 'nyc-pin-05727Y0677':'https://a856-cityrecord.nyc.gov/RequestDetail/20261112022',
 'chicago-243444':'https://webapps1.chicago.gov/vcsearch/city/contracts/243444'
};
function sourceAllowed(b:Binding,s:ProviderEvidenceSource){return s.url===extraSources[b.projectId]||localWatches.some(w=>w.providerKey===b.providerKey&&w.projectId===b.projectId&&w.url===s.url);}
export function providerAuthorityLinks(e?:ProviderEvidence):AuthorityLink[]{
 if(!e)return [];
 return reviewedAuthorityBindings.flatMap(b=>{
  if(canonical(b.state,b.providerKey)!==canonical(b.state,e.registryKey))return [];
  const sources=[
   ...(e.equipment??[]).filter(x=>b.categories.includes(x.category)&&x.assetContext?.capitalProject?.projectId===b.projectId&&x.assetContext.capitalProject.sourceRecordId===b.recordId&&x.assetContext.capitalProject.relationship==='exact-project').map(x=>x.source),
   ...(e.procurement??[]).filter(x=>x.transactionId===b.projectId&&x.evidenceId===b.recordId).map(x=>x.source),
   ...(e.funding??[]).filter(x=>x.transactionId===b.projectId&&x.purchasingVehicle===b.recordId&&x.source.url.startsWith('https://a856-cityrecord.nyc.gov/RequestDetail/')).map(x=>x.source)
  ];
  const unique=[...new Map(sources.filter(x=>sourceAllowed(b,x)).map(x=>[x.url+'|'+x.date,x])).values()];
  const methods=[...new Set((e.equipment??[]).filter(x=>x.assetContext?.capitalProject?.projectId===b.projectId&&x.assetContext.capitalProject.relationship==='exact-project'&&b.categories.includes(x.category)&&sourceAllowed(b,x.source)).map(x=>x.assetContext?.capitalProject?.procurementMethod).filter(Boolean))];
  return unique.length===1?[{...b,procurementMethod:methods.length===1?methods[0]:undefined,source:unique[0],scope:'historical-project' as const,currentDelegationVerified:false as const}]:[];
 });
}
export function stateAuthorityInventory(state:string){
 if(!FEDERAL_STATES.includes(state))throw Error('Invalid authority jurisdiction');
 const entries=(portals.byState as Record<string,{name:string;url:string}[]>)[state]??[];
 return {state,portals:entries.map(e=>({...e,classification:'navigation-only' as const})),registeredBindings:reviewedAuthorityBindings.filter(b=>b.state===state)};
}
export function authorityCoverage(evidence:readonly ProviderEvidence[]){
 const links=[...new Map(evidence.flatMap(providerAuthorityLinks).map(l=>[[l.state,canonical(l.state,l.providerKey),l.projectId,l.authorityId,l.role,l.recordId].join('|'),l])).values()];
 return {states:FEDERAL_STATES.map(state=>{const inventory=stateAuthorityInventory(state),matched=links.filter(l=>l.state===state);return {state,portalEntries:inventory.portals.length,registeredRelationships:inventory.registeredBindings.length,matchedRelationships:matched.length,unmatchedRegisteredRelationships:inventory.registeredBindings.filter(b=>!matched.some(l=>l.providerKey===b.providerKey&&l.projectId===b.projectId&&l.authorityId===b.authorityId&&l.role===b.role&&l.recordId===b.recordId)).length,authorities:new Set(matched.map(l=>l.authorityId)).size};}),links};
}
export function authorityLinkText(l:AuthorityLink){return l.name+' · '+l.role+' · '+l.projectId+' · '+l.categories.join(', ')+(l.procurementMethod?' · process '+l.procurementMethod:'')+(l.vehicle?' · vehicle '+l.vehicle:'')+' · '+l.basis+' Historical project relationship; current delegation not verified.';}
