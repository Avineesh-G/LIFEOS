export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 112,
  versionName: '4.6.13',
  releaseDate: '2026-12-11',
  apkSize: '11.90 MB',
  apkSizeBytes: 12475883,
  releaseNotes:
    'LifeOS v4.6.13 (4.6.13 · Build 112):\n• Ergonomic Widget Scale & Crisp Icons: Rebuilt all 5 Android Home Screen Widgets with exact physical DPI rendering (`displayMetrics.densityDpi`), larger 15dp–19dp icons in 30dp–36dp squircles, 58dp–60dp circular hero rings, and sharp 10.6sp–23sp Google Sans Flex typography.\n• Zero Stretch Distortion on Resize: Separated pure geometric 7-day momentum tracks and 3-node laundry steppers from text labels so fonts never deform or bloat when enlarged.\n• Responsive Enlarged Tiers (`4×1` to `4×4`): Resizing Bento/Command Center unlocks a 2nd pending task and live Laundry strip; enlarging Nutrition & Mess unlocks up to 5 time-window dishes and remaining macros; enlarging Laundry unlocks 6 garment categories and batch notes.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
