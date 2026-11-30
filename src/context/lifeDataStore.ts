import { createContext } from 'react';
import { DEFAULT_DATA } from '../db';
import type { AppData } from '../types';

// ── Section 1: Domain Store Types ───────────────────────────────────────────
export interface LifeDataActions {
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
  refresh: () => Promise<AppData>;
  resetAllData: () => Promise<void>;
}

const NOOP_ACTIONS: LifeDataActions = {
  updateData: async () => DEFAULT_DATA,
  refresh: async () => DEFAULT_DATA,
  resetAllData: async () => {},
};

// ── Section 2: Selective External Store (Per-Domain Listeners) ──────────────
export class LifeDataStore {
  private snapshot: AppData = DEFAULT_DATA;
  private actions: LifeDataActions = NOOP_ACTIONS;
  private domainListeners = new Map<keyof AppData, Set<() => void>>();
  private anyListeners = new Set<() => void>();

  getSnapshot = (): AppData => this.snapshot;

  getDomain = <K extends keyof AppData>(key: K): AppData[K] => this.snapshot[key];

  getActions = (): LifeDataActions => this.actions;

  setActions(nextActions: LifeDataActions): void {
    this.actions = nextActions;
  }

  /**
   * Commit a new AppData snapshot and notify ONLY listeners whose subscribed domain
   * reference actually changed (via Object.is). Unchanged domains stay 100% idle.
   */
  setSnapshot(next: AppData): void {
    const prev = this.snapshot;
    if (Object.is(prev, next)) return;
    this.snapshot = next;

    const changedListeners = new Set<() => void>();
    for (const [domainKey, listeners] of this.domainListeners.entries()) {
      if (!Object.is(prev[domainKey], next[domainKey])) {
        listeners.forEach((cb) => changedListeners.add(cb));
      }
    }

    changedListeners.forEach((cb) => cb());
    this.anyListeners.forEach((cb) => cb());
  }

  subscribeDomain = (key: keyof AppData, listener: () => void): (() => void) => {
    let set = this.domainListeners.get(key);
    if (!set) {
      set = new Set();
      this.domainListeners.set(key, set);
    }
    set.add(listener);
    return () => {
      const target = this.domainListeners.get(key);
      if (!target) return;
      target.delete(listener);
      if (target.size === 0) {
        this.domainListeners.delete(key);
      }
    };
  };

  subscribeAny = (listener: () => void): (() => void) => {
    this.anyListeners.add(listener);
    return () => {
      this.anyListeners.delete(listener);
    };
  };
}

// ── Section 3: React Context Anchor ─────────────────────────────────────────
export const LifeDataStoreContext = createContext<LifeDataStore | null>(null);

