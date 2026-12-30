import type {ProviderMedicalOversight} from '../data/providerProfileEvidence';

// Keep the source order within each group. A first-listed deputy is not the
// primary director, and all reported roles must survive in the detailed view.
export function oversightByRole(roles:readonly ProviderMedicalOversight[]=[]){
 const deputy=(r:ProviderMedicalOversight)=>Number(/\b(?:associate|assistant|deputy)\b/i.test(r.role));
 return [...roles].sort((a,b)=>deputy(a)-deputy(b));
}

// The retained MO credential reconciliation held these three ground services
// because the reviewed role and the exact address match point to different routes.
export function heldOversightCredential(r:ProviderMedicalOversight){
 return r.observedOn==='2026-12-02'&&/^Missouri Ground Ambulance credential (189014|189065|189201)\b/.test(r.scope);
}
