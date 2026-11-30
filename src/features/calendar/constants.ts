import type { CalendarCategory } from '../../types';

// ── Section 1: Calendar Category & Timeline Constants ───────────────────────
export const CALENDAR_CATEGORIES: {
  key: CalendarCategory;
  label: string;
  color: string;
}[] = [
  { key: 'general', label: 'General', color: '#5E5CE6' },
  { key: 'study', label: 'Study & Exams', color: '#0A84FF' },
  { key: 'gym', label: 'Gym & Fitness', color: '#30D158' },
  { key: 'work', label: 'Work & Projects', color: '#BF5AF2' },
  { key: 'meeting', label: 'Meetings', color: '#FF9F0A' },
  { key: 'personal', label: 'Personal', color: '#64D2FF' },
  { key: 'outing', label: 'Outings', color: '#40C8E0' },
];

export const NOTIFICATION_LEAD_OPTIONS = [
  { value: 0, label: 'At time of event' },
  { value: 15, label: '15 minutes before' },
  { value: 20, label: '20 minutes before (LifeOS Default)' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
  { value: -1, label: 'None (Off)' },
];

export const TIMELINE_HOURS = Array.from({ length: 17 }, (_, i) => i + 7);

