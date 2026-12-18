import { useQuery } from '@tanstack/react-query';
import { loadPreferredCmsServiceEvidence,cmsDiscoveryFacts } from './cmsAmbulanceEvidence';
import { loadProviderPurchases, providerProcurementSource, providerPurchaseDiscoveryFacts } from './providerProcurement';
import { loadNerisDepartment, nerisStationDiscoveryFacts } from './nerisStationCatalog';
import type { DiscoveryContextFact } from './discoverySourceContextCore';
import {loadRetainedMedicaidYears,medicaidDiscoveryFacts} from './retainedOrganizationBilling';

import {historicalStationDiscoveryFacts,loadStationSourceRecords} from './stationHistory';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';

export function useDiscoverySources(npi?:string, key?:string, neris?:string,ref?:ProviderProfileRef) {
  const historical=useQuery({queryKey:['historical-station-source-records',ref?.state],enabled:!!ref,queryFn:({signal})=>loadStationSourceRecords(ref!.state,signal),staleTime:Infinity});
  const historicalFacts=ref?historicalStationDiscoveryFacts(historical.data??[],ref.state,ref.source+'/'+ref.id):[];
  const medicaid=useQuery({queryKey:['discovery-medicaid',npi],enabled:!!npi,queryFn:async()=>medicaidDiscoveryFacts(npi!,await loadRetainedMedicaidYears(npi!))});
  const cms=useQuery({queryKey:['discovery-medicare',npi],enabled:!!npi,queryFn:async({signal})=>{
    return cmsDiscoveryFacts(await loadPreferredCmsServiceEvidence(npi!,signal));
  }});
  const stations=useQuery({queryKey:['discovery-stations',neris,ref?.state],enabled:!!neris,queryFn:async()=>{
    const dept=await loadNerisDepartment(neris!);
    return nerisStationDiscoveryFacts(dept,neris!,ref?.state);
  }});
  const purchases=useQuery({queryKey:['provider-purchases',key],enabled:!!providerProcurementSource(key),queryFn:({signal})=>loadProviderPurchases(key!,signal),staleTime:600000});
  const procurement=key?providerPurchaseDiscoveryFacts(purchases.data?.records??[],key):[];
  const facts:DiscoveryContextFact[]=[...medicaid.data??[],...cms.data??[],...stations.data??[],...historicalFacts,...procurement];
  return {facts,loading:[medicaid,cms,stations,historical,purchases].some(q=>q.isFetching), unavailable:[medicaid.isError && 'Medicaid',cms.isError && 'Medicare',stations.isError && 'stations',historical.isError && 'historical station observations',purchases.isError && 'procurement'].filter(Boolean).join(', '),partial:!!(purchases.data?.incomplete||purchases.data?.conflicts)};
}
