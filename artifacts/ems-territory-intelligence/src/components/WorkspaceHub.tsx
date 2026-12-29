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
import { AgencyWorkspaceAccess } from './AgencyWorkspaceAccess';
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
export const WorkspaceHub: React.FC<{kind:'reports'|'settings';workspaceRole?:'viewer'|'editor';quarantinedProviders?:Agency[];territoryAlerts?:TerritoryAlertState;agencies:Agency[];identityClaims:SavedRegistryIdentityClaim[];directoryIdentityClaimCount:number;directoryIdentityClaimsComplete:boolean;directoryStatus?:{status:'loading'|'ready'|'unavailable';loaded:number};deviceWorkCount?:number;deviceWorkStatus?:'ready'|'unavailable'|'invalid'|'disabled';deviceWorkError?:string;navigate:(id:string)=>void;pending:number;online:boolean;onOpenAgency?:(a:Agency)=>void;onCreateAgency?:(a:Agency)=>Promise<void>;onDecideSourceRecord?:(id:string,a:AgencySourceRecordAssociation)=>void;onImportAgencyProfiles?:(profiles:Agency[],onProgress?:(progress:RegistryImportWriteProgress)=>void)=>Promise<RegistryImportResult>}> = ({kind,workspaceRole,quarantinedProviders,territoryAlerts,agencies,identityClaims,directoryIdentityClaimCount,directoryIdentityClaimsComplete,directoryStatus,deviceWorkCount=0,deviceWorkStatus='disabled',deviceWorkError,navigate,pending,online,onOpenAgency,onCreateAgency,onDecideSourceRecord,onImportAgencyProfiles}) => {
  const [includeEstimates,setIncludeEstimates]=useState(false);
  const work = useMemo(()=>workspaceRole?agencies.filter(a=>a.isBookmarked||a.inDayRoute||(a.fieldNotes?.length || a.followUpTasks?.length)||Object.keys(a._reviewOriginalValues??{}).length):[],[agencies,workspaceRole]);
  const exportWork=()=>{
    const url=URL.createObjectURL(new Blob(['\uFEFF',buildWorkspaceCsv(work,undefined,includeEstimates)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`agency-work-${new Date().toISOString().slice(0,10)}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const visibleDestinations = kind==='reports'
    ? reports
    : workspaceRole
      ? settings
      : settings.map(([id,title,description])=>id==='data_health'?[id,'Data health & sync','Check provider numbers and device storage.'] as const:
        id==='resilience'?[id,'Device fieldwork backup','Download local fieldwork or restore missing providers.'] as const:[id,title,description] as const);
  return <section className="workspace-hub" aria-labelledby="workspace-hub-title">
    <WorkspaceHeading name={kind} title={kind==='reports'?'Reports & intelligence':'Your workspace'} description={kind==='reports'?'Turn account research into a clear view of your territory.':workspaceRole?'Manage sources, protect your work, and make this workspace yours.':'Browse public sources and manage fieldwork saved only on this device.'}/>

    <div className="workspace-hub-summary" role="status"><span>{online?'Online':workspaceRole?'Offline · saved work stays on this device':'Offline'}</span>{workspaceRole&&<><span>{pending?`${pending} changes waiting for cloud acknowledgment`:'No queued changes'}</span><span>{work.length.toLocaleString()} accounts with saved work</span></>}</div>
    {kind==='settings'&&workspaceRole&&<AgencyWorkspaceAccess/>}
    {kind==='settings'&&<SourceRevision/>}
    {kind==='settings'&&!workspaceRole&&<section className="workspace-device-fieldwork pi-surface p-4" aria-labelledby="device-fieldwork-settings-title" data-testid="settings-device-fieldwork">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="device-fieldwork-settings-title" className="text-base font-semibold">Fieldwork on this device</h2>
          <p className="mt-1 max-w-2xl text-sm">Your provider list, notes, next actions, and follow-ups stay in this browser. They do not sync to the staff workspace or cloud. Do not enter patient information.</p>
          {deviceWorkError&&<p className="mt-2 text-sm text-amber-800" role="status" data-testid="status-device-fieldwork-settings-error">{deviceWorkError}</p>}
          {deviceWorkStatus==='unavailable'&&<p className="mt-2 text-sm text-amber-800" role="status">This browser could not open local fieldwork storage.</p>}
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2">
          <span className="text-sm font-medium" data-testid="text-device-fieldwork-settings-count">{deviceWorkStatus==='ready'?`${deviceWorkCount.toLocaleString()} providers saved here`:'Saved count unavailable'}</span>
          <button type="button" className="workspace-button min-h-11" onClick={()=>navigate('tm_dashboard')} data-testid="button-open-device-fieldwork">Open field dashboard</button>
        </div>
      </div>
    </section>}
    {kind==='reports'&&territoryAlerts&&<TerritoryAlerts data={territoryAlerts} onOpen={onOpenAgency} onFollowUps={()=>navigate('field')}/>}
    {kind==='reports'&&workspaceRole&&<section className="workspace-export-panel" aria-labelledby="export-work-title"><div><h2 id="export-work-title">Your account activity</h2><p>{work.length?'Export saved accounts, route stops, and accounts with notes or corrections.':'Save an agency or log your first visit to create an account activity report.'}</p><small>Includes record origin, user-corrected values, latest interaction, and next action. All agency information requires user validation. Generated equipment values are excluded from reported equipment columns.</small><label className="text-sm block mt-2"><input type="checkbox" checked={includeEstimates} onChange={e=>setIncludeEstimates(e.target.checked)}/> Include a separate planning-estimates column</label></div><button className="workspace-button" disabled={!work.length} onClick={exportWork}><Download size={16} aria-hidden="true"/>Export CSV</button></section>}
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
    <div className="workspace-hub-grid">{visibleDestinations.map(([id,title,description])=><button key={id} type="button" className="workspace-destination" onClick={()=>navigate(id)}><WorkspaceIcon name={id} badge/><span><strong>{title}</strong><span>{description}</span></span><ArrowUpRight size={18} aria-hidden="true"/></button>)}</div>
     {kind==='settings'&&<div className="workspace-data-tools">{workspaceRole ? <>
       <DataCoverageSummary agencies={agencies}/>
       <LegacyProviderArchive records={quarantinedProviders}/>
       <ImportRunHistory/>
       {workspaceRole==='editor'&&<NationalAgencyImportPanel agencies={agencies} identityClaims={identityClaims} directoryIdentityClaimCount={directoryIdentityClaimCount} directoryIdentityClaimsComplete={directoryIdentityClaimsComplete} directoryStatus={directoryStatus} online={online} onImportProfiles={onImportAgencyProfiles}/>}
       <NationalSourceDirectory savedAgencies={agencies} onOpenSavedAgency={onOpenAgency} onCreateAgency={workspaceRole==='editor'?onCreateAgency:undefined} onDecideSourceRecord={workspaceRole==='editor'?onDecideSourceRecord:undefined}/>
       <BulkRegistryDirectory/>
     </> : <p className="pi-surface p-4 text-sm">Public directories, maps, reports, source records, and device-only fieldwork are available from the usual workspaces.</p>}</div>}
     <footer className="workspace-hub-footer"><MapPin size={16} aria-hidden="true"/><span>Public provider information is available from the Map and Agencies workspaces.</span><button className="workspace-text-button" onClick={()=>navigate('states_directory')}>Open directory</button></footer>
  </section>;
};
