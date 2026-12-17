export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 116,
  versionName: '4.6.17',
  releaseDate: '2026-12-17',
  apkSize: '11.93 MB',
  apkSizeBytes: 12513425,
  releaseNotes:
    'LifeOS v4.6.17 (4.6.17 · Build 116):\n• Natural Unit Scaling (0.5× to 3×): Every mess & custom food item now scales calories, protein, carbs, and fats by real serving units (e.g., 1 scoop vs 2 scoops Butter = 108 → 216 kcal), decomposing lumped Bread+Butter+Jam and Tea/Coffee/Milk items cleanly.\n• Exact Mess Serving Schedule & Weekday Sync: Updated Breakfast (7:30–9:10 AM), Lunch (12:30–2:00 PM), Snacks (4:00–6:00 PM), Dinner (7:15–9:00 PM), and Night Canteen (10:30 PM–12:30 AM) windows with live countdown badges, weekday menu alignment, and recalibrated calories across 3,800+ entries.\n• Mobile-First Nutrition Redesign: Added Live Order vs All Day view, Yesterday/Today/Tomorrow switcher, instant 0.5×–3× quantity multipliers, and compositor-only zero-lag interactions.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
