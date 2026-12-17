import type {RegistryIdentity} from './registryAccountLink';
import {registryIdentityKey} from './registryAccountLink';
import {sourceRef} from './departmentBrief';
import {departmentProfile} from './departmentIdentity';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {sameProvider} from './providerSourceContextCore';
export {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts,matchesDiscoverySourceSearch,equipmentComparisonFacts,type DiscoveryContextFact} from './discoverySourceContextCore';
export function discoveryContextRef(explicit?:ProviderProfileRef,identity?:RegistryIdentity,_evidence?:ProviderEvidence){
 const key=identity&&registryIdentityKey(identity);const native=key&&identity&&sourceRef(identity.stateCode,key);
 if(explicit){const canonical=departmentProfile(explicit);if(native&&!sameProvider(canonical,departmentProfile(native)))return undefined;return canonical;}
 return native?departmentProfile(native):undefined;
}
