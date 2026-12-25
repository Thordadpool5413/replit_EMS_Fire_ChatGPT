import {measureGaps,deviceReview,payerPeriods} from '../../services/providerFollowUp';
import {stateGrantReview} from '../../services/stateGrantReview';
import {clinicalCounts} from '../../services/clinicalCounts';
import { equipmentTextMentions, providerEquipmentTextReferences } from '../../services/equipmentSourceRecovery';
import { safeSourceUrl } from '../../services/factReviewStore';
import React from 'react';
import { ArrowRight, HeartPulse, Baby, Receipt } from 'lucide-react';
import type { DepartmentMetric, ProviderEvidence } from '../../data/providerProfileEvidence';
import type { Agency } from '../../types';
import type { loadDepartmentBrief } from '../../services/departmentBrief';
import { buildProviderCardFacts, formatProviderMetric, providerCurrency } from '../../services/providerCardIntelligence';
import { billedTier, transportBillingRows, publishedCmsTransportUnits } from '../../services/cmsAmbulanceEvidence';
import { retainedPaymentSummary, retainedMedicaidRows } from '../../services/retainedOrganizationBilling';

type Loaded = Awaited<ReturnType<typeof loadDepartmentBrief>>;
type Brief = Pick<Loaded,'medicare'|'payments'|'unavailable'> & Partial<Pick<Loaded,'facts'|'billingContacts'>>;
type Topic = 'quality'|'claims';
type Props = {
  brief?: Brief;
  evidence?: ProviderEvidence;
  loading?: boolean;
  failed?: boolean;
  agency?: Agency;
  openSection?: (topic: Topic) => void;
};

// Only a provider-scoped observation with an explicit pediatric cohort may
// populate a pediatric result. Names, payer age bands and equipment are not cohorts.
export function qualityGroups(metrics: readonly DepartmentMetric[] = []) {
  const outcomes: DepartmentMetric[] = [], processes: DepartmentMetric[] = [], other: DepartmentMetric[] = [];
  const childOutcomes: DepartmentMetric[] = [], childProcesses: DepartmentMetric[] = [];
  for (const metric of metrics) {
    const obs = metric.clinicalObservation;
    if (!obs || obs.scope !== 'provider') { other.push(metric); continue; }
    const pediatric = /^(?:pa?ediatric|children|infants|neonates)\b/i.test(obs.cohort.trim()) &&
      !/\b(?:adults?|mixed|all ages)\b/i.test(obs.cohort);
    if (obs.kind === 'outcome') (pediatric ? childOutcomes : outcomes).push(metric);
    else if (obs.kind === 'process') (pediatric ? childProcesses : processes).push(metric);
    else other.push(metric);
  }
  return {outcomes, processes, other, childOutcomes, childProcesses};
}

function Result({metric}: {metric: DepartmentMetric}) {
  const gaps=measureGaps(metric);
  const url=safeSourceUrl(metric.source.url);
  return <p><strong>{formatProviderMetric(metric)}</strong> · {metric.label}
    <span className="block text-xs opacity-80">{metric.reportingPeriod ?? metric.source.date} · {metric.source.label}</span>
    {metric.clinicalObservation && <span className="block text-xs">
      Reported by {metric.clinicalObservation.reporter}
      {' · '+clinicalCounts(metric.clinicalObservation)}
    </span>}
    {!!gaps.length&&<span className="block text-xs font-medium">Ask for the {gaps.join(' and ')} before comparing {metric.clinicalObservation?.kind==='process'?'care processes':'outcomes'}.</span>}
    {metric.denialPayer&&<span className="block text-xs">Denial payer · {metric.denialPayer}</span>}
    {metric.clinicalObservation&&<span className="block text-xs">Measure · {metric.clinicalObservation.measureId}</span>}
    {url&&<a className="pr-source-link inline-flex items-center min-h-11 text-xs" href={url} rel="noreferrer" target="_blank">Open report · {metric.source.date}</a>}
    {metric.context && <span className="block text-xs opacity-80">{metric.context}</span>}
    {metric.clinicalObservation && <span className="block text-xs">{metric.clinicalObservation.kind === 'outcome' ? 'Patient outcome' : 'Care process'} · {metric.clinicalObservation.cohort}</span>}
  </p>;
}

const percentChange = new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
export function PayerSnapshot({brief,failed,loading}: Pick<Props,'brief'|'failed'|'loading'>) {
  const medicare = (brief?.medicare ?? []).flatMap(edition => {
    if (!edition?.rows.length) return [];
    const units = publishedCmsTransportUnits(edition.rows.filter(row=>!row.npi||row.npi===edition.npi));
    const lines=transportBillingRows(edition);
    const tiers=(['ALS','BLS'] as const).map(level=>({
      level,units:lines.filter(row=>billedTier(row.code)===level).reduce((sum,row)=>sum+row.units,0)
    })).filter(t=>t.units>0);
    const byCode=new Map<string,number>();
    for(const line of lines)byCode.set(line.code,(byCode.get(line.code)??0)+line.units);
    return [<p key={edition.npi+'/'+edition.reportingYear} className="break-words">
      <strong>Medicare {edition.reportingYear}</strong> · {units === undefined
        ? 'Service codes published, transport units unreported'
        : units.toLocaleString('en-US')+' transport service units'}
      <span className="block text-xs opacity-80">CMS Part B · NPI {edition.npi}</span>
      {tiers.map(({level,units})=><span className="block text-xs" key={level}>{level} billing · {units.toLocaleString('en-US')} service units</span>)}
      {[...byCode].map(([code,count])=><span key={code} className="block text-xs tabular-nums">HCPCS {code} · {count.toLocaleString('en-US')} billed service units</span>)}
      {!!tiers.length&&<span className="block text-xs">Who operated the billed units? Confirm current crews and transport roles separately.</span>}
    </p>];
  });
  const medicaid = (brief?.payments ?? []).flatMap(({npi,years}) => {
    const [latest,...older] = retainedMedicaidRows(years ?? {});
    if (!latest) return [<p key={npi} className="break-words text-xs">
      <strong>Linked NPI {npi}</strong> · {years ? 'No annual Medicaid figures retained' : 'Medicaid history unavailable'}
      <span className="block">Which organization billed for this department, and during which years?</span>
    </p>];
    const history=retainedPaymentSummary([latest,...older]);
    const perLine = (row: typeof latest) => row.claimLines > 0
      ? ' · '+providerCurrency.format(row.paidCents/(100*row.claimLines))+' per claim line' : '';
    return [<div key={npi} className="min-w-0 break-words">
      <strong>Medicaid &amp; CHIP {latest.year}</strong> · {latest.claimLines.toLocaleString('en-US')} claim lines · {providerCurrency.format(latest.paidCents/100)} paid{perLine(latest)}
      {latest.lineChange!==undefined&&<span className="block text-xs">Claim lines vs. {Number(latest.year)-1} · {percentChange.format(latest.lineChange)}</span>}
      {latest.paymentChange!==undefined&&<span className="block text-xs">Payments vs. {Number(latest.year)-1} · {percentChange.format(latest.paymentChange)}</span>}
      <span className="block text-xs opacity-80">HHS · NPI {npi}</span>
      {older.length>0 && <details className="mt-1 text-xs">
        <summary className="cursor-pointer py-2 font-medium">Earlier Medicaid &amp; CHIP years for NPI {npi}</summary>
        {history&&<p className="mb-2 font-medium">Across {older.length+1} reported years · {history.lines.toLocaleString('en-US')} lines · {providerCurrency.format(history.cents/100)} paid
          {history.perLine!==undefined?' · '+providerCurrency.format(history.perLine)+' weighted average per line':''}</p>}
        <ul className="divide-y divide-current/10">
          {older.map(row=><li key={row.year} className="py-2 tabular-nums">
            <strong>{row.year}</strong> · {row.claimLines.toLocaleString('en-US')} claim lines · {providerCurrency.format(row.paidCents/100)} paid{perLine(row)}
          </li>)}
        </ul>
      </details>}
    </div>];
  });
  const partial = failed || brief?.unavailable.some(s => ['NPPES identity links','Original Medicare billing','Medicaid payments'].includes(s));
  return <>
    {!partial&&!loading&&payerPeriods(brief?.medicare??[],brief?.payments??[]).map(period=>
      <details key={period.npi} className="min-w-0 break-words text-sm">
       <summary className="cursor-pointer py-3">Reporting years · NPI {period.npi}</summary>
       <p>Medicare · {period.medicare.join(', ')||'No linked year'}</p>
       <p>Medicaid &amp; CHIP · {period.medicaid.join(', ')||'No linked year'}</p>
       <p>Years in both reports · {period.overlap.join(', ')||'None identified'}</p>
       <p>Confirm who operated the units during these years. Each payer counts services differently.</p>
      </details>)}
    {medicare}{medicaid}
    {partial ? <p role="status">Some payer records could not be loaded.</p>
      : loading ? <p role="status">Checking payer records…</p>
      : !medicare.length && !medicaid.length && <p>No public payer figures in this brief.</p>}
    {(medicare.length>0 || medicaid.length>0) && <p className="text-xs opacity-80">Figures belong to the billing organization. Published billing records can omit small counts. Service units and claim lines do not count unique patients or trips.</p>}
  </>;
}

export function ProviderPerformance({brief,evidence,loading,failed,agency,openSection}:Props) {
  const {outcomes,processes,other,childProcesses,childOutcomes} = qualityGroups(evidence?.quality);
  const account = agency ? buildProviderCardFacts(undefined,agency) : undefined;
  const saved = account?.quality ?? [];
  const pediatric = saved.find(f => f.label === 'Pediatric respiratory support');
  const savedGeneral = saved.filter(f => f !== pediatric);
  const missing = failed ? 'Could not load the provider report.' : loading ? 'Checking provider reports…' : undefined;
  const jump = (topic: Topic, label: string) => {
    const content = <>{label}<ArrowRight size={15} aria-hidden="true"/></>;
    const style = 'pr-source-link inline-flex min-h-11 items-center gap-1 text-sm font-semibold';
    return openSection ? <button className={style} type="button" onClick={()=>openSection(topic)}>{content}</button>
      : <a className={style} href={'#'+topic}>{content}</a>;
  };
  const cell='min-w-0 break-words space-y-1 text-sm';
  const heading='flex items-center gap-2 font-semibold';
  const billingGroups = [
    ['Transport billing', evidence?.billing],
    ['Payer mix', evidence?.payerMix],
    ['Denials', evidence?.billingDenials],
  ] as const;
  const grantItems=stateGrantReview(evidence);
  const documents=providerEquipmentTextReferences(evidence);
  const groups = (['workflow','service','operations','equipment','funding','procurement','license','identity'] as const).map(kind=>{
    const rows = (brief?.facts??[]).filter(f=>f.kind===kind || (kind==='workflow'&&f.kind==='people') || (kind==='operations' && (f.kind==='staff'||f.kind==='stations')))
      .map(f=>({label:f.label,value:f.value,detail:f.note,source:f.source}));
    if(account && kind!=='service' && kind!=='procurement' && kind!=='license' && kind!=='identity') {
      for(const f of account[kind]) rows.push({label:f.label,value:f.value,detail:f.detail,source:['Saved account',f.source.label,f.source.date].filter(Boolean).join(' · ')});
    }
    return {kind,rows};
  }).filter(group=>group.rows.length);
  const titles={license:'Licenses & credentials',identity:'Registry identifiers',service:'Reported service',operations:'Operations & staffing',equipment:'Equipment & manufacturers',funding:'Funding & contracts',procurement:'Purchasing & replacement',workflow:'Contacts & systems'};
  return <section className="pr-panel grid min-w-0 gap-4 lg:grid-cols-3" data-testid="provider-performance" aria-label="Provider quality and billing summary">
    <div className={cell}>
      <h3 className={heading}><HeartPulse size={18} aria-hidden="true"/>Quality &amp; outcomes</h3>
      {[...outcomes, ...processes, ...other].map((metric,i) => <Result key={i} metric={metric}/>)}
      {savedGeneral.map((f,i)=><p key={i}><strong>{f.value}</strong> · {f.label}<span className="block text-xs">Saved account · {f.source.label} {f.source.date}</span></p>)}
      {!outcomes.length && !processes.length && !other.length && !savedGeneral.length && <p>{missing ?? 'No general quality measure in the linked reports.'}</p>}
      {jump('quality','Review measures')}
    </div>
    <div className={cell}>
      <h3 className={heading}><Baby size={18} aria-hidden="true"/>Pediatric care</h3>
      {childProcesses.length ? childProcesses.map((metric,i) => <Result key={i} metric={metric}/>) : !pediatric && <p>{missing ?? 'Care process · No pediatric measure reported.'}</p>}
      {pediatric && <p>Saved account · Respiratory support · {pediatric.value} · {pediatric.source.label} {pediatric.source.date}</p>}
      {childOutcomes.length ? childOutcomes.map((metric,i) => <Result key={i} metric={metric}/>) : !missing && <p>No pediatric outcome reported separately.</p>}
      {!missing&&!childOutcomes.length&&<p className="text-xs opacity-80">{childProcesses.length||pediatric
        ? 'A care process is reported. Ask for the pediatric outcome cohort and follow-up period.'
        : 'Does this team treat children? Ask which ages it covers and whether it reported any eligible cases.'}</p>}
      {jump('quality','Review pediatric data')}
    </div>
    <div className={cell}>
      <h3 className={heading}><Receipt size={18} aria-hidden="true"/>Billing &amp; payments</h3>
      <PayerSnapshot brief={brief} failed={failed} loading={loading}/>
      {billingGroups.map(([label, metrics]) => metrics?.length ? <div key={label} className="space-y-1">
        <h4 className="font-semibold">{label}</h4>
        {metrics.map((metric,i) => <Result key={i} metric={metric}/>)}
      </div> : null)}
      {!!brief?.billingContacts?.length&&<details className="border-t">
        <summary className="cursor-pointer min-h-11 py-2 font-semibold">Billing organization contacts ({brief.billingContacts.length})</summary>
        <p>These archived contacts identify the billing organization. Confirm who operates the units and approves purchases separately.</p>
        {brief.billingContacts.map(contact=><div key={contact.key} className="border-t py-2">
          <strong>{contact.agency}</strong> · {contact.key}
          {contact.phone&&<p>Office · {contact.phone}</p>}
          {contact.fax&&<p>Fax · {contact.fax}</p>}
          <p className="text-xs">{contact.label} · {contact.date}</p>
        </div>)}
      </details>}
      {jump('claims','Review billing')}
    </div>
    {!!evidence?.equipment?.length&&<details className="lg:col-span-3 min-w-0 break-words border-t text-sm">
      <summary className="cursor-pointer min-h-11 py-3 font-semibold">Device history and purchasing evidence ({evidence.equipment.length})</summary>
      {evidence.equipment.map((row,i)=>{
        const dates=[['Approved',row.approvedOn],['Purchased',row.lastPurchasedOn],['Acquired',row.acquiredOn],['Paid',row.paidOn],
          ['Warranty ends',row.warrantyEnds],['Service ends',row.serviceEnds],['Pads expire',row.padsExpireOn],['Batteries expire',row.batteriesExpireOn]];
        const review=deviceReview(row);
        const mentions=equipmentTextMentions(row.details);
        const project=row.assetContext?.capitalProject;
        const url=safeSourceUrl(row.source.url);
        return <article key={i} className="space-y-1 border-t py-3">
          <strong>{[row.manufacturer??row.brand,row.model??row.category,row.status].filter(Boolean).join(' · ')}</strong>
          {row.status==='Documented historically'&&<p className="text-xs font-semibold">Historical equipment · {row.source.date} · Check current placement before counting units.</p>}
          {row.quantity!==undefined&&<p>Reported quantity · {row.quantity} · {row.assetContext?.quantityBasis??'Confirm allocation'}</p>}
          {row.assetContext?.serviceTerm&&<p>Service term · {row.assetContext.serviceTerm}</p>}
          {!!row.assetContext?.allocations?.length&&<details>
            <summary className="cursor-pointer py-3">Reported allocations · {row.assetContext.scope}</summary>
            <p>These are parts of the reported record. Confirm current placement before counting installed units.</p>
            {row.assetContext.allocations.map((a,j)=><p key={j}>{[a.kind,a.label,a.quantity!=null?'Quantity '+a.quantity:null,a.stationNumber?'Station '+a.stationNumber:null,a.stationAddress].filter(Boolean).join(' · ')}</p>)}
          </details>}
          {row.maintainedBy&&<p>Maintained by · {row.maintainedBy}</p>}
          {row.deployment&&<p>Reported use · {row.deployment}</p>}
          <div className="space-y-1 rounded-md border p-3 text-sm">
            <strong>Ask on the next call</strong>
            <p>{review.timing}</p>
            <p>{review.authority}</p>
            <p>{review.comparison}</p>
          </div>
          {!!review.requests.length&&<p>Confirm with the department · {review.requests.join(', ')}</p>}
          {row.owner&&<p>Owner · {row.owner}</p>}{row.supplier&&<p>Supplier · {row.supplier}</p>}
          {project&&<section className="rounded-md border p-3 space-y-1">
            <strong>{project.relationship==='exact-project'?'Purchasing project':'Wider program'} · {project.eventOn} · {project.stage.replaceAll('-',' ')}</strong>
            <p>Source record · {project.sourceRecordId}</p>
            {project.procurementMethod&&<p>Purchasing method · {project.procurementMethod.replaceAll('-',' ')}</p>}
            {project.purpose&&<p>Purpose · {project.purpose}</p>}
            {project.reason&&<p>Reported reason · {project.reason}</p>}
            {project.authority&&<p>Decision authority · {project.authority}</p>}
            {project.projectContact&&<p>Project contact · {project.projectContact}</p>}
            {(project.incumbentManufacturer||project.incumbentModel)&&<p>Incumbent named in record · {[project.incumbentManufacturer,project.incumbentModel].filter(Boolean).join(' ')}</p>}
            {project.intendedApparatus&&<p>Intended apparatus · {project.intendedApparatus}</p>}
            {project.fundingStatus&&<p>Funding · {project.fundingStatus}</p>}
            {project.packageAmount!=null&&<p>Project package · {providerCurrency.format(project.packageAmount)} · {project.fundingBasis||'Confirm cost breakdown'}</p>}
            {project.purchasingWindow&&<p>Reported window · {project.purchasingWindow}</p>}
            <p>{project.limitation}</p>
            <p className="text-xs">Project {project.projectId} · Shared amounts may repeat across devices. Confirm the department allocation before estimating revenue.</p>
          </section>}
          {dates.map(([label,value])=>value&&<p key={label}>{label} · {value}</p>)}
          {row.assetContext?.events?.map((event,j)=><p key={j}>{event.date} · {event.kind.replaceAll('-',' ')} · {event.note}</p>)}
          <p>{row.details}</p>
          {!!mentions.length&&<p className="text-xs">Wording in this record · {mentions.map(m=>m.matchedText+' ('+m.context+')').join(' · ')}</p>}
          {url?<a className="pr-source-link inline-flex min-h-11 items-center" href={url} target="_blank" rel="noreferrer">{row.source.label} · {row.source.date}</a>:<p>{row.source.label} · {row.source.date}</p>}
        </article>;
      })}
      <p>Confirm delivery and current assignment before estimating replacement needs.</p>
    </details>}
    {!!evidence?.procurement?.length&&<details className="lg:col-span-3 min-w-0 break-words border-t text-sm">
      <summary className="cursor-pointer min-h-11 py-3 font-semibold">Purchasing decisions and contract limits</summary>
      {evidence.procurement.map(row=><article key={row.evidenceId} className="border-t py-3">
        <strong>{row.title} · {row.status} · {row.eventDate}</strong>
        <p>{row.amountBasis} · {providerCurrency.format(row.amount)}{row.supplier?' · '+row.supplier:''}</p>
        <p>{row.details}</p><p>{row.source.label} · {row.source.date} · {row.transactionId}</p>
      </article>)}
      <p>These decisions alone do not establish actual spending or delivery.</p>
    </details>}
    {grantItems.length>0&&<details className="lg:col-span-3 min-w-0 break-words border-t text-sm" data-testid="provider-grant-items">
      <summary className="cursor-pointer min-h-11 py-3 font-semibold">State EMS grant items ({grantItems.length})</summary>
      <p>These awards may also appear in equipment references. Confirm payment and delivery before using them in a replacement plan.</p>
      {grantItems.map(({id,row,purpose,question})=>{
        const url=safeSourceUrl(row.source.url);
        return <article key={id} className="space-y-1 border-t py-3">
          <strong>{purpose}</strong>
          <p>{row.recipient} · {row.awardCycle} · {row.rowId}</p>
          <p>Reported award {row.amount==null?'unavailable':providerCurrency.format(row.amount)}
            {row.localMatch!=null&&<> · Local match {providerCurrency.format(row.localMatch)}</>}
            {row.projectTotal!=null&&<> · Project total {providerCurrency.format(row.projectTotal)}</>}</p>
          <p className="text-xs">{row.amountBasis}</p>
          <p>{question}</p>
          {url?<a href={url} className="pr-source-link inline-flex items-center min-h-11" target="_blank" rel="noreferrer">{row.source.label}</a>:<span>{row.source.label}</span>}
        </article>;
      })}
    </details>}
    {documents.length>0&&<details className="lg:col-span-3 min-w-0 break-words border-t text-sm">
      <summary className="cursor-pointer min-h-11 py-3 font-semibold">Equipment mentioned in funding and purchasing records ({documents.length})</summary>
      <p>Each entry is a document excerpt. Repeated descriptions can refer to the same transaction. Verify the recipient, delivery date and current inventory before estimating replacement needs.</p>
      {documents.map((doc,index)=>{
        const url=safeSourceUrl(doc.source.url);
        const products=[...new Set(doc.reference.mentions.map(m=>[m.manufacturer,m.model??m.matchedText,m.context].filter(Boolean).join(' · ')))];
        return <article className="py-3 border-t space-y-1" key={doc.key+index}>
          <strong>{products.join(' / ')}</strong>
          <p>{doc.title} · {doc.status} · {doc.role}</p>
          {doc.contractStartsOn&&<p>Contract start · {doc.contractStartsOn}</p>}
          {doc.contractEndsOn&&<p>Contract end · {doc.contractEndsOn}</p>}
          <details><summary className="cursor-pointer min-h-11 py-2">Original wording and reference</summary>
            <p>{doc.originalText}</p>
            <p className="text-xs">{doc.recordId} · {doc.reference.sourceField}</p>
          </details>
          {url?<a className="pr-source-link inline-flex min-h-11 items-center" href={url} target="_blank" rel="noreferrer">{doc.source.label} · {doc.source.date}</a>:<p>{doc.source.label} · {doc.source.date}</p>}
        </article>;
      })}
    </details>}
    {groups.length>0&&<div className="lg:col-span-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 min-w-0 border-t pt-3">
      {groups.map(({kind,rows})=><details key={kind} className={cell}>
        <summary className="min-h-11 cursor-pointer font-semibold py-2">{titles[kind]} ({rows.length})</summary>
        {rows.map((f,i)=><div className="border-t py-2" key={i}>
          <strong>{f.label}</strong> · {/phone/i.test(f.label)&&/^\+?[\d ()-]{7,24}$/.test(f.value)
            ? <a className="pr-source-link inline-flex items-center min-h-11" href={'tel:'+f.value.replace(/[^+\d]/g,'')}>{f.value}</a>
            : f.value}
          {f.detail&&<p>{f.detail}</p>}
          <p className="text-xs opacity-80">{f.source}</p>
        </div>)}
      </details>)}
    </div>}
  </section>;
}

export function PediatricEvidence({evidence,agency,loading,failed}:Props) {
  const {childOutcomes,childProcesses} = qualityGroups(evidence?.quality);
  const saved = agency && buildProviderCardFacts(undefined,agency).quality.find(f=>f.label==='Pediatric respiratory support');
  const pending = failed ? 'Provider reports could not be loaded.' : loading ? 'Checking provider reports…' : undefined;
  return <section className="pr-panel" aria-label="Pediatric care and outcomes">
    <h3 className="pr-icon-heading"><Baby size={18} aria-hidden="true"/>Pediatric care and outcomes</h3>
    {childProcesses.map((metric,i)=><Result key={i} metric={metric}/>)}
    {saved && <p>Respiratory support · {saved.value} · {saved.source.label} {saved.source.date}</p>}
    {!pending && !saved && !childProcesses.length && <p>Respiratory support · No pediatric process measure in the linked reports.</p>}
    {childOutcomes.map((metric,i)=><Result key={i} metric={metric}/>)}
    {!pending && !childOutcomes.length && <p>No pediatric patient outcome reported separately.</p>}
    {pending && <p role="status">{pending}</p>}
    <p className="pr-muted">Ask which age range and reporting period the department uses, how many children were eligible for respiratory support and how many received it. Request survival to discharge separately for pediatric cardiac arrests.</p>
  </section>;
}
