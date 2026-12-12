export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 113,
  versionName: '4.6.14',
  releaseDate: '2026-12-12',
  apkSize: '11.93 MB',
  apkSizeBytes: 12505009,
  releaseNotes:
    'LifeOS v4.6.14 (4.6.14 · Build 113):\n• Full In-App Gym Video Library (81 Studio MP4s): Stream crystal-clear 720×900 (4:5 mobile portrait) start-to-end exercise demonstrations from the backend with zero APK bloat, offline playback cache, and How to Do It + How to Proceed guides.\n• AI Studio Lower-Body Videos & Split Precision: Added dark-studio AI videos for Bodyweight Squat, Split Squat, and Glute Bridge plus Mountain Climbers, Forearm Plank, Side Plank, High Knees, Box Jump, Speed Skaters, Groiners, and Frog Thrust, fixing split switching and catalog mapping across Push, Pull, Legs, Lower, Core, Shoulders, Arms, and Cardio.\n• Deterministic AI Coach & 3 × 30 / Minutes → Seconds Standardization: Made AI Coach 100% consistent across repeat runs, standardized rep defaults cleanly to 3 sets × 30 with automatic repair of corrupted rep numbers, added Cardio minutes-to-seconds input/timers, refined Liquid Glass Save/Delete alerts, and decluttered Gym & Home cards.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
