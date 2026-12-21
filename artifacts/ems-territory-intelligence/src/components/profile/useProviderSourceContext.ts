import {useQuery,skipToken} from '@tanstack/react-query';
import {departmentProfile} from '../../services/departmentIdentity';
import {loadProviderSourceContext} from '../../services/providerSourceContext';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
export function useProviderSourceContext(input?:ProviderProfileRef){
 const ref=input&&departmentProfile(input);
 return useQuery({queryKey:['provider-source-context',ref?.state,ref?.source,ref?.id],queryFn:ref?()=>loadProviderSourceContext(ref):skipToken,retry:false,staleTime:15*60000});
}
