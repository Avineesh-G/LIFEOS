export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 117,
  versionName: '4.6.18',
  releaseDate: '2026-12-27',
  apkSize: '12.51 MB',
  apkSizeBytes: 12514608,
  releaseNotes:
    'LifeOS v4.6.18 (4.6.18 · Build 117):\n• JioHotstar-Style Curved Navigation Bar: Full-width edge-to-edge OLED dock with a seamless luminous breathing curve, active-tab clipped radial spotlight aligned precisely behind each icon, module-tinted icons, refined profile/More avatar ring, and the floating animated Ask Luna pill.\n• Gesture & 3-Button Android Compatibility: Native WindowInsets bridge now detects gesture, 2-button, and 3-button modes, pushes 4-sided + landscape cutouts and separate IME insets, disables OEM bar contrast scrims (API 29+), and re-injects insets on reload/config change via canonical --safe-* / --dock-* tokens.\n• Update Loop & Performance Fixes: Fixed InAppUpdateModal re-opening repeatedly by enforcing per-session guard, 24h per-version snooze, and native version comparison; replaced layout-thrashing height animation in HomeCalendarSync with compositor-only scaleY + opacity.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
