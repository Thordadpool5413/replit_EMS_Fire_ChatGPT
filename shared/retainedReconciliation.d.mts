export function routeIdentity(state:string,slug:string):string|undefined;
export function reconcile(state:string,routes:{slug:string}[],saved:{id:string;payload:Record<string,unknown>}[]):{
 entries:{slug:string;key?:string;status:string;agencyId?:string}[];unmatched:string[]
};
