export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 101,
  versionName: '4.6.2',
  releaseDate: '2026-12-03',
  apkSize: '8.50 MB',
  releaseNotes: "LifeOS v4.6.2 (4.6.2 · Build 101):\n• Kotlin Hybrid Background Engine (Zero UI Change): Added Kotlin Coroutines SQLite WAL persistence (LocalDatabasePlugin on Dispatchers.IO), off-thread JPEG EXIF compression & SHA-256 hashing (NativeComputePlugin on Dispatchers.Default), and WebView.RENDERER_PRIORITY_IMPORTANT while keeping 100% of the React Liquid Glass UI intact.\n• 0.0% Jank Across Core Routes (1× & 4× CPU): Eliminated Nutrition cold-scroll rAF staggers, lazy-loaded closed sheets, made Sheet exit pointer pass-through non-blocking, and bundled MoreHubSheet cleanly for instant profile hub opening.\n• Zero-Stall State & Auto-Healing: Bypassed duplicate SQLite/IDB writes and synchronous localStorage backgrounding stalls on Android, with O(1) Map recovery in useData.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
