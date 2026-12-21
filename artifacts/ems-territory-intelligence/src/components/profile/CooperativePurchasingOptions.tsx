import React from 'react';
import {cooperativeOptions,cooperativeText} from '../../services/cooperativePurchasing';
import type {AuthorityLink} from '../../services/procurementAuthorityInventory';
import {useOpportunityDay} from '../../hooks/useOpportunityDay';
export function CooperativePurchasingOptions({links=[],category='all'}:{links?:readonly AuthorityLink[];category?:string}){
 const day=useOpportunityDay(),options=cooperativeOptions(links,day,category);
 return <details data-testid="cooperative-purchasing-options"><summary>Cooperative purchasing routes and eligibility checks</summary><p className="text-xs">Public catalog terms reviewed December 6, 2026. No provider registration, local legal approval, current amendments or ability to order is implied. Competitor and ZOLL vehicles are separate.</p>{options.map(c=><article key={c.id} className="rounded border p-2"><strong>{c.organization} · {c.id}</strong><p>{cooperativeText(c)}</p><a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">Contract source</a>{' · '}<a href={c.programUrl} target="_blank" rel="noopener noreferrer">Eligibility requirements</a></article>)}</details>;
}
