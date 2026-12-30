export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 119,
  versionName: '4.6.20',
  releaseDate: '2026-12-30',
  apkSize: '12.52 MB',
  apkSizeBytes: 12517459,
  releaseNotes:
    'LifeOS v4.6.20 (4.6.20 · Build 119):\n• MoreHubSheet Performance Overhaul: Memoized MoreHubSheet, removed nested scroll-snap stalls, swapped heavy shadowed carousel/recent cards for lightweight flat surfaces, eliminated route prefetch stalls on touch scroll drags, added layout/paint containment to section groups, and hardened the update details modal with solid #101014 backing.\n• Global Scrollbar Removal: Completely hid all vertical and horizontal scrollbars across both Web CSS (html, body, *, .custom-table-scrollbar, Sheet) and native Android WebView (setVerticalScrollBarEnabled/setHorizontalScrollBarEnabled/setScrollbarFadingEnabled = false).',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
