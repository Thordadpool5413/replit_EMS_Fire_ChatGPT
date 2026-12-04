import {validateWithPublicApiLineage} from './publicApiLineage';
import {validateDiscoveryFeed,type DiscoveryFeed} from './recurringDiscoveryContract';
export async function loadRecurringDiscovery(signal:AbortSignal):Promise<DiscoveryFeed>{
 const response=await fetch('/api/discovery/feed',{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(35_000)])});
 if(response.status===503)throw Error('Public discovery sources are unavailable. Manual discovery remains available below.');
 if(!response.ok)throw Error('Recurring discovery feed unavailable. Try again or use the original source.');
 return validateWithPublicApiLineage('feed',await response.json(),validateDiscoveryFeed);
}
