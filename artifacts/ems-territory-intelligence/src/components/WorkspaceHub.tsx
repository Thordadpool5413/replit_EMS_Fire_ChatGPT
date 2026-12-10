import { PublicProviderEvidenceCoverage } from './PublicProviderEvidenceCoverage';
import {LegacyProviderArchive} from './LegacyProviderArchive';
import {TerritoryAlerts} from './TerritoryAlerts';
import type {TerritoryAlertState} from '../hooks/useTerritoryAlerts';
import {NationalCompetitiveResearch} from './NationalCompetitiveResearch';
import {RecurringDiscoveryInbox} from './RecurringDiscoveryInbox';
import {SamSolicitationDiscovery} from './SamSolicitationDiscovery';
import {ChicagoContractDiscovery} from './ChicagoContractDiscovery';
import {MunicipalSpendingDiscovery} from './MunicipalSpendingDiscovery';
import {FederalSpendingDiscovery} from './FederalSpendingDiscovery';
import {PublicIntelligenceDiscovery} from './PublicIntelligenceDiscovery';
import {SharedEvidenceWorkspace} from './SharedEvidenceWorkspace';
import {OpportunityRadar} from './OpportunityRadar';
import {IntelligenceResearchQueue} from './IntelligenceResearchQueue';
import {PublicEquipmentEvidencePriority} from './PublicEquipmentEvidencePriority';
import {NationalSourceDirectory} from './NationalSourceDirectory';
import { NationalAgencyImportPanel } from './NationalAgencyImportPanel';
import {WorkspaceIcon,WorkspaceHeading} from './design/WorkspaceIcon';
import { BulkRegistryDirectory } from './BulkRegistryDirectory';
import { ImportRunHistory } from './ImportRunHistory';
import { DataCoverageSummary } from './DataCoverageSummary';
import { SourceRevision } from './SourceRevision';
import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Download, MapPin } from 'lucide-react';
import type { Agency,AgencySourceRecordAssociation } from '../types';
import type { SavedRegistryIdentityClaim } from '../services/registryAccountLink';
import type { RegistryImportResult, RegistryImportWriteProgress } from '../services/nationalRegistryImport';
import { buildWorkspaceCsv } from '../utils/workspacePresentation';
const reports = [
  ['contracts','Purchasing timeline','Review recorded contracts and upcoming renewal dates.'],
  ['grants','Fire grants','Explore recorded funding opportunities and supporting sources.'],
  ['pulseiq','Territory priorities','Compare modeled opportunity signals across your territory.'],
  ['knowledge','Clinical & competitive reference','Prepare for equipment and clinical conversations.'],
  ['3d_studio','Equipment viewer','Explore product reference models and demonstrations.'],
];
const settings = [
  ['data_health','Data status & sync','Inspect source coverage, queued changes, and cloud availability.'],
  ['resilience','Backup & restore','Export your complete workspace or recover saved work.'],
  ['gateway','Source directory','Find federal and state sources for your research.'],
  ['claims','Public data & imports','Review Medicare and public-health reference data.'],
];
export const WorkspaceHub: React.FC<{kind:'reports'|'settings';quarantinedProviders?:Agency[];territoryAlerts?:TerritoryAlertState;agencies:Agency[];identityClaims:SavedRegistryIdentityClaim[];directoryIdentityClaimCount:number;directoryIdentityClaimsComplete:boolean;directoryStatus?:{status:'loading'|'ready'|'unavailable';loaded:number};navigate:(id:string)=>void;pending:number;online:boolean;onOpenAgency?:(a:Agency)=>void;onCreateAgency?:(a:Agency)=>Promise<void>;onDecideSourceRecord?:(id:string,a:AgencySourceRecordAssociation)=>void;onImportAgencyProfiles?:(profiles:Agency[],onProgress?:(progress:RegistryImportWriteProgress)=>void)=>Promise<RegistryImportResult>}> = ({kind,quarantinedProviders,territoryAlerts,agencies,identityClaims,directoryIdentityClaimCount,directoryIdentityClaimsComplete,directoryStatus,navigate,pending,online,onOpenAgency,onCreateAgency,onDecideSourceRecord,onImportAgencyProfiles}) => {
  const [includeEstimates,setIncludeEstimates]=useState(false);
  const work = useMemo(()=>agencies.filter(a=>a.isBookmarked||a.inDayRoute||(a.fieldNotes?.length || a.followUpTasks?.length)||Object.keys(a._reviewOriginalValues??{}).length),[agencies]);
  const exportWork=()=>{
    const url=URL.createObjectURL(new Blob(['\uFEFF',buildWorkspaceCsv(work,undefined,includeEstimates)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`agency-work-${new Date().toISOString().slice(0,10)}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return <section className="workspace-hub" aria-labelledby="workspace-hub-title">
    <WorkspaceHeading name={kind} title={kind==='reports'?'Reports & intelligence':'Your workspace'} description={kind==='reports'?'Turn account research into a clear view of your territory.':'Manage sources, protect your work, and make this workspace yours.'}/>

    <div className="workspace-hub-summary" role="status"><span>{online?'Online':'Offline · saved work stays on this device'}</span><span>{pending?`${pending} changes waiting for cloud acknowledgment`:'No queued changes'}</span><span>{work.length.toLocaleString()} accounts with saved work</span></div>
    {kind==='settings'&&<SourceRevision/>}
    {kind==='reports'&&territoryAlerts&&<TerritoryAlerts data={territoryAlerts} onOpen={onOpenAgency} onFollowUps={()=>navigate('field')}/>}
    {kind==='reports'&&<section className="workspace-export-panel" aria-labelledby="export-work-title"><div><h2 id="export-work-title">Your account activity</h2><p>{work.length?'Export saved accounts, route stops, and accounts with notes or corrections.':'Save an agency or log your first visit to create an account activity report.'}</p><small>Includes record origin, user-corrected values, latest interaction, and next action. All agency information requires user validation. Generated equipment values are excluded from reported equipment columns.</small><label className="text-sm block mt-2"><input type="checkbox" checked={includeEstimates} onChange={e=>setIncludeEstimates(e.target.checked)}/> Include a separate planning-estimates column</label></div><button className="workspace-button" disabled={!work.length} onClick={exportWork}><Download size={16} aria-hidden="true"/>Export CSV</button></section>}
    {kind==='reports'&&<PublicProviderEvidenceCoverage/>}
    {kind==='reports'&&<SharedEvidenceWorkspace agencies={agencies}/>}
    {kind==='reports'&&<OpportunityRadar agencies={agencies} onOpen={onOpenAgency}/>}
    {kind==='reports'&&<NationalCompetitiveResearch agencies={agencies} onOpen={onOpenAgency}/>}
    {kind==='reports'&&<PublicEquipmentEvidencePriority/>}
    {kind==='reports'&&<RecurringDiscoveryInbox/>}
    {kind==='reports'&&<PublicIntelligenceDiscovery agencies={agencies} onOpen={onOpenAgency}/>}
    {kind==='reports'&&<FederalSpendingDiscovery agencies={agencies} onOpen={onOpenAgency}/>}
    {kind==='reports'&&<MunicipalSpendingDiscovery/>}
    {kind==='reports'&&<ChicagoContractDiscovery/>}
    {kind==='reports'&&<SamSolicitationDiscovery/>}
    {kind==='reports'&&<IntelligenceResearchQueue agencies={agencies} onOpen={onOpenAgency}/>}
    <div className="workspace-hub-grid">{(kind==='reports'?reports:settings).map(([id,title,description])=><button key={id} type="button" className="workspace-destination" onClick={()=>navigate(id)}><WorkspaceIcon name={id} badge/><span><strong>{title}</strong><span>{description}</span></span><ArrowUpRight size={18} aria-hidden="true"/></button>)}</div>
     {kind==='settings'&&<div className="workspace-data-tools"><DataCoverageSummary agencies={agencies}/><LegacyProviderArchive records={quarantinedProviders}/><ImportRunHistory/><NationalAgencyImportPanel agencies={agencies} identityClaims={identityClaims} directoryIdentityClaimCount={directoryIdentityClaimCount} directoryIdentityClaimsComplete={directoryIdentityClaimsComplete} directoryStatus={directoryStatus} online={online} onImportProfiles={onImportAgencyProfiles}/><NationalSourceDirectory savedAgencies={agencies} onOpenSavedAgency={onOpenAgency} onCreateAgency={onCreateAgency} onDecideSourceRecord={onDecideSourceRecord}/><BulkRegistryDirectory/></div>}
    <footer className="workspace-hub-footer"><MapPin size={16} aria-hidden="true"/><span>Need an account? Start with the map or agency directory.</span><button className="workspace-text-button" onClick={()=>navigate('states_directory')}>Open directory</button></footer>
  </section>;
};
