import { Capacitor, registerPlugin } from '@capacitor/core';

interface LocalDatabasePlugin {
  setItem(options: { key: string; value: string }): Promise<void>;
  getItem(options: { key: string }): Promise<{ value: string | null }>;
  removeItem(options: { key: string }): Promise<void>;
  clearPrefix(options: { prefix: string }): Promise<void>;
}

const LocalDatabase = registerPlugin<LocalDatabasePlugin>('LocalDatabase');

function canUseNativeDb(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalDatabase');
  } catch {
    return false;
  }
}

export async function setNativeDbItem<T>(key: string, value: T): Promise<boolean> {
  if (!canUseNativeDb()) return false;
  try {
    await LocalDatabase.setItem({ key, value: JSON.stringify(value) });
    return true;
  } catch {
    return false;
  }
}

export async function getNativeDbItem<T>(key: string): Promise<T | null> {
  if (!canUseNativeDb()) return null;
  try {
    const res = await LocalDatabase.getItem({ key });
    if (!res?.value) return null;
    return JSON.parse(res.value) as T;
  } catch {
    return null;
  }
}

export async function removeNativeDbItem(key: string): Promise<void> {
  if (!canUseNativeDb()) return;
  try {
    await LocalDatabase.removeItem({ key });
  } catch {
    // Fallback gracefully on older shells
  }
}

export async function clearNativeDbPrefix(prefix: string): Promise<void> {
  if (!canUseNativeDb()) return;
  try {
    await LocalDatabase.clearPrefix({ prefix });
  } catch {
    // Fallback gracefully
  }
}

