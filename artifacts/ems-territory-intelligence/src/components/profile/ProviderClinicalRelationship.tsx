import {heldOversightCredential,oversightByRole} from '../../services/oversightReview';
import React from 'react';
import { HeartPulse } from 'lucide-react';
import type { ProviderEvidence } from '../../data/providerProfileEvidence';
import { physicianCmsRecord, reviewedPhysicianApiQuery } from '../../services/physicianCmsEvidence';
import { PhysicianCmsEvidence } from './PhysicianCmsEvidence';
import { ProviderSourceLink } from './ProviderEquipmentFunding';

export function ProviderClinicalRelationship({evidence,loading=false}:{evidence?:ProviderEvidence;loading?:boolean}) {
  const roles=oversightByRole(evidence?.medicalOversight);
  return <section className="pr-panel" aria-label="Medical director clinical and billing evidence">
    <h2 className="pr-icon-heading"><HeartPulse size={20} aria-hidden="true"/> Medical director &amp; physician evidence</h2>
    <p className="pr-muted">These are source-reported oversight records. Verify any disputed service identity before using an appointment. Individual physician Medicare and MIPS records describe the physician or reported group, not the EMS agency's performance, billing, or causal responsibility. Appointment tenure must be verified before relating historical outcomes to an oversight period.</p>
    {loading&&!roles.length?<p role="status">Loading provider medical direction evidence…</p>:!roles.length?<p>No sourced medical oversight relationship in the retained provider record. Medical direction is unverified, not absent.</p>:<ul className="pr-source-grid">
      {roles.map((row,index)=><li className="pr-source-tile" key={row.id}>
        <h3>{heldOversightCredential(row)&&'Service identity disputed · '}{row.person.name}</h3><p>{row.role}</p><p>{row.scope}</p>
        <p>Physician license: {row.person.license}</p>
        <p>Source observed: {row.observedOn}{row.reportedEffectiveOn&&' · Reported effective '+row.reportedEffectiveOn}</p>
        <ProviderSourceLink source={row.source}/>
        {row.corroboration.map((source,i)=><ProviderSourceLink key={source.url+':'+i} source={source}/>)}
        {row.person.npi?<><p>Physician NPI: {row.person.npi}</p>
          <ProviderSourceLink source={{label:'CMS NPI Registry',date:row.observedOn,url:'https://npiregistry.cms.hhs.gov/provider-view/'+row.person.npi}}/>
          {(physicianCmsRecord(row.person.npi)||reviewedPhysicianApiQuery(row.person.npi,'annual'))?(roles.slice(0,index).some(previous=>previous.person.npi===row.person.npi)?<p>Physician source observations are shown once above for this NPI.</p>:<PhysicianCmsEvidence npi={row.person.npi} expanded/>):
            <p>No matched physician CMS record in the retained edition. This is not zero billing or a quality rating.</p>}
        </>:<p>Physician NPI not independently resolved; no clinician billing or quality record attributed.</p>}
      </li>)}
    </ul>}
  </section>;
}
