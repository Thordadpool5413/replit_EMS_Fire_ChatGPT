export interface PublicRegistryLinks { version: 1; stateCode: string; keys: string[]; blocked: boolean }
export function validNpiChecksum(value: unknown): boolean;
export function registryIdentityKey(identity: unknown): string | undefined;
export function confirmedRegistryKey(association: unknown, state: string): string | undefined;
export function projectRegistryLinks(payload: Record<string, unknown>): PublicRegistryLinks | undefined;
export function readPublicRegistryLinks(payload: { stateCode?: unknown; publicRegistryLinks?: unknown }): PublicRegistryLinks | undefined;
