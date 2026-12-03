import React from 'react';
import { physicianCmsSnapshot as snapshot } from '../../services/physicianCmsEvidence';
import {retainedPhysicianRows} from '../../services/providerPhysicianRelationships';
import { ProviderSourceLink } from './ProviderEquipmentFunding';
const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 2});
function number(value?: string, dollars = false) {
  if (value == null || value.trim() === '' || !Number.isFinite(Number(value))) return 'Not reported';
  return dollars ? currency.format(Number(value)) : Number(value).toLocaleString('en-US', {maximumFractionDigits: 4});
}
function source(field: string, label: string) {
  return {label, date: 'Reporting year ' + snapshot.year, url: snapshot.sources[field].url};
}
export function PhysicianCmsEvidence({npi, expanded = false}: {npi: string; expanded?: boolean}) {
  // Only invoked by the medical oversight component for its own source-matched NPI.
  const rows=retainedPhysicianRows(npi);
  if (!rows.length) return null;
  const data={annual:rows.find(r=>r.kind==='annual'),procedures:rows.filter(r=>r.kind==='procedures'),scores:rows.filter(r=>r.kind==='scores'),measures:rows.filter(r=>r.kind==='measures')};
  const annual=data.annual?.values;
  return <details open={expanded || undefined} className="pr-source-disclosure" data-testid="physician-cms-evidence">
    <summary>Physician Medicare &amp; MIPS evidence ({snapshot.year})</summary>
    <p className="pr-muted">Individual rendering NPI, Original Medicare Part B. These are not this agency's claims, cardiac arrest outcomes, compensation, or a rating of EMS medical direction. Do not add these totals across agencies.</p>
    {annual ? <><h4>Annual physician utilization</h4><dl className="pr-metrics" data-source-row={data.annual?.sourceId}>
      <div><dt>CMS reported clinician specialty</dt><dd>{annual.Rndrng_Prvdr_Type||'Not reported'}</dd></div>
      <div><dt>Medicare beneficiaries</dt><dd>{number(annual.Tot_Benes)}</dd></div>
      <div><dt>Published service units</dt><dd>{number(annual.Tot_Srvcs)}</dd></div>
      <div><dt>Medicare payments</dt><dd>{number(annual.Tot_Mdcr_Pymt_Amt,true)}</dd></div>
      <div><dt>Medicare allowed amount</dt><dd>{number(annual.Tot_Mdcr_Alowd_Amt,true)}</dd></div>
      <div><dt>Submitted charges</dt><dd>{number(annual.Tot_Sbmtd_Chrg,true)}</dd></div>
    </dl><ProviderSourceLink source={source('annual','CMS physician provider utilization')} /></> :
      <p className="pr-muted">No published annual aggregate in the retained dataset. Missing is not zero.</p>}
    {!!data.procedures?.length && <><h4>Published procedure rows</h4><p className="pr-muted">Selected clinical HCPCS from the retained extract, not a complete claims history. Beneficiaries cannot be summed across codes.</p>
      <ul className="pr-source-grid">{data.procedures.map(({values:r,sourceId})=><li key={sourceId} data-source-row={sourceId} className="pr-source-tile">
        <h5>{r.HCPCS_Cd} · {r.HCPCS_Desc}</h5><p>{r.Place_Of_Srvc === 'F' ? 'Facility' : r.Place_Of_Srvc === 'O' ? 'Nonfacility' : 'Place of service '+r.Place_Of_Srvc}</p>
        <p>{number(r.Tot_Srvcs)} service units · {number(r.Tot_Benes)} beneficiaries</p>
        <p>Average submitted charge per service: {number(r.Avg_Sbmtd_Chrg,true)}</p>
        <p>Average Medicare allowed amount per service: {number(r.Avg_Mdcr_Alowd_Amt,true)}</p>
        <p>Average Medicare payment per service: {number(r.Avg_Mdcr_Pymt_Amt,true)}</p>
      </li>)}</ul><ProviderSourceLink source={source('procedures','CMS physician provider and service')} /></>}
    {!!data.scores?.length && <><h4>MIPS reported performance scores</h4><p className="pr-muted">Scores may be individual, group or APM scores; each context remains separate. Not agency clinical outcomes.</p>
      <ul>{data.scores.map(({values:r,sourceId})=><li key={sourceId} data-source-row={sourceId}>{r.source ?? 'Source context not reported'}{r.Org_PAC_ID && ' · Group '+r.Org_PAC_ID}: final score {number(r.final_MIPS_score)}; quality category {number(r.Quality_category_score)}</li>)}</ul>
      <ProviderSourceLink source={source('scores','CMS clinician public reporting scores')} /></>}
    {!!data.measures?.length && <><h4>Clinician measure observations</h4><p className="pr-muted">Reported values have measure-specific units; costs are not percentages. No composite or rank calculated.</p>
      <ul>{data.measures.map(({values:r,sourceId})=><li key={sourceId} data-source-row={sourceId}>{r.measure_title ?? r.measure_cd} ({r.measure_cd}) · {r.collection_type ?? 'collection type not reported'} · reported value {r.prf_rate ?? r.attestation_value ?? 'Not reported'} · patient count {number(r.patient_count)}{r.Ind_PAC_ID&&' · Individual PAC ID '+r.Ind_PAC_ID}{r.star_value!=null&&' · Reported star value '+r.star_value}{r.attestation_value!=null&&' · Attestation '+r.attestation_value}</li>)}</ul>
      <ProviderSourceLink source={source('measures','CMS individual clinician measure observations')} /></>}
    {!data.scores?.length && !data.measures?.length && <p className="pr-muted">No published MIPS row in the retained extract. This does not establish nonparticipation or performance.</p>}
  </details>;
}
