import React from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadRecurringDiscovery} from '../../services/recurringDiscovery';
import {monitoredProcurements,procurementMonitoringReport} from '../../services/procurementLifecycleMonitoring';

export function ProviderProcurementMonitor({providerKey}:{providerKey:string}){
 const watch=monitoredProcurements.filter(b=>b.providerKey===providerKey);
 const q=useQuery({queryKey:['public-discovery-feed','procurement-monitoring'],queryFn:({signal})=>loadRecurringDiscovery(signal),enabled:watch.length>0,retry:false,staleTime:0,refetchOnWindowFocus:true});
 if(!watch.length)return <p className="text-xs">No exact recurring source reference registered for this provider; national monitoring is incomplete.</p>;
 const report=q.data&&procurementMonitoringReport(q.data);
 const matches=report?.matches.filter(m=>m.providerKey===providerKey)??[];
 return <section className="min-w-0 space-y-2 break-words" aria-label="Recurring procurement source checks" data-testid="provider-procurement-monitor">
  <h3>Recurring procurement source checks</h3><p className="text-xs">Bounded recurring public feed; matched native references require review before changing lifecycle status. A missing record, failed refresh, or new feed timestamp is not evidence of closure or an open bid.</p>
  <button className="workspace-button" type="button" disabled={q.isFetching} onClick={()=>void q.refetch()}>{q.isFetching?'Checking source feed…':'Refresh source checks'}</button>
  {q.isError&&<p role="status">Feed unavailable; retained project evidence remains historical. No current status certified.</p>}
  {report&&<p>Feed run {report.runAt} · {report.stale?'stale':'recent run'} · {matches.length} matching observations</p>}
  <ul>{watch.map(b=><li key={b.reference}><a href={b.baselineUrl} target="_blank" rel="noopener noreferrer">{b.label} · {b.reference}</a> · {matches.filter(m=>m.reference===b.reference).length} sampled observations</li>)}</ul>
  {matches.map(m=><article key={m.item.candidate.source+':'+m.item.candidate.nativeId} className="rounded border p-2"><strong>{m.label} · {m.relation}</strong><p>{m.item.candidate.title} · {m.item.candidate.kind}</p><p>{m.sourceState} · last observed {m.item.lastSeen} · last changed {m.item.lastChanged}</p><a href={m.item.candidate.sourceUrl} target="_blank" rel="noopener noreferrer">Original source record</a><p className="text-xs">Review exact purchasing scope, addenda and authoritative current status; this observation does not alter the qualified opportunity.</p></article>)}
 </section>;
}
