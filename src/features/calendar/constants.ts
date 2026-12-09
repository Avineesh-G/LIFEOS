import type { CalendarCategory } from '../../types';

// ── Section 1: Calendar Category & Timeline Constants ───────────────────────
export const CALENDAR_CATEGORIES: {
  key: CalendarCategory;
  label: string;
  color: string;
}[] = [
  { key: 'general', label: 'General', color: '#818CF8' },
  { key: 'study', label: 'Study & Exams', color: '#A5B4FC' },
  { key: 'gym', label: 'Gym & Fitness', color: '#FFA94D' },
  { key: 'work', label: 'Work & Projects', color: '#2DD4BF' },
  { key: 'meeting', label: 'Meetings', color: '#38BDF8' },
  { key: 'personal', label: 'Personal', color: '#F472B6' },
  { key: 'outing', label: 'Outings', color: '#FB7185' },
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

