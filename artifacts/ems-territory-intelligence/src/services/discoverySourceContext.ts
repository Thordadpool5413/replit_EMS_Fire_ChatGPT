import type {RegistryIdentity} from './registryAccountLink';
import {registryIdentityKey} from './registryAccountLink';
import {sourceRef} from './departmentBrief';
import {departmentProfile,profileSourceKey,departmentAliases} from './departmentIdentity';
import {providerEvidenceKey,type ProviderEvidence} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {sameProvider} from './providerSourceContextCore';
export {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts,matchesDiscoverySourceSearch,equipmentComparisonFacts,type DiscoveryContextFact} from './discoverySourceContextCore';
export function discoveryContextRef(explicit?:ProviderProfileRef,identity?:RegistryIdentity,_evidence?:ProviderEvidence){
 const key=identity&&registryIdentityKey(identity);const native=key&&identity&&sourceRef(identity.stateCode,key);
 if(explicit){const canonical=departmentProfile(explicit);if(native&&!sameProvider(canonical,departmentProfile(native)))return undefined;return canonical;}
 return native?departmentProfile(native):undefined;
}

/** Bind every public fallback before requesting data; a failed canonical
 * match must not fall through to another department's local evidence. */
export function discoveryInputBinding(explicit?:ProviderProfileRef,identity?:RegistryIdentity,evidence?:ProviderEvidence){
 const key=identity&&registryIdentityKey(identity);
 const native=key&&identity&&sourceRef(identity.stateCode,key);
 const ref=discoveryContextRef(explicit,identity,evidence);
 const identityConflict=!!identity&&(!native||!ref||!sameProvider(ref,departmentProfile(native)));
 const canonicalKey=ref&&profileSourceKey(ref);
 const allowedKeys=ref&&canonicalKey?[canonicalKey,...departmentAliases(ref.state,canonicalKey)]:[];
 // Older curated evidence also has an exact native-key plus registry-name
 // association. Reuse that existing match, never a name-only association.
 const curatedKey=identity&&key&&providerEvidenceKey(key,identity.name);
 const evidenceConflict=!!evidence&&(!ref||identityConflict||!(
   allowedKeys.includes(evidence.registryKey)||!!curatedKey&&curatedKey===evidence.registryKey
 ));
 return {
   ref:identityConflict?undefined:ref,
   identity:identityConflict?undefined:identity,
   evidence:evidenceConflict?undefined:evidence,
   key:identityConflict?undefined:canonicalKey??key??undefined,
   identityConflict,
   evidenceConflict,
 };
}
