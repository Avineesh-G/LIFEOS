export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 111,
  versionName: '4.6.12',
  releaseDate: '2026-12-11',
  apkSize: '11.89 MB',
  apkSizeBytes: 12467534,
  releaseNotes:
    'LifeOS v4.6.12 (4.6.12 · Build 111):\n• 5-Widget Obsidian Bento Suite: Added time-window Nutrition & Mess (only Breakfast/Lunch/Snacks/Dinner for the current clock time), Laundry Cycle (11:30 AM/5:30 PM dhobi checks + 3-stage bag stepper), 4×1 Quick Strip, and upgraded 4×2 Bento & 4×3 Command Center widgets using Google Sans Flex and Interface Colors.\n• Cross-Domain Automations & Finance: Post-Workout Nutrition Boost, Free Timetable Study Windows → Focus, Shopping → Spending sync, Fixed Bills vs. Discretionary Spend (INR default & USD), Exam Countdown pacing, and Ctrl+K Quick Capture & Weekly Balance Radar.\n• Offline AI Memory & Hybrid Search: Sample-gated Personal Pattern Insights, Luna Saved Memory viewer in Settings & Luna AI, BM25 + 1-typo fuzzy local search, repaired Android app shortcuts, and zero-border Liquid Glass polish.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
