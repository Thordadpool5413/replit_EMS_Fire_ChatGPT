import React, { useEffect, useMemo, useState } from 'react';
import {measureCommercialCoverage} from '../services/commercialCoverage';
import {portfolioVendorPenetration} from '../services/portfolioVendorPenetration';
import {measureProviderSegmentation} from '../services/providerSegmentationCoverage';
import {authorityCoverage} from '../services/procurementAuthorityInventory';
import {providerProfileEvidence} from '../data/providerProfileEvidence';
import {commercialProviderPlan,compareCommercialActions,commercialBandLabels,commercialMotions,type CommercialMotion} from '../services/commercialTerritoryPlanning';
import {NationalProcurementResearch} from './NationalProcurementResearch';
import {RecoveredEquipmentReferences} from './RecoveredEquipmentReferences';
import {safeSourceUrl} from '../services/factReviewStore';
import {CommercialEquipmentGapQueue} from './NationalReconciliationPanel';
import {useOpportunityClock} from '../hooks/useOpportunityDay';
import {commercialLabels,type CommercialOutcome} from '../services/opportunityQualification';
import {buildCapitalProjects,capitalProjectLabels,type CapitalProjectState} from '../services/equipmentCapitalPlanning';
import {ProviderCapitalPlanning} from './profile/ProviderCapitalPlanning';
import {retainedMunicipalPurchasingSearchText} from '../services/retainedMunicipalPurchasing';
import {ProviderFundingEntry,ProviderProcurementEvidence} from './profile/ProviderEquipmentFunding';
import { replacementEvidence,manufacturerLifecycleContext,replacementEvidenceGaps } from '../services/equipmentAssetLifecycle';
import { ArrowUpRight, Search } from 'lucide-react';
import { CLINICAL_SERVICE_LEVELS, TRANSPORT_SERVICE_LEVELS, matchesProviderService } from '../services/providerServiceClassification';
import { providerProfileHref } from '../navigation/providerProfileUrl';
import {
  loadPortfolioEquipmentPriority,
  equipmentDirectoryCounties,
  portfolioEquipmentCoverage,
  portfolioProviderKey,
  documentaryResearchQueue,
  portfolioDocumentReferences,
  selectDocumentaryPurchasingRecords,
  documentaryPurchasingSearchText,
  type DocumentaryPurchasingRecord,
  portfolioPurchasingContext,
  equipmentDocumentSearchText,
  type PortfolioDirectoryProvider,
  PRIMARY_EQUIPMENT_CATEGORIES,
  PORTFOLIO_EQUIPMENT_PRIORITY,
  type PortfolioEquipmentPrioritySnapshot,
} from '../services/portfolioEquipmentPriority';

const categoryLabels = new Map(PORTFOLIO_EQUIPMENT_PRIORITY.map(item => [item.category, item.label]));
const evidencePath = (import.meta.env?.BASE_URL ?? '/') + 'data/providers/equipment-evidence-priority.json.gz';


export function PortfolioDocumentReferences({references}:{references:NonNullable<PortfolioDirectoryProvider['documentReferences']>}){
 if(!references.length)return null;
 return <details className="min-w-0 break-words" data-testid="portfolio-equipment-original-documents"><summary>Original equipment document mentions ({references.length})</summary>
  <p className="text-xs">Source-reported references and literal quantities, not verified inventory, device age, warranty or active purchase intent.</p>
  {references.map((r,i)=>{
   const url=safeSourceUrl(r.source.url);
   return <article key={i} className="border-t py-2" data-source-field={r.sourceField}>
    <strong>{r.title}</strong><p>{r.status} · {r.role} · {r.source.date}</p>
    {r.recordId&&<p>Source record: {r.recordId}</p>}
    <p>{r.originalText}</p>
    <RecoveredEquipmentReferences reference={{sourceField:r.sourceField,mentions:[r]}}/>
    {(r.contractStartsOn||r.contractEndsOn)&&<p>Reported contract period: {r.contractStartsOn??'Start not reported'} to {r.contractEndsOn??'End not reported'} (not a device warranty or acquisition date)</p>}
    {r.source.excerpt&&r.source.excerpt!==r.originalText&&<p>{r.source.excerpt}</p>}
    <p className="text-xs">{r.source.label}{url&&<> · <a href={url} target="_blank" rel="noreferrer">Original source</a></>}</p>
   </article>;
  })}
 </details>;
}

export function PortfolioDocumentaryPurchasingRecords({records}:{records:readonly DocumentaryPurchasingRecord[]}){
 if(!records.length)return null;
 const funding=records.flatMap(g=>g.kind==='funding'?[g]:[]);
 const procurement=records.flatMap(g=>g.kind==='procurement'?[g.record]:[]);
 return <details className="min-w-0 break-words" data-testid="portfolio-original-purchasing-records">
  <summary>Original referenced funding and procurement records ({records.length})</summary>
  <p className="text-xs">These records mention equipment in retained source documents. Amounts, grant recipients, suppliers and contract dates retain their original meanings; not installed inventory, equipment-specific spending, confirmed end users or a current opportunity. Do not total revisions or multiple mentions.</p>
  {funding.length>0&&<ol className="pr-timeline">{funding.map(g=><ProviderFundingEntry key={g.sourceIndex} entry={g.record} showFederalLookup={false}/>)}</ol>}
  {procurement.length>0&&<ProviderProcurementEvidence records={procurement}/>}
 </details>;
}

export function PublicEquipmentEvidencePriority({
  initialSnapshot,
}: {
  initialSnapshot?: PortfolioEquipmentPrioritySnapshot;
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const deadlines=useMemo(()=>snapshot?.providers.flatMap(row=>row.equipment.map(item=>item.assetContext?.capitalProject?.noticeDeadlineAt))??[],[snapshot]);
  const {day,now}=useOpportunityClock(deadlines);
  const [error, setError] = useState('');
  const [state, setState] = useState('all');
  const [county, setCounty] = useState('all');
  const [category, setCategory] = useState('all');
  const [clinical,setClinical]=useState('all');
  const [transport,setTransport]=useState('all');
  const [replacementOnly,setReplacementOnly]=useState(false);
  const [capitalState,setCapitalState]=useState<CapitalProjectState|'all'|'any'>('all');
  const [outcome,setOutcome]=useState<CommercialOutcome|'all'>('all');
  const [motion,setMotion]=useState<CommercialMotion|'all'>('all');
  const [sortByAction,setSortByAction]=useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [missingCategory,setMissingCategory]=useState<(typeof PRIMARY_EQUIPMENT_CATEGORIES)[number] | ''>('');
  const [missingPage,setMissingPage]=useState(1);
  const [researchPage,setResearchPage]=useState(1);

  useEffect(() => {
    if (initialSnapshot) return;
    const controller = new AbortController();
    loadPortfolioEquipmentPriority(evidencePath, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setSnapshot(result);
          setError('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('The current public equipment evidence index could not be loaded.');
      });
    return () => controller.abort();
  }, [initialSnapshot, retry]);

  const states = useMemo(
    () => [...new Set((snapshot?.population ?? snapshot?.providers ?? []).map(row => row.ref.state))].sort(),
    [snapshot],
  );
  const counties = useMemo(() => {
    const rows = (snapshot?.population ?? snapshot?.providers ?? []).filter(row => state === 'all' || row.ref.state === state);
    return [...new Map(rows.flatMap(row => equipmentDirectoryCounties({...row,equipment:[]}).map(place => [
      `${row.ref.state}/${place.fips}`,
      { key: `${row.ref.state}/${place.fips}`, label: `${place.name} · ${row.ref.state}` },
    ] as const))).values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [snapshot, state]);
  const filtered = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const plans=new Map((snapshot?.providers??[]).map(row=>[row.evidenceKey,commercialProviderPlan(row.equipment,day,category,now).filter(a=>(outcome==='all'||a.outcome===outcome)&&(motion==='all'||a.motion===motion))]));
    const result=(snapshot?.providers ?? []).filter(row => {
      if (state !== 'all' && row.ref.state !== state) return false;
      if (county !== 'all' && !equipmentDirectoryCounties(row).some(place=>`${row.ref.state}/${place.fips}`===county)) return false;
      if (!matchesProviderService(row.serviceClassification,clinical,transport)) return false;
      if (category !== 'all' && !row.equipment.some(item => item.category === category)) return false;
      if((outcome!=='all'||motion!=='all')&&!plans.get(row.evidenceKey)?.length)return false;
      const capital=buildCapitalProjects(row.equipment,day,now).filter(p=>category==='all'||p.scopes.some(s=>s.category===category));
      if(capitalState!=='all'&&!capital.some(p=>capitalState==='any'||p.state===capitalState))return false;
      if(replacementOnly&&!row.equipment.some(item=>(category==='all'||item.category===category)&&replacementEvidence(item).hasDocumentedPlan))return false;
      const searchable = [
        row.name, row.city, ...equipmentDirectoryCounties(row).map(place=>place.name), row.ref.state, row.equipment.map(item =>
          [item.manufacturer, item.brand, item.model, item.supplier, item.details, item.source.label].join(' '),
        ).join(' '),
        equipmentDocumentSearchText(portfolioDocumentReferences(row,category==='all'?PRIMARY_EQUIPMENT_CATEGORIES:[category])),
        documentaryPurchasingSearchText(selectDocumentaryPurchasingRecords(row,category==='all'?PRIMARY_EQUIPMENT_CATEGORIES:[category])),
        ...(category==='all'||category==='monitor'?[retainedMunicipalPurchasingSearchText(portfolioPurchasingContext(row,row.equipment))]:[]),
      ].join(' ').toLocaleLowerCase();
      const numericTokens=new Set(searchable.match(/\d+/g)??[]);
      return terms.every(term => /^\d+$/.test(term)?numericTokens.has(term):searchable.includes(term));
    });
    return sortByAction?result.sort((a,b)=>{const x=plans.get(a.evidenceKey)?.[0],y=plans.get(b.evidenceKey)?.[0];return x&&y?compareCommercialActions(x,y)||a.evidenceKey.localeCompare(b.evidenceKey):x?-1:y?1:a.evidenceKey.localeCompare(b.evidenceKey);}):result;
  }, [snapshot, state, county, category, query,clinical,transport,replacementOnly,capitalState,outcome,day,now,motion,sortByAction]);
  const authorityLinks=useMemo(()=>authorityCoverage(providerProfileEvidence).links,[]);
  const commercialCoverage=useMemo(()=>snapshot?measureCommercialCoverage(snapshot,day,now,authorityLinks,{state,county,clinical,transport,category}):undefined,[snapshot,day,now,authorityLinks,state,county,clinical,transport,category]);
  const coverage=useMemo(()=>snapshot?portfolioEquipmentCoverage(snapshot,state,county,clinical,transport):undefined,[snapshot,state,county,clinical,transport]);
  const segments=useMemo(()=>coverage?measureProviderSegmentation(coverage.providers):undefined,[coverage]);
  const vendorPenetration=useMemo(()=>snapshot&&coverage?portfolioVendorPenetration(snapshot,coverage.providers,day):undefined,[snapshot,coverage,day]);
  const documentResearch=useMemo(()=>snapshot&&coverage?documentaryResearchQueue(snapshot,coverage.providers,category,query):[],[snapshot,coverage,category,query]);
  const researchPages=Math.max(1,Math.ceil(documentResearch.length/8));
  const researchCurrentPage=Math.min(researchPage,researchPages);
  useEffect(()=>setResearchPage(1),[state,county,clinical,transport,category,query]);
  const missing=useMemo(()=>{
    if(!coverage||!snapshot||!missingCategory)return [];
    const known=new Set(snapshot.providers.filter(p=>p.equipment.some(r=>r.category===missingCategory)).map(p=>p.evidenceKey));
    return coverage.providers.filter(p=>!known.has(portfolioProviderKey(p.ref))).sort((a,b)=>a.name.localeCompare(b.name)||portfolioProviderKey(a.ref).localeCompare(portfolioProviderKey(b.ref)));
  },[coverage,snapshot,missingCategory]);
  const missingPages=Math.max(1,Math.ceil(missing.length/8));
  const missingCurrentPage=Math.min(missingPage,missingPages);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 8));
  const currentPage = Math.min(page, pageCount);

  return <section
    className="pi-surface p-4 min-w-0 space-y-3"
    aria-labelledby="public-equipment-evidence-title"
    data-testid="public-equipment-evidence-priority"
  >
    <header className="flex items-start gap-2">
      <Search size={20} aria-hidden="true" className="shrink-0" />
      <div className="min-w-0">
        <h2 id="public-equipment-evidence-title" className="font-semibold">Portfolio-relevant equipment evidence</h2>
        <p className="text-sm">
          Includes every manufacturer. AED evidence is listed first, followed by monitors/defibrillators,
          mechanical CPR, ventilators, and supplies. Priority is by product category, not by ZOLL adoption.
        </p>
      </div>
    </header>
    <p className="text-xs">
      These are source-backed public records already attached to provider profiles—not a complete inventory.
      A proposal, approval, historical purchase, or contract is not proof of current installed equipment.
    </p>

    {!snapshot && !error && <p role="status">Loading the public equipment evidence index…</p>}
    {error && <div role="alert" className="space-y-2">
      <p>{error}</p>
      <button type="button" className="workspace-button" data-testid="button-retry-equipment-evidence" onClick={() => setRetry(value => value + 1)}>
        Retry
      </button>
    </div>}

    {snapshot && <>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3" data-testid="equipment-evidence-counts">
        <div><dt>Profiles with equipment evidence</dt><dd className="text-xl font-semibold tabular-nums">{snapshot.providerCount.toLocaleString()}</dd></div>
        <div><dt>Equipment evidence records</dt><dd className="text-xl font-semibold tabular-nums">{snapshot.equipmentRecordCount.toLocaleString()}</dd></div>
        <div className="col-span-2 sm:col-span-1">
          <dt>Profiles by category</dt>
          <dd>{PORTFOLIO_EQUIPMENT_PRIORITY.map(item =>
            `${item.label}: ${snapshot.categoryProviderCounts[item.category]}`,
          ).join(' · ')}</dd>
        </div>
      </dl>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm">State
          <select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={state} onChange={event => { setState(event.target.value); setCounty('all'); setPage(1); setMissingPage(1); }} data-testid="select-equipment-evidence-state">
            <option value="all">All states</option>
            {states.map(code => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <label className="text-sm">Directory county
          <select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={county} onChange={event => { setCounty(event.target.value); setPage(1); setMissingPage(1); }} data-testid="select-equipment-evidence-county">
            <option value="all">All directory counties</option>
            {counties.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <span className="block text-xs">Directory placement, not a service-area claim.</span>
        </label>
        <label className="text-sm">Equipment category
          <select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={category} onChange={event => { setCategory(event.target.value); setPage(1); }} data-testid="select-equipment-evidence-category">
            <option value="all">All relevant categories</option>
            {PORTFOLIO_EQUIPMENT_PRIORITY.map(item => <option key={item.category} value={item.category}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-sm">Find provider or equipment
          <input className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Provider, city, model, or supplier" data-testid="input-equipment-evidence-search" />
        </label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Reported clinical service level<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" aria-label="Clinical service level" value={clinical} onChange={e=>{setClinical(e.target.value);setPage(1);setMissingPage(1);}}><option value="all">All levels</option><option value="unknown">Unknown</option>{CLINICAL_SERVICE_LEVELS.map(v=><option key={v}>{v}</option>)}</select></label><label className="text-sm">Reported transport capability<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" aria-label="Transport capability" value={transport} onChange={e=>{setTransport(e.target.value);setPage(1);setMissingPage(1);}}><option value="all">All transport statuses</option><option value="unknown">Unknown</option>{TRANSPORT_SERVICE_LEVELS.map(v=><option key={v}>{v}</option>)}</select></label></div>
      <label className="text-sm flex gap-2 items-center"><input type="checkbox" checked={replacementOnly} onChange={e=>{setReplacementOnly(e.target.checked);setPage(1);}}/> Documented replacement proposal or authorization (historical status; verify current opportunity)</label>
      <label className="text-sm">Reconciled project status<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={capitalState} onChange={e=>{setCapitalState(e.target.value as typeof capitalState);setPage(1);}} data-testid="capital-project-filter"><option value="all">All equipment records</option><option value="any">Any linked capital project</option>{Object.entries(capitalProjectLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label className="text-sm">Commercial opportunity classification<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={outcome} onChange={e=>{setOutcome(e.target.value as typeof outcome);setPage(1);}} data-testid="commercial-outcome-filter"><option value="all">All equipment records</option>{Object.entries(commercialLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label className="text-sm">Commercial research motion<select className="block w-full border rounded p-2 bg-transparent" value={motion} onChange={e=>{setMotion(e.target.value as typeof motion);setPage(1);}}><option value="all">All motions</option>{Object.entries(commercialMotions).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={sortByAction} onChange={e=>{setSortByAction(e.target.checked);setPage(1);}}/> Sort by commercial action priority</label>
      <details><summary>State procurement source monitoring</summary><NationalProcurementResearch key={state} state={state==='all'?undefined:state}/></details>
      <p className="text-xs">Combined clinical and transport selections require an original source observation supporting the pairing. Unknown does not mean absent. Classification does not establish equipment ownership.</p>
      {commercialCoverage?<section className="space-y-2" data-testid="commercial-opportunity-coverage" aria-label="Commercial opportunity coverage"><h3 className="font-semibold">Actionable commercial intelligence coverage</h3><p className="text-xs">{commercialCoverage.asOf} UTC · selected geography, service and product scope. Counts are unique directory profiles, not total opportunities or sales forecasts.</p><dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">{([['Directory profiles',commercialCoverage.total.providers],['Profiles with equipment document references',commercialCoverage.total.documentaryReferences],['Profiles with a reference-only product category',commercialCoverage.total.documentaryResearchGap],['Linked purchasing project',commercialCoverage.total.linkedProject],['Current verified active notice',commercialCoverage.total.activeCompetitive],['Response prerequisites verified',commercialCoverage.total.responseReady],['Response-ready with current funds and quantity',commercialCoverage.total.quantified],['Future capital',commercialCoverage.total.futureCapital],['Reported project contact',commercialCoverage.total.reportedProjectContact],['Historical authority link',commercialCoverage.total.historicalAuthorityLink],['Current delegation verified',commercialCoverage.total.currentDelegationVerified],['Current funds reported',commercialCoverage.total.currentFunding],['Current remaining quantity reported',commercialCoverage.total.currentRemainingQuantity],['No linked project',commercialCoverage.total.withoutLinkedProject],['No historical authority link',commercialCoverage.total.withoutHistoricalAuthority]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd className="font-semibold tabular-nums">{value.toLocaleString()} / {commercialCoverage.total.providers.toLocaleString()}</dd></div>)}</dl><p className="text-xs">{commercialCoverage.limitation}</p><details><summary>Coverage gaps and state breakdown</summary>{commercialCoverage.states.map(x=><p key={x.state}>{x.state}: {x.responseReady} response-ready, {x.activeCompetitive} active, {x.withoutHistoricalAuthority} missing reviewed authority / {x.providers} profiles</p>)}<p>First 20 unresolved provider profiles (not a complete research queue):</p>{commercialCoverage.gaps.slice(0,20).map(x=><p key={x.key}><a href={providerProfileHref(x.ref)}>{x.name} · {x.state}</a> · {x.missing.join('; ')}</p>)}</details></section>:<p className="text-xs">Commercial coverage denominator unavailable in this snapshot.</p>}
      {coverage ? <section className="space-y-2" data-testid="equipment-population-coverage" aria-label="Equipment evidence coverage">
        <h3 className="font-semibold">Equipment evidence coverage for selected geography</h3>
        <p className="text-sm">{coverage.providerCount.toLocaleString()} unique directory profiles · {coverage.evaluationCount.toLocaleString()} provider and primary equipment category combinations.</p>
        <p className="text-xs">Coverage measures retained public documentary evidence, not complete owned inventory or current operating eligibility. County associations may overlap; they do not locate devices. In-service observations are dated, not live confirmation.</p>
        {segments&&<details data-testid="reported-service-segmentation" className="rounded border p-2"><summary>Reported service segmentation</summary><p className="text-xs">Selected canonical profiles: {segments.providers.toLocaleString()}. Counts overlap. Each combined clinical and transport count requires a single source observation; reported classifications are not verification of current operating authority.</p><dl className="grid grid-cols-2 gap-2 text-sm">{([['ALS with transport',segments.pairs['ALS/Transport']],['ALS nontransport',segments.pairs['ALS/Nontransport']],['BLS with transport',segments.pairs['BLS/Transport']],['BLS nontransport',segments.pairs['BLS/Nontransport']],['Clinical level unreported',segments.clinicalUnreported],['Transport level unreported',segments.transportUnreported],['Explicit no-medical report',segments.noMedicalReported],['Conflicting medical scope',segments.conflictingMedicalScope],['Community paramedicine reported',segments.communityParamedicine],['No recognized source classification',segments.noSourceClassification]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd className="font-semibold">{value.toLocaleString()}</dd></div>)}</dl></details>}
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {PRIMARY_EQUIPMENT_CATEGORIES.map(key=>{const c=coverage.categories[key];return <div key={key} className="rounded border p-2 min-w-0" data-testid={'equipment-coverage-'+key}>
          <h4 className="font-semibold">{categoryLabels.get(key)}</h4>
          <dl className="text-sm"><dt>Structured equipment evidence</dt><dd>{c.withEvidence.toLocaleString()}</dd><dt>No structured equipment record</dt><dd>{c.withoutEvidence.toLocaleString()}</dd><dt>In-service status reported (all dates and asset scopes)</dt><dd>{c.inServiceReported.toLocaleString()}</dd><dt>In-service quantity reported</dt><dd>{c.inServiceQuantity.toLocaleString()}</dd><dt>Named manufacturer in service</dt><dd>{c.namedInServiceManufacturer.toLocaleString()}</dd><dt>Other lifecycle evidence only</dt><dd>{c.otherLifecycleOnly.toLocaleString()}</dd><dt>Document text references</dt><dd>{coverage.documentReferenceCoverage[key].withReferences.toLocaleString()}</dd><dt>Document references only (research)</dt><dd>{coverage.documentReferenceCoverage[key].referenceOnly.toLocaleString()}</dd><dt>Neither evidence type</dt><dd>{coverage.documentReferenceCoverage[key].withoutEither.toLocaleString()}</dd><dt>Response-fleet inventory evidence</dt><dd>{coverage.assetCoverage[key].responseFleetInventory.toLocaleString()}</dd><dt>Public-access inventory evidence</dt><dd>{coverage.assetCoverage[key].publicAccessInventory.toLocaleString()}</dd><dt>Mixed municipal inventory evidence</dt><dd>{coverage.assetCoverage[key].mixedMunicipalInventory.toLocaleString()}</dd><dt>Documented receipt</dt><dd>{coverage.assetCoverage[key].datedReceipt.toLocaleString()}</dd><dt>Named apparatus allocation</dt><dd>{coverage.assetCoverage[key].namedApparatus.toLocaleString()}</dd><dt>Named public-site allocation</dt><dd>{coverage.assetCoverage[key].namedPublicSite.toLocaleString()}</dd><dt>Manufacturer lifecycle reference</dt><dd>{coverage.assetCoverage[key].manufacturerLifecycleReference.toLocaleString()}</dd><dt>Acquisition or purchase date reported</dt><dd>{coverage.assetCoverage[key].datedAcquisition.toLocaleString()}</dd><dt>Warranty end reported</dt><dd>{coverage.assetCoverage[key].datedWarrantyEnd.toLocaleString()}</dd><dt>Service end reported</dt><dd>{coverage.assetCoverage[key].datedServiceEnd.toLocaleString()}</dd><dt>Replacement proposal documented</dt><dd>{coverage.assetCoverage[key].documentedReplacementProposal.toLocaleString()}</dd><dt>Replacement authorization documented</dt><dd>{coverage.assetCoverage[key].documentedReplacementAuthorization.toLocaleString()}</dd><dt>Historical replacement reported</dt><dd>{coverage.assetCoverage[key].historicalReplacement.toLocaleString()}</dd></dl>
          {vendorPenetration&&<details data-testid={'vendor-penetration-'+key}><summary>Recorded vendor penetration</summary><p className="text-xs">Dated in-service reports across all reported asset scopes. Two denominators are shown: all {vendorPenetration[key].denominator.toLocaleString()} selected directory profiles, and the {vendorPenetration[key].recognizedMakerProfiles.toLocaleString()} profiles with recognized maker evidence. Neither measures total market share or a live installed-base census. Vendor counts can overlap.</p><dl className="text-sm"><dt>Recognized maker reports</dt><dd>{vendorPenetration[key].recognizedMakerProfiles.toLocaleString()}</dd><dt>In service; maker not recognized</dt><dd>{vendorPenetration[key].unrecognizedMakerOnlyProfiles.toLocaleString()}</dd><dt>No dated in-service report</dt><dd>{vendorPenetration[key].withoutDatedInServiceProfiles.toLocaleString()}</dd><dt>Multiple recognized makers</dt><dd>{vendorPenetration[key].mixedMakerProfiles.toLocaleString()}</dd></dl>{vendorPenetration[key].vendors.length?<ul className="text-sm">{vendorPenetration[key].vendors.map(v=><li key={v.name}>{v.name}: {v.profiles.toLocaleString()} reported profiles · {v.percent.toFixed(2)}% of directory · {v.percentOfRecognizedMakerProfiles.toFixed(2)}% of recognized-maker profiles</li>)}</ul>:<p className="text-xs">No recognized maker in eligible in-service evidence. Actual vendor penetration is unknown.</p>}</details>}
          <button type="button" className="workspace-button" onClick={()=>{setMissingCategory(key);setMissingPage(1);}}>Inspect missing evidence</button>
        </div>})}
        </div>
        {missingCategory&&<div className="space-y-2" data-testid="equipment-missing-providers">
          <h4 className="font-semibold">{categoryLabels.get(missingCategory)}: {missing.length.toLocaleString()} providers without structured equipment evidence</h4>
          <p className="text-xs">Unknown inventory, not confirmed absence. Some providers have document references requiring inventory verification. Open the exact provider to investigate.</p>
          <ul>{missing.slice((missingCurrentPage-1)*8,missingCurrentPage*8).map(p=><li key={portfolioProviderKey(p.ref)}><a className="pr-source-link" href={providerProfileHref(p.ref)+'#equipment'}>{p.name} · {p.ref.state}{p.city?' · '+p.city:''}</a></li>)}</ul>
          <div className="flex flex-wrap gap-2 items-center"><button type="button" disabled={missingCurrentPage===1} onClick={()=>setMissingPage(missingCurrentPage-1)}>Previous</button><span>{missingCurrentPage} / {missingPages}</span><button type="button" disabled={missingCurrentPage>=missingPages} onClick={()=>setMissingPage(missingCurrentPage+1)}>Next</button><button type="button" onClick={()=>setMissingCategory('')}>Close</button></div>
        </div>}
      </section>:<p className="text-xs">Full directory denominator unavailable for this evidence-only snapshot.</p>}

      {coverage&&category!=='supplies'&&<CommercialEquipmentGapQueue key={'gap/'+state+'/'+county+'/'+category+'/'+query} state={county==='all'?state:county.split('/')[0]} county={county==='all'?undefined:county.split('/')[1]} category={category} search={query}/>}
      {coverage&&<section className="space-y-2 rounded border p-3 min-w-0" data-testid="documentary-equipment-research-queue" aria-label="Documentary equipment research queue">
        <h3 className="font-semibold">Equipment document research queue</h3>
        <p className="text-sm">{documentResearch.length.toLocaleString()} provider profiles · {documentResearch.reduce((n,row)=>n+row.families.length,0).toLocaleString()} reference-only product categories.</p>
        <p className="text-xs">Uses the selected state, county, clinical, transport, product and search filters. Project, opportunity, replacement and motion filters apply only to the separate structured evidence queue below. A retained document reference is a question to verify, not installed inventory, an incumbent, or a qualified opportunity. Open the original document mentions or the provider for full context; do not sum literal document quantities.</p>
        {!documentResearch.length?<p>No reference-only product categories in this selection. This does not establish equipment absence.</p>:<ul className="divide-y">{documentResearch.slice((researchCurrentPage-1)*8,researchCurrentPage*8).map(({provider,key,labels,references,purchasingRecords})=><li key={key} className="py-2 break-words min-w-0">
          <a className="pr-source-link font-semibold" href={providerProfileHref(provider.ref)+'#equipment'}>{provider.name} · {provider.ref.state}{provider.city?' · '+provider.city:''}</a>
          <p>{labels.join(' · ')} · Research only</p>
          <PortfolioDocumentReferences references={references}/>
          <PortfolioDocumentaryPurchasingRecords records={purchasingRecords}/>
          {!filtered.some(p=>p.evidenceKey===key)&&<ProviderCapitalPlanning evidence={portfolioPurchasingContext(provider,snapshot.providers.find(p=>p.evidenceKey===key)?.equipment??[])} rows={snapshot.providers.find(p=>p.evidenceKey===key)?.equipment??[]} category={category} showEmpty={false}/>}
          <p className="text-xs">Verify the recipient or end user, current owned inventory, purchase/delivery status and responsible purchasing role.</p>
        </li>)}</ul>}
        {researchPages>1&&<div className="flex flex-wrap gap-2 items-center"><button type="button" disabled={researchCurrentPage===1} onClick={()=>setResearchPage(researchCurrentPage-1)}>Previous research page</button><span>{researchCurrentPage} / {researchPages}</span><button type="button" disabled={researchCurrentPage>=researchPages} onClick={()=>setResearchPage(researchCurrentPage+1)}>Next research page</button></div>}
      </section>}
      <p role="status" className="text-sm" data-testid="text-equipment-evidence-result-count">
        {filtered.length.toLocaleString()} matching provider profiles · {filtered.reduce((count, row) =>
          count + row.equipment.filter(item => (category === 'all' || item.category === category)&&(!replacementOnly||replacementEvidence(item).hasDocumentedPlan)).length, 0,
        ).toLocaleString()} matching evidence records
      </p>
      {!filtered.length && <p>No matching profiles have equipment evidence in this selection. That does not establish that equipment is absent.</p>}
      <ul className="divide-y divide-slate-200 dark:divide-slate-700">
        {filtered.slice((currentPage - 1) * 8, currentPage * 8).map(row => {
          const plan=commercialProviderPlan(row.equipment,day,category,now).find(a=>(outcome==='all'||a.outcome===outcome)&&(motion==='all'||a.motion===motion));
          const evidence = row.equipment.filter(item => (category === 'all' || item.category === category)&&(!replacementOnly||replacementEvidence(item).hasDocumentedPlan));
          return <li key={row.evidenceKey} className="py-3 space-y-2 min-w-0" data-testid={`row-equipment-evidence-${row.ref.state}-${row.ref.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <strong>{row.name}</strong>
                <p className="text-sm">{[row.city, row.countyName ?? (row.countyFips ? `County FIPS ${row.countyFips}` : undefined), row.ref.state].filter(Boolean).join(' · ') || row.ref.state} · {row.kind === 'combined' ? 'EMS + fire' : row.kind === 'ems' ? 'EMS' : 'Fire'}</p>
                {row.serviceClassification&&<p className="text-sm">Clinical: {row.serviceClassification.clinical.join(' / ')||'Unknown'} · Transport: {row.serviceClassification.transport.join(' / ')||'Unknown'}{row.serviceClassification.conflictingMedicalScope?' · Conflicting medical scope':''}</p>}
                <p className="text-xs">Profile directory location; not a service-area claim.</p>
              </div>
              <a className="workspace-button inline-flex items-center gap-1" href={providerProfileHref(row.ref)} data-testid={`link-equipment-provider-${row.ref.state}-${row.ref.id}`}>
                Open provider profile <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
            {plan&&<p className="text-sm" data-testid="commercial-territory-action"><strong>{commercialBandLabels[plan.band]}</strong> · {plan.nextAction}</p>}
            <ProviderCapitalPlanning evidence={portfolioPurchasingContext(row,row.equipment)} rows={row.equipment} category={category} showEmpty={false}/>
            <PortfolioDocumentReferences references={portfolioDocumentReferences(row,category==='all'?PRIMARY_EQUIPMENT_CATEGORIES:[category])}/>
            <PortfolioDocumentaryPurchasingRecords records={selectDocumentaryPurchasingRecords(row,category==='all'?PRIMARY_EQUIPMENT_CATEGORIES:[category])}/>
            {evidence.map((item, index) => {
              const dates = [
                ['Approved', item.approvedOn],
                ['Last purchased', item.lastPurchasedOn],
                ['Paid', item.paidOn],
                ['Acquired', item.acquiredOn],
                ['Warranty ends', item.warrantyEnds],
                ['Service ends', item.serviceEnds],
                ['Pads expire', item.padsExpireOn],
                ['Batteries expire', item.batteriesExpireOn],
              ].filter((entry): entry is [string, string] => Boolean(entry[1]));
              return <article key={`${item.category}-${item.source.url}-${index}`} className="rounded-lg border p-3 min-w-0 space-y-1" data-testid={`card-equipment-source-${row.ref.state}-${row.ref.id}-${index}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong>{categoryLabels.get(item.category) ?? item.category}</strong>
                <span className="text-xs rounded-full border px-2 py-1">{item.status}</span>
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt>Manufacturer / model</dt><dd>{[item.manufacturer ?? item.brand, item.model].filter(Boolean).join(' ') || 'Not named in this source'}</dd></div>
                <div><dt>Reported quantity</dt><dd>{item.quantity === undefined ? 'Not stated in this source' : item.quantity.toLocaleString()}{item.quantity!==undefined&&<span> · {item.assetContext?.quantityBasis??'quantity basis unverified'}</span>}</dd></div><div><dt>Asset scope</dt><dd>{item.assetContext?.scope??'Unreported'}</dd></div>
                <div><dt>Supplier</dt><dd>{item.supplier ?? 'Not stated in this source'}</dd></div>
                <div><dt>Owner / maintainer</dt><dd>{[item.owner, item.maintainedBy].filter(Boolean).join(' / ') || 'Not stated in this source'}</dd></div>
                <div><dt>Deployment</dt><dd>{item.deployment ?? 'Not stated in this source'}</dd></div>
              </dl>
              {dates.length > 0 && <p className="text-sm"><strong>Reported dates:</strong> {dates.map(([label, date]) => `${label}: ${date}`).join(' · ')}</p>}
              {replacementEvidence(item).signals.map((signal,i)=><p key={i} className="text-sm"><strong>{signal.label}</strong> · {signal.date}. {signal.note}</p>)}
              {manufacturerLifecycleContext(item)&&<p className="text-xs">{manufacturerLifecycleContext(item)?.detail} {manufacturerLifecycleContext(item)?.limitation} <a className="underline" href={manufacturerLifecycleContext(item)?.sourceUrl} target="_blank" rel="noreferrer">Manufacturer notice</a></p>}
              {replacementEvidenceGaps(item).acquisitionYears!==undefined&&<p className="text-sm">Completed years since reported acquisition: {replacementEvidenceGaps(item).acquisitionYears} (not device age)</p>}
              <details className="text-xs"><summary>Evidence gaps to verify</summary><ul>{replacementEvidenceGaps(item).gaps.map(gap=><li key={gap}>{gap}</li>)}</ul></details>
              <p className="text-xs">Current replacement opportunity not verified.</p>
              <p className="text-sm">{item.details}</p>
              <a className="underline text-sm" href={item.source.url} target="_blank" rel="noreferrer">
                {item.source.label}{item.source.date ? ` · ${item.source.date}` : ''}
              </a>
              </article>;
            })}
          </li>;
        })}
      </ul>
      <div className="flex flex-wrap gap-2 items-center">
        <button type="button" className="workspace-button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} data-testid="button-equipment-evidence-previous">Previous</button>
        <span className="text-sm">Page {currentPage} of {pageCount}</span>
        <button type="button" className="workspace-button" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)} data-testid="button-equipment-evidence-next">Next</button>
      </div>
    </>}
  </section>;
}
