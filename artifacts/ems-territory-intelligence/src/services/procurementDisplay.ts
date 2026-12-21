import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import type { ProviderProcurementEvidence } from '../data/providerProfileEvidence';

/** A publishable new field must be registered before it can enter the detailed renderer. */
export function procurementMetadata(entry: ProviderProcurementEvidence): [string, string | number | undefined][] {
  return mapping.categories.procurement.fieldDefinitions.filter(field => !('placement' in field))
    .map(field => [field.label, entry[field.path as keyof ProviderProcurementEvidence] as string | number | undefined]);
}
