import type {AuthorityLink} from './procurementAuthorityInventory';
import type {EquipmentCategory} from '../data/providerProfileEvidence';
type Contract={id:string;organization:'Sourcewell'|'NPPGov';supplier:string;categories:readonly EquipmentCategory[];publishedEnd:string;endLabel:'maturity'|'expiration';renewalLimit?:string;sourceUrl:string;programUrl:string;reviewedOn:string;leadAgency?:string};
export const cooperativeContracts:readonly Contract[]=[
 {id:'041823-STY',organization:'Sourcewell',supplier:'Stryker',categories:['monitor','aed','cpr'],publishedEnd:'2027-06-30',endLabel:'maturity',sourceUrl:'https://www.sourcewell-mn.gov/cooperative-purchasing/041823-STY',programUrl:'https://www.sourcewell-mn.gov/cooperative-purchasing/how-it-works',reviewedOn:'2026-12-06'},
 {id:'041823-ZLL',organization:'Sourcewell',supplier:'ZOLL Medical',categories:['monitor','aed','cpr','ventilator','supplies'],publishedEnd:'2027-06-30',endLabel:'maturity',sourceUrl:'https://www.sourcewell-mn.gov/cooperative-purchasing/041823-ZLL',programUrl:'https://www.sourcewell-mn.gov/compliance-legal',reviewedOn:'2026-12-06'},
 {id:'PS 25850',organization:'NPPGov',supplier:'ZOLL Medical',categories:['monitor','aed','ventilator','supplies'],publishedEnd:'2030-02-09',endLabel:'expiration',renewalLimit:'2031-02-09',leadAgency:'League of Oregon Cities',sourceUrl:'https://nppgov.com/contract/zoll-medical/',programUrl:'https://nppgov.com/FAQ/',reviewedOn:'2026-12-06'}
];
const normalize=(v:string)=>v.toUpperCase().replace(/\s+/g,'');
/** A cooperative award is an available research route, not proof of provider
 * membership, current agreement terms, category-level eligibility or buying intent. */
export function cooperativeOptions(links:readonly AuthorityLink[],asOf:string,category?:string){
 return cooperativeContracts.filter(c=>!category||category==='all'||c.categories.includes(category as EquipmentCategory)).map(c=>{
  const cited=links.filter(l=>l.role==='cooperative-vehicle'&&l.name===c.organization&&l.vehicle&&normalize(l.vehicle)===normalize(c.id)&&l.categories.some(k=>c.categories.includes(k as EquipmentCategory)));
  const historicalProjects=[...new Set(cited.map(l=>l.projectId))];
  return {...c,historicalProjects,termState:asOf<c.reviewedOn?'not-yet-reviewed':asOf>c.publishedEnd?'published-term-elapsed':'within-published-term',eligibility:'provider-eligibility-unverified' as const,
    requirements:c.organization==='Sourcewell'?['Confirm eligible entity and participation agreement / client number.','Confirm local legal authority, funding conditions and exact supplier contract terms.']:['Confirm actual NPPGov membership and applicable agreement / supplier terms.','Confirm state and local procurement authority and funding conditions.'],
    nextAction:'Confirm current contract documents and provider-specific authority before using this purchasing vehicle.'};
 });
}
export function cooperativeText(c:ReturnType<typeof cooperativeOptions>[number]){
 return c.organization+' '+c.id+' · '+c.supplier+' · published '+c.endLabel+' '+c.publishedEnd+' · '+c.termState+' · source reviewed '+c.reviewedOn+' · '+(c.historicalProjects.length?'Cited project: '+c.historicalProjects.join(', '):'No retained provider use of this exact vehicle')+' · Provider-specific eligibility not verified. '+c.requirements.join(' ')+' '+c.nextAction;
}
