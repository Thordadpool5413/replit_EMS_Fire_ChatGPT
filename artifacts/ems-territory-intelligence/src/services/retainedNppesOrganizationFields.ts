/** Original retained NPPES organizational fields, not derived service claims.
 * Keep the native name type and taxonomy codes; no inferred operational alias,
 * ALS/BLS, transport capability, current licensure, or relationship.
 */
export function retainedNppesOrganizationFields(native: Record<string,string>){
 const reportedOtherName=native['Provider Other Organization Name'];
 const reportedOtherNameTypeCode=native['Provider Other Organization Name Type Code'];
 const registryLastUpdated=native['Last Update Date'];
 const reportedTaxonomyCodes=Array.from({length:15},(_,i)=>native['Healthcare Provider Taxonomy Code_'+(i+1)]).filter(Boolean);
 return {
  ...(reportedOtherName?{reportedOtherName}:{}),
  ...(reportedOtherNameTypeCode?{reportedOtherNameTypeCode}:{}),
  ...(reportedTaxonomyCodes.length?{reportedTaxonomyCodes}:{}),
  ...(registryLastUpdated?{registryLastUpdated}:{}),
 };
}
