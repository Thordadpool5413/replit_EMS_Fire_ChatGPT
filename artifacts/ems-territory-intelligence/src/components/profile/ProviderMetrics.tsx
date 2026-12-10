import React from 'react';
import { Activity, Building2, ClipboardCheck, HeartPulse, Timer, Truck, Users } from 'lucide-react';
import type { DepartmentMetric } from '../../data/providerProfileEvidence';
import { formatProviderMetric } from '../../services/providerCardIntelligence';
import { ProviderSourceLink } from './ProviderEquipmentFunding';

function iconFor(label: string) {
  if (/personnel|firefighters/i.test(label)) return Users;
  if (/units|engines|quints/i.test(label)) return Truck;
  if (/stations|facilities/i.test(label)) return Building2;
  if (/response time|first-unit|within .*minutes/i.test(label)) return Timer;
  if (/cardiac|ROSC|STEMI/i.test(label)) return HeartPulse;
  if (/quality improvement|reviews/i.test(label)) return ClipboardCheck;
  return Activity;
}

function MetricContext({ metric }: { metric: DepartmentMetric }) {
  const observation = metric.clinicalObservation;
  return <>
    {observation && <small>
      {observation.reporter} · {observation.kind === 'process' ? 'Care process' : 'Clinical outcome'} · {observation.cohort}
      {observation.denominator != null && (' · ' + (observation.numerator == null ? 'Denominator ' : observation.numerator + ' of ') + observation.denominator)}
    </small>}
    {metric.context && <small>{metric.context}</small>}
  </>;
}

/** Partition input observations without losing undated, differently scoped or duplicate-label values. */
export function partitionProviderMetrics(metrics:readonly DepartmentMetric[]){
 const rows=metrics.map((metric,index)=>({metric,index}));
 const groupedCandidates=rows.filter(({metric:m})=>m.comparison==='apparatus'&&!m.reportedComparison&&!m.format&&!m.clinicalObservation&&Number.isInteger(m.value)&&m.value>=0);
 const source=groupedCandidates[0]?.metric.source;
 const apparatus=source&&groupedCandidates.length>1&&new Set(groupedCandidates.map(r=>r.metric.label)).size===groupedCandidates.length&&groupedCandidates.every(({metric:m})=>
  m.source.url===source.url&&m.source.label===source.label&&m.source.date===source.date&&m.reportingPeriod===groupedCandidates[0].metric.reportingPeriod)?groupedCandidates:[];
 const assigned=new Set(apparatus.map(r=>r.index));
 const groups=new Map<string,typeof rows>();
 for(const row of rows){
  const m=row.metric,c=m.clinicalObservation;
  // Never imply a comparable trend solely from identical labels. An explicit
  // period, same original source and measurement/cohort definition are required.
  if(assigned.has(row.index)||m.comparison||m.reportedComparison||!m.reportingPeriod||!m.source.url||!m.source.label||!Number.isFinite(m.value)||m.value<0||(m.format==='percent'&&m.value>100))continue;
  const key=JSON.stringify([m.label,m.format??null,m.source.url,m.source.label,m.context??null,m.denialPayer??null,c?[c.measureId,c.scope,c.kind,c.reporter,c.cohort]:null]);
  const group=groups.get(key)??[];group.push(row);groups.set(key,group);
 }
 const trends=[...groups].filter(([,group])=>group.length>1&&new Set(group.map(r=>r.metric.reportingPeriod)).size===group.length).map(([key,group])=>{
  for(const row of group)assigned.add(row.index);
  return {key,rows:group};
 });
 const featured=rows.filter(row=>!assigned.has(row.index));
 return {featured,trends,apparatus};
}

export function ProviderMetrics({ metrics }: { metrics: DepartmentMetric[] }) {
 const {featured,trends,apparatus}=partitionProviderMetrics(metrics);
 const source=apparatus[0]?.metric.source;
 const max=Math.max(1,...apparatus.map(r=>r.metric.value));

  return <>
    {featured.length > 0 && <dl className="pr-metrics pr-metric-cards">
      {featured.map(({metric,index}) => {
        const Icon = iconFor(metric.label);
        return <div key={index} data-metric-ordinal={index} className="pr-metric-card">
          <dt><Icon size={17} aria-hidden="true" />{metric.label}</dt>
          <dd>{formatProviderMetric(metric)}{metric.reportingPeriod && metric.reportingPeriod !== metric.source.date && <small>{metric.reportingPeriod}</small>}{metric.format === 'percent' && !metric.reportedComparison && metric.value >= 0 && metric.value <= 100 &&
            <span className="pr-metric-bar" aria-hidden="true"><span style={{ width: metric.value + '%' }} /></span>}<MetricContext metric={metric} /><ProviderSourceLink source={metric.source} /></dd>
        </div>;
      })}
    </dl>}
    {trends.length > 0 && <section className="pr-apparatus-comparison">
      <h3><HeartPulse size={19} aria-hidden="true" /> Comparable published reporting periods</h3>
      {trends.map(({key,rows}) => {
        const max = rows[0].metric.format === 'percent' ? 100 : Math.max(1, ...rows.map(row => row.metric.value));
        return <section key={key}>
          <h4>{rows[0].metric.label}</h4>
          <dl>{rows.map(({metric:row,index}) => <div key={index} data-metric-ordinal={index}>
            <dt>{row.reportingPeriod}</dt>
            <dd>{formatProviderMetric(row)}
              <span className="pr-metric-bar" aria-hidden="true"><span style={{ width: row.value / max * 100 + '%' }} /></span>
              <MetricContext metric={row} /><ProviderSourceLink source={row.source} />
            </dd>
          </div>)}</dl>
        </section>;
      })}
    </section>}
    {source && apparatus.length>0 && <section className="pr-apparatus-comparison">
      <h3><Truck size={19} aria-hidden="true" /> Reported apparatus</h3>
      <dl>
        {apparatus.map(({metric,index}) => <div key={index} data-metric-ordinal={index}>
          <dt>{metric.label}</dt><dd>{metric.value.toLocaleString('en-US')}
            <span className="pr-metric-bar" aria-hidden="true"><span style={{ width: (metric.value / max * 100) + '%' }} /></span>
            {metric.reportingPeriod && metric.reportingPeriod !== source.date && <small>{metric.reportingPeriod}</small>}
            <MetricContext metric={metric} />
          </dd>
        </div>)}
      </dl>
      <ProviderSourceLink source={source} />
    </section>}
  </>;
}
