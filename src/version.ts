export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 110,
  versionName: '4.6.11',
  releaseDate: '2026-12-10',
  apkSize: '8.51 MB',
  releaseNotes:
    'LifeOS v4.6.11 (4.6.11 · Build 110):\n• Luna Auto Smart Speed & Instant Responses: Routes greetings, lookups, and standard queries fast-first via GPT-OSS 20B with compact intent-scoped prompts (~90% fewer tokens on conversational turns) and 0ms non-blocking model resolution.\n• Zero-Stall Failover & TTFT Watchdog: Dual first-token/stream watchdogs fail over cleanly between 20B and 120B on rate limits or stalls without multi-attempt delays, plus safe URL sanitization preserving coding identifiers.\n• Smooth Streaming UI & Async Modal Persistence: Coalesced stream updates across Luna AI and Ask LifeOS, memoized document RAG chunking, async IndexedDB chat saving, and 1-tap Retry/Fast recovery controls.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
