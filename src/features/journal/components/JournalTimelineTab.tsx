import React, { useState } from 'react';
import type { JournalEntry } from '../../../types';
import {
  GroupedList,
  ListRow,
  Button,
  SearchPill,
  EmptyState,
  BookBookmark,
  Brain,
  SpinnerGap,
} from '../../../ui';
import { triggerHaptic } from '../../../utils/haptics';
import { synthesizeWeeklyJournal } from '../../../services/newInterfaceAiService';
import { MOOD_LEVELS, type JournalTab } from '../journalConstants';

// ── Section 1: Past Reflections Timeline & AI Pulse ─────────────────────────
export interface JournalTimelineTabProps {
  allEntries: JournalEntry[];
  timelineItems: JournalEntry[];
  searchQuery: string;
  accentText: string;
  onSearchChange: (q: string) => void;
  onSelectEntry: (date: string, targetMode: JournalTab) => void;
}

export default function JournalTimelineTab({
  allEntries,
  timelineItems,
  searchQuery,
  accentText,
  onSearchChange,
  onSelectEntry,
}: JournalTimelineTabProps) {
  const [aiJournalLoading, setAiJournalLoading] = useState(false);
  const [weeklyPulse, setWeeklyPulse] = useState<{ observations: string[]; tomorrowCue: string } | null>(null);
  const [aiJournalError, setAiJournalError] = useState<string | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <SearchPill
            value={searchQuery}
            onChange={onSearchChange}
            placeholder="Search wins, focus themes, notes..."
          />
        </div>
        {timelineItems.length > 0 && (
          <Button
            variant="glass"
            size="sm"
            disabled={aiJournalLoading}
            icon={aiJournalLoading ? <SpinnerGap size={14} className="animate-spin" /> : <Brain size={14} weight="duotone" />}
            onClick={async () => {
              triggerHaptic('selection');
              setAiJournalLoading(true);
              setAiJournalError(null);
              try {
                const pulse = await synthesizeWeeklyJournal(allEntries);
                setWeeklyPulse(pulse);
              } catch (err: any) {
                setAiJournalError(err?.message || 'Could not summarize reflections.');
              } finally {
                setAiJournalLoading(false);
              }
            }}
          >
            Pulse
          </Button>
        )}
      </div>

      {aiJournalError && <p className="text-xs text-[var(--app-accent-text,#93C5FD)] px-1">{aiJournalError}</p>}

      {weeklyPulse && (
        <section className="p-4 rounded-[22px] liquid-glass space-y-2">
          <span className="text-section-header block">Luna Weekly Reflection Pulse</span>
          {weeklyPulse.observations.map((obs, idx) => (
            <p key={`obs_${idx}`} className="text-xs text-white leading-relaxed">
              • {obs}
            </p>
          ))}
          {weeklyPulse.tomorrowCue && (
            <p className="text-xs font-semibold pt-1" style={{ color: accentText }}>
              Adjustment: {weeklyPulse.tomorrowCue}
            </p>
          )}
        </section>
      )}

      {timelineItems.length === 0 ? (
        <EmptyState
          icon={<BookBookmark size={32} weight="duotone" />}
          title="No journal entries yet"
          description="Complete a Morning Reset or Night Wind-Down to start your timeline."
        />
      ) : (
        <GroupedList header={`PAST REFLECTIONS (${timelineItems.length})`}>
          {timelineItems.map((item, idx) => {
            const moodLabel = item.nightMood
              ? MOOD_LEVELS.find((m) => m.value === item.nightMood)?.label
              : undefined;
            const summaryLine =
              item.morningFocusTheme ||
              (item.wins && item.wins[0]) ||
              item.gratitude ||
              item.improve ||
              item.brainDump ||
              'Tap to open entry';

            return (
              <ListRow
                key={item.id || item.date}
                icon={<BookBookmark size={18} weight="duotone" />}
                title={item.date}
                subtitle={summaryLine}
                trailing={
                  moodLabel ? (
                    <span
                      className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/[0.06]"
                      style={{ color: accentText }}
                    >
                      {moodLabel}
                    </span>
                  ) : undefined
                }
                showChevron
                onClick={() => {
                  const targetMode: JournalTab = item.nightMood || item.wins?.length ? 'night' : 'morning';
                  onSelectEntry(item.date, targetMode);
                }}
                showSeparator={idx < timelineItems.length - 1}
              />
            );
          })}
        </GroupedList>
      )}
    </div>
  );
}

