import { useContext, useCallback, useSyncExternalStore } from 'react';
import { LifeDataStoreContext, type LifeDataActions } from '../context/lifeDataStore';
import { DEFAULT_DATA } from '../db';
import type { AppData } from '../types';

const FALLBACK_ACTIONS: LifeDataActions = {
  updateData: async () => DEFAULT_DATA,
  refresh: async () => DEFAULT_DATA,
  resetAllData: async () => {},
};

/**
 * Subscribe ONLY to a single AppData domain key (e.g., 'tasks', 'settings', 'nutritionLogs').
 * Component will NOT re-render when unrelated domains update.
 */
export function useLifeDomain<K extends keyof AppData>(key: K): AppData[K] {
  const store = useContext(LifeDataStoreContext);
  const subscribe = useCallback(
    (onStoreChange: () => void) => (store ? store.subscribeDomain(key, onStoreChange) : () => {}),
    [store, key]
  );
  const getSnapshot = useCallback(
    () => (store ? store.getDomain(key) : DEFAULT_DATA[key]),
    [store, key]
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Subscribe ONLY to a specified list of AppData domain keys (or all domains when omitted).
 * Unrelated domain updates never notify useSyncExternalStore, eliminating wasted route re-renders.
 */
export function useLifeDomains(domains?: readonly (keyof AppData)[]): AppData {
  const store = useContext(LifeDataStoreContext);
  const domainsKey = domains && domains.length > 0 ? domains.join('|') : '';
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!store) return () => {};
      if (!domainsKey) {
        return store.subscribeAny(onStoreChange);
      }
      const unsubs = domainsKey
        .split('|')
        .map((k) => store.subscribeDomain(k as keyof AppData, onStoreChange));
      return () => {
        for (const u of unsubs) u();
      };
    },
    [store, domainsKey]
  );
  const getSnapshot = useCallback(
    () => (store ? store.getSnapshot() : DEFAULT_DATA),
    [store]
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Subscribe to the complete AppData snapshot (use ONLY inside universal overview routes
 * or inside an open popup/sheet).
 */
export function useFullLifeData(): AppData {
  return useLifeDomains();
}

/** Access stable LifeOS mutation actions without subscribing to data re-renders. */
export function useLifeDataActions(): LifeDataActions {
  const store = useContext(LifeDataStoreContext);
  return store ? store.getActions() : FALLBACK_ACTIONS;
}

