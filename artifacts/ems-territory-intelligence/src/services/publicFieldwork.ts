export interface PublicDirectoryProvider {
  id: string;
  name: string;
  stateCode: string;
  city: string;
  county: string;
  kind: string;
}

export interface DeviceFieldworkNote {
  id: string;
  createdAt: string;
  text: string;
  nextAction: string;
}

export interface DeviceFieldworkFollowUp {
  id: string;
  title: string;
  dueDate: string;
  status: 'open' | 'done';
}

export interface DeviceFieldworkItem {
  provider: PublicDirectoryProvider;
  addedAt: string;
  notes: DeviceFieldworkNote[];
  followUps: DeviceFieldworkFollowUp[];
}

export const PUBLIC_FIELDWORK_STORAGE_KEY = 'atlas_public_fieldwork_v1';
const SNAPSHOT_VERSION = 1;
const MAX_PROVIDERS = 1000;
const MAX_NOTES_PER_PROVIDER = 300;
const MAX_FOLLOW_UPS_PER_PROVIDER = 300;

export interface PublicFieldworkStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type PublicFieldworkRead =
  | { ok: true; items: DeviceFieldworkItem[] }
  | { ok: false; items: DeviceFieldworkItem[]; error: string };

export type PublicFieldworkMutation =
  | { ok: true; items: DeviceFieldworkItem[] }
  | { ok: false; items: DeviceFieldworkItem[]; error: string };

const emptyRead = (): PublicFieldworkRead => ({ ok: true, items: [] });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasOnlyKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

const isText = (value: unknown, maxLength: number, required = false): value is string =>
  typeof value === 'string' &&
  value.length <= maxLength &&
  (!required || value.trim().length > 0);

const isDateTime = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value));

const isDateOnly = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(`${value}T12:00:00Z`)) &&
  new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;

const isProvider = (value: unknown): value is PublicDirectoryProvider => {
  if (!isRecord(value)) return false;
  return hasOnlyKeys(value, ['id', 'name', 'stateCode', 'city', 'county', 'kind']) &&
    isText(value.id, 300, true) &&
    isText(value.name, 300, true) &&
    isText(value.stateCode, 8) &&
    isText(value.city, 160) &&
    isText(value.county, 160) &&
    isText(value.kind, 80);
};

const isNote = (value: unknown): value is DeviceFieldworkNote => {
  if (!isRecord(value)) return false;
  return hasOnlyKeys(value, ['id', 'createdAt', 'text', 'nextAction']) &&
    isText(value.id, 300, true) &&
    isDateTime(value.createdAt) &&
    isText(value.text, 2000, true) &&
    isText(value.nextAction, 240);
};

const isFollowUp = (value: unknown): value is DeviceFieldworkFollowUp => {
  if (!isRecord(value)) return false;
  return hasOnlyKeys(value, ['id', 'title', 'dueDate', 'status']) &&
    isText(value.id, 300, true) &&
    isText(value.title, 160, true) &&
    isDateOnly(value.dueDate) &&
    (value.status === 'open' || value.status === 'done');
};

const isWorkItem = (value: unknown): value is DeviceFieldworkItem => {
  if (!isRecord(value)) return false;
  return hasOnlyKeys(value, ['provider', 'addedAt', 'notes', 'followUps']) &&
    isProvider(value.provider) &&
    isDateTime(value.addedAt) &&
    Array.isArray(value.notes) &&
    value.notes.length <= MAX_NOTES_PER_PROVIDER &&
    value.notes.every(isNote) &&
    Array.isArray(value.followUps) &&
    value.followUps.length <= MAX_FOLLOW_UPS_PER_PROVIDER &&
    value.followUps.every(isFollowUp);
};

const parseSnapshot = (raw: string | null): PublicFieldworkRead => {
  if (raw === null) return emptyRead();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      !hasOnlyKeys(parsed, ['schemaVersion', 'items']) ||
      parsed.schemaVersion !== SNAPSHOT_VERSION ||
      !Array.isArray(parsed.items) ||
      parsed.items.length > MAX_PROVIDERS ||
      !parsed.items.every(isWorkItem)
    ) {
      return {
        ok: false,
        items: [],
        error: 'The saved device fieldwork could not be read. It was left untouched.',
      };
    }
    const items = parsed.items as DeviceFieldworkItem[];
    if (new Set(items.map((item) => item.provider.id)).size !== items.length) {
      return {
        ok: false,
        items: [],
        error: 'The saved device fieldwork contains duplicate provider entries. It was left untouched.',
      };
    }
    return { ok: true, items };
  } catch {
    return {
      ok: false,
      items: [],
      error: 'The saved device fieldwork could not be read. It was left untouched.',
    };
  }
};

const createId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `device-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

export function createPublicFieldworkRepository(
  storage: PublicFieldworkStorage,
  options: { now?: () => Date; makeId?: () => string } = {},
) {
  const now = options.now ?? (() => new Date());
  const makeId = options.makeId ?? createId;

  const read = (): PublicFieldworkRead => {
    try {
      return parseSnapshot(storage.getItem(PUBLIC_FIELDWORK_STORAGE_KEY));
    } catch {
      return {
        ok: false,
        items: [],
        error: 'Browser storage is unavailable. Device fieldwork was not changed.',
      };
    }
  };

  const write = (items: DeviceFieldworkItem[]): PublicFieldworkMutation => {
    const current = read();
    if (!current.ok) return current;
    try {
      storage.setItem(
        PUBLIC_FIELDWORK_STORAGE_KEY,
        JSON.stringify({ schemaVersion: SNAPSHOT_VERSION, items }),
      );
      return { ok: true, items };
    } catch {
      return {
        ok: false,
        items: current.items,
        error: 'Browser storage could not save this change. Your previous device fieldwork is unchanged.',
      };
    }
  };

  const mutate = (
    update: (items: DeviceFieldworkItem[]) => DeviceFieldworkItem[],
  ): PublicFieldworkMutation => {
    const current = read();
    if (!current.ok) return current;
    const next = update(current.items);
    if (next.length > MAX_PROVIDERS || !next.every(isWorkItem)) {
      return {
        ok: false,
        items: current.items,
        error: 'This change exceeds the supported device fieldwork limits.',
      };
    }
    return write(next);
  };

  return {
    read,
    backup(){
      const saved=read();
      return saved.ok&&saved.items.length?JSON.stringify({schemaVersion:SNAPSHOT_VERSION,items:saved.items}):undefined;
    },
    restore(text:string):PublicFieldworkMutation{
      const incoming=parseSnapshot(text);
      if(!incoming.ok||!incoming.items.length)return {ok:false,items:read().items,error:'Choose a valid ATLAS device fieldwork backup with saved providers.'};
      return mutate(items=>{
        const ids=new Set(items.map(i=>i.provider.id));
        return [...items,...incoming.items.filter(i=>!ids.has(i.provider.id))];
      });
    },
    addProvider(provider: PublicDirectoryProvider): PublicFieldworkMutation {
      if (!isProvider(provider)) {
        const current = read();
        return { ok: false, items: current.items, error: 'This public provider cannot be saved to device fieldwork.' };
      }
      return mutate((items) => items.some((item) => item.provider.id === provider.id)
        ? items
        : [{
            provider: {
              id: provider.id,
              name: provider.name,
              stateCode: provider.stateCode,
              city: provider.city,
              county: provider.county,
              kind: provider.kind,
            },
            addedAt: now().toISOString(),
            notes: [],
            followUps: [],
          }, ...items]);
    },
    addNote(providerId: string, text: string, nextAction: string): PublicFieldworkMutation {
      const normalizedText = text.trim();
      const normalizedAction = nextAction.trim();
      if (!normalizedText || normalizedText.length > 2000 || normalizedAction.length > 240) {
        const current = read();
        return { ok: false, items: current.items, error: 'Enter a note within the supported length.' };
      }
      const current = read();
      if (!current.ok) return current;
      const target = current.items.find((item) => item.provider.id === providerId);
      if (!target) {
        return { ok: false, items: current.items, error: 'Add this provider to device fieldwork before saving a note.' };
      }
      if (target.notes.length >= MAX_NOTES_PER_PROVIDER) {
        return { ok: false, items: current.items, error: 'This provider reached the device note limit.' };
      }
      return mutate((items) => items.map((item) => item.provider.id !== providerId ||
        item.notes.length >= MAX_NOTES_PER_PROVIDER
        ? item
        : {
            ...item,
            notes: [{
              id: makeId(),
              createdAt: now().toISOString(),
              text: normalizedText,
              nextAction: normalizedAction,
            }, ...item.notes],
          }));
    },
    addFollowUp(providerId: string, title: string, dueDate: string): PublicFieldworkMutation {
      const normalizedTitle = title.trim();
      if (!normalizedTitle || normalizedTitle.length > 160 || !isDateOnly(dueDate)) {
        const current = read();
        return { ok: false, items: current.items, error: 'Enter a valid follow-up title and due date.' };
      }
      const current = read();
      if (!current.ok) return current;
      const target = current.items.find((item) => item.provider.id === providerId);
      if (!target) {
        return { ok: false, items: current.items, error: 'Add this provider to device fieldwork before scheduling a follow-up.' };
      }
      if (target.followUps.length >= MAX_FOLLOW_UPS_PER_PROVIDER) {
        return { ok: false, items: current.items, error: 'This provider reached the device follow-up limit.' };
      }
      return mutate((items) => items.map((item) => item.provider.id !== providerId ||
        item.followUps.length >= MAX_FOLLOW_UPS_PER_PROVIDER
        ? item
        : {
            ...item,
            followUps: [{
              id: makeId(),
              title: normalizedTitle,
              dueDate,
              status: 'open' as const,
            }, ...item.followUps],
          }));
    },
    toggleFollowUp(providerId: string, followUpId: string): PublicFieldworkMutation {
      const current = read();
      if (!current.ok) return current;
      const target = current.items.find((item) => item.provider.id === providerId);
      if (!target || !target.followUps.some((followUp) => followUp.id === followUpId)) {
        return { ok: false, items: current.items, error: 'This follow-up is not in device fieldwork.' };
      }
      return mutate((items) => items.map((item) => item.provider.id !== providerId
        ? item
        : {
            ...item,
            followUps: item.followUps.map((followUp) => followUp.id !== followUpId
              ? followUp
              : { ...followUp, status: followUp.status === 'open' ? 'done' : 'open' }),
          }));
    },
    removeProvider(providerId: string): PublicFieldworkMutation {
      const current = read();
      if (!current.ok) return current;
      if (!current.items.some((item) => item.provider.id === providerId)) {
        return { ok: false, items: current.items, error: 'This provider is not in device fieldwork.' };
      }
      return mutate((items) => items.filter((item) => item.provider.id !== providerId));
    },
  };
}

export function getBrowserFieldworkStorage(): PublicFieldworkStorage {
  if (typeof window === 'undefined') throw new Error('Browser storage is unavailable.');
  return window.localStorage;
}
