export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 104,
  versionName: '4.6.5',
  releaseDate: '2026-12-05',
  apkSize: '8.50 MB',
  releaseNotes: "LifeOS v4.6.5 (4.6.5 · Build 104):\n• Automated Monthly Analytics Email & PDF Reports: Automatically compiles previous-month Gym, Nutrition, Diet, To-Do Lists, Laundry, and Next-Month Recommendations into {Username} ({Month} analytics).pdf with Google Sans Flex typography and delivers to your Gmail inbox on the 1st of each month.\n• Account Metadata Sync & Settings Control: Syncs verified Google account timezone/email preferences securely per UID with a dedicated Monthly Analytics Email toggle inside Settings.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
