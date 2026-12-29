import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createPublicFieldworkRepository,
  getBrowserFieldworkStorage,
  PUBLIC_FIELDWORK_STORAGE_KEY,
} from '../services/publicFieldwork';
import type {
  DeviceFieldworkItem,
  PublicDirectoryProvider,
  PublicFieldworkMutation,
  PublicFieldworkRead,
} from '../services/publicFieldwork';

const CHANGE_EVENT = 'atlas:public-fieldwork-changed';

type Snapshot = {
  items: DeviceFieldworkItem[];
  status: 'ready' | 'unavailable' | 'invalid' | 'disabled';
  error?: string;
};

const disabledSnapshot = (): Snapshot => ({ items: [], status: 'disabled' });

const readSnapshot = (): Snapshot => {
  try {
    const read: PublicFieldworkRead = createPublicFieldworkRepository(getBrowserFieldworkStorage()).read();
    return read.ok
      ? { items: read.items, status: 'ready' }
      : { items: read.items, status: 'invalid', error: read.error };
  } catch {
    return {
      items: [],
      status: 'unavailable',
      error: 'Browser storage is unavailable. Device fieldwork cannot be saved here.',
    };
  }
};

const snapshotFromMutation = (result: PublicFieldworkMutation): Snapshot =>
  result.ok
    ? { items: result.items, status: 'ready' }
    : { items: result.items, status: 'unavailable', error: result.error };

export function usePublicFieldwork(enabled: boolean) {
  const [snapshot, setSnapshot] = useState<Snapshot>(() =>
    enabled ? readSnapshot() : disabledSnapshot(),
  );

  useEffect(() => {
    if (!enabled) {
      setSnapshot(disabledSnapshot());
      return undefined;
    }
    const refresh = () => setSnapshot(readSnapshot());
    const onStorage = (event: StorageEvent) => {
      if (event.key === PUBLIC_FIELDWORK_STORAGE_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CHANGE_EVENT, refresh);
    };
  }, [enabled]);

  const apply = useCallback((
    operation: (repository: ReturnType<typeof createPublicFieldworkRepository>) => PublicFieldworkMutation,
  ): boolean => {
    if (!enabled) return false;
    let result: PublicFieldworkMutation;
    try {
      result = operation(createPublicFieldworkRepository(getBrowserFieldworkStorage()));
    } catch {
      setSnapshot({
        items: snapshot.items,
        status: 'unavailable',
        error: 'Browser storage is unavailable. Device fieldwork was not changed.',
      });
      return false;
    }
    setSnapshot(snapshotFromMutation(result));
    if (result.ok) window.dispatchEvent(new Event(CHANGE_EVENT));
    return result.ok;
  }, [enabled, snapshot.items]);

  const addProvider = useCallback(
    (provider: PublicDirectoryProvider) => apply((repository) => repository.addProvider(provider)),
    [apply],
  );
  const addNote = useCallback(
    (providerId: string, text: string, nextAction: string) =>
      apply((repository) => repository.addNote(providerId, text, nextAction)),
    [apply],
  );
  const addFollowUp = useCallback(
    (providerId: string, title: string, dueDate: string) =>
      apply((repository) => repository.addFollowUp(providerId, title, dueDate)),
    [apply],
  );
  const toggleFollowUp = useCallback(
    (providerId: string, followUpId: string) =>
      apply((repository) => repository.toggleFollowUp(providerId, followUpId)),
    [apply],
  );
  const removeProvider = useCallback(
    (providerId: string) => apply((repository) => repository.removeProvider(providerId)),
    [apply],
  );

  const providerIds = useMemo(
    () => new Set(snapshot.items.map((item) => item.provider.id)),
    [snapshot.items],
  );

  return {
    ...snapshot,
    providerIds,
    addProvider,
    addNote,
    addFollowUp,
    toggleFollowUp,
    removeProvider,
  };
}
