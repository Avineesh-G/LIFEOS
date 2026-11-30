import type { JournalEntry } from '../../types';

// ── Section 1: Journal Rating & Mood Scales ─────────────────────────────────
export type JournalTab = 'morning' | 'night' | 'timeline';

export const ENERGY_LEVELS: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: 'Drained' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Steady' },
  { value: 4, label: 'Sharp' },
  { value: 5, label: 'Peak' },
];

export const MOOD_LEVELS: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: 'Rough' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Calm' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
];

export function hasJournalContent(entry?: JournalEntry): boolean {
  if (!entry) return false;
  return Boolean(
    entry.morningEnergy ||
      entry.nightMood ||
      entry.morningFocusTheme?.trim() ||
      entry.morningNote?.trim() ||
      entry.gratitude?.trim() ||
      entry.improve?.trim() ||
      entry.brainDump?.trim() ||
      (entry.morningPriorityTaskIds && entry.morningPriorityTaskIds.length > 0) ||
      (entry.wins && entry.wins.some((w) => w.trim().length > 0))
  );
}

