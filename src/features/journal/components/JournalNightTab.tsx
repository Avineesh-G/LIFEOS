import React, { useState } from 'react';
import type { JournalEntry, Task } from '../../../types';
import {
  Button,
  Switch,
  TextField,
  CheckCircle,
  SmileySad,
  SmileyMeh,
  Smiley,
  Heart,
  ArrowCounterClockwise,
  LockKey,
  Brain,
  SpinnerGap,
} from '../../../ui';
import { triggerHaptic } from '../../../utils/haptics';
import { extractTasksFromBrainDump } from '../../../services/newInterfaceAiService';
import { getTomorrowDateStr } from '../../../utils/journalHelpers';
import { MOOD_LEVELS } from '../journalConstants';

function renderMoodIcon(val: 1 | 2 | 3 | 4 | 5) {
  if (val <= 1) return <SmileySad size={18} weight="duotone" />;
  if (val === 2) return <SmileyMeh size={18} weight="duotone" />;
  if (val === 3) return <Smiley size={18} weight="duotone" />;
  if (val === 4) return <Smiley size={18} weight="fill" />;
  return <Heart size={18} weight="fill" />;
}

// ── Section 1: Night Wind-Down Reflection View ──────────────────────────────
export interface JournalNightTabProps {
  selectedDate: string;
  draft: JournalEntry;
  winsList: string[];
  dailySummary: {
    tasksDone: number;
    tasksTotal: number;
    focusMinutes: number;
    workoutDone: boolean;
    workoutType?: string | null;
    caloriesLogged: number;
  };
  rolloverCount: number;
  accentText: string;
  onUpdateDraft: (updater: (prev: JournalEntry) => JournalEntry) => void;
  onAddExtractedTasks: (newTasks: Task[], tomorrowStr: string) => Promise<void>;
  onRolloverUnfinished: () => Promise<void>;
  onSaveNight: () => Promise<void>;
}

export const JournalNightTab = React.memo(function JournalNightTab({
  selectedDate,
  draft,
  winsList,
  dailySummary,
  rolloverCount,
  accentText,
  onUpdateDraft,
  onAddExtractedTasks,
  onRolloverUnfinished,
  onSaveNight,
}: JournalNightTabProps) {
  const [aiJournalLoading, setAiJournalLoading] = useState(false);
  const [aiJournalError, setAiJournalError] = useState<string | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-3 rounded-[20px] glow-card">
          <span className="text-sub">Tasks Done</span>
          <p className="text-lg font-bold text-white mt-0.5 tabular-nums">
            {dailySummary.tasksDone}/{dailySummary.tasksTotal}
          </p>
        </div>
        <div className="p-3 rounded-[20px] glow-card">
          <span className="text-sub">Focus Time</span>
          <p className="text-lg font-bold text-white mt-0.5 tabular-nums">{dailySummary.focusMinutes}m</p>
        </div>
        <div className="p-3 rounded-[20px] glow-card">
          <span className="text-sub">Workout</span>
          <p className="text-lg font-bold text-white mt-0.5 truncate">
            {dailySummary.workoutDone ? dailySummary.workoutType || 'Done' : 'Rest'}
          </p>
        </div>
        <div className="p-3 rounded-[20px] glow-card">
          <span className="text-sub">Nutrition</span>
          <p className="text-lg font-bold text-white mt-0.5 tabular-nums">
            {dailySummary.caloriesLogged > 0 ? `${dailySummary.caloriesLogged} kcal` : 'Not logged'}
          </p>
        </div>
      </div>

      <section className="p-4 rounded-[24px] glow-card space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-section-header">How Did This Day Feel?</span>
          {draft.nightMood && (
            <span className="text-badge" style={{ color: accentText }}>
              {MOOD_LEVELS.find((m) => m.value === draft.nightMood)?.label}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {MOOD_LEVELS.map((lvl) => {
            const selected = draft.nightMood === lvl.value;
            return (
              <button
                key={lvl.value}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onUpdateDraft((prev) => ({ ...prev, nightMood: lvl.value }));
                }}
                className={`py-2.5 px-1 rounded-[16px] flex flex-col items-center gap-1 transition-colors ${
                  selected ? 'droplet-active' : 'bg-white/[0.04] text-[rgba(240,240,245,0.68)] hover:text-white'
                }`}
                style={selected ? { color: accentText } : undefined}
              >
                {renderMoodIcon(lvl.value)}
                <span className="text-[11px] font-semibold">{lvl.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="p-4 rounded-[24px] glow-card space-y-2.5">
        <span className="text-section-header block">Day's Wins</span>
        {winsList.map((winText, idx) => (
          <TextField
            key={`win_${idx}`}
            placeholder={`Win #${idx + 1}...`}
            value={winText}
            onChange={(e) => {
              const next = [...winsList];
              next[idx] = e.target.value;
              onUpdateDraft((prev) => ({ ...prev, wins: next }));
            }}
          />
        ))}
      </section>

      <section className="p-4 rounded-[24px] glow-card space-y-3">
        <TextField
          label="Highlight / Gratitude"
          placeholder="One person or moment you appreciated"
          value={draft.gratitude || ''}
          onChange={(e) => onUpdateDraft((prev) => ({ ...prev, gratitude: e.target.value }))}
          onClear={() => onUpdateDraft((prev) => ({ ...prev, gratitude: '' }))}
        />
        <TextField
          label="Next-Day Small Adjustment"
          placeholder="One thing to improve or protect tomorrow"
          value={draft.improve || ''}
          onChange={(e) => onUpdateDraft((prev) => ({ ...prev, improve: e.target.value }))}
          onClear={() => onUpdateDraft((prev) => ({ ...prev, improve: '' }))}
        />
        <div className="space-y-1.5">
          <div className="flex items-center justify-between pl-1">
            <label className="text-label">Night Brain-Dump</label>
            {(draft.brainDump || '').trim().length > 12 && (
              <button
                type="button"
                disabled={aiJournalLoading}
                onClick={async () => {
                  triggerHaptic('selection');
                  setAiJournalLoading(true);
                  setAiJournalError(null);
                  try {
                    const extracted = await extractTasksFromBrainDump(draft.brainDump || '');
                    if (extracted.length > 0) {
                      const tomorrowStr = getTomorrowDateStr(selectedDate);
                      const newTasks: Task[] = extracted.map((text, idx) => ({
                        id: `task_${Date.now()}_${idx}`,
                        text,
                        completed: false,
                        date: tomorrowStr,
                      }));
                      await onAddExtractedTasks(newTasks, tomorrowStr);
                    }
                  } catch (err: any) {
                    setAiJournalError(err?.message || 'Could not extract tasks.');
                  } finally {
                    setAiJournalLoading(false);
                  }
                }}
                className="text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                style={{ color: accentText }}
              >
                {aiJournalLoading ? <SpinnerGap size={12} className="animate-spin" /> : <Brain size={12} weight="duotone" />}
                <span>Extract Tomorrow Tasks</span>
              </button>
            )}
          </div>
          {aiJournalError && <p className="text-xs text-[var(--app-accent-text,#93C5FD)] pl-1">{aiJournalError}</p>}
          <textarea
            value={draft.brainDump || ''}
            onChange={(e) => onUpdateDraft((prev) => ({ ...prev, brainDump: e.target.value }))}
            rows={3}
            placeholder="Unload lingering thoughts before sleeping..."
            className="w-full rounded-[16px] bg-[#222228] px-3.5 py-2.5 text-body text-white placeholder-[rgba(235,235,245,0.34)] focus:outline-none resize-none"
          />
        </div>
      </section>

      {rolloverCount > 0 && (
        <section className="p-4 rounded-[24px] liquid-glass flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">
              {rolloverCount} unfinished task{rolloverCount > 1 ? 's' : ''}
            </p>
            <p className="text-sub">Shift open tasks cleanly to the next day so tonight stays calm.</p>
          </div>
          <Button
            variant="glass"
            size="sm"
            icon={<ArrowCounterClockwise size={15} weight="bold" />}
            onClick={onRolloverUnfinished}
          >
            Roll Over
          </Button>
        </section>
      )}

      <div className="p-4 rounded-[22px] glow-card flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LockKey size={18} weight="duotone" style={{ color: accentText }} />
          <div>
            <p className="text-sm font-semibold text-white">Hide entry from Luna AI</p>
            <p className="text-sub">Keep this reflection strictly private on-device & cloud</p>
          </div>
        </div>
        <Switch
          checked={Boolean(draft.hideFromAi)}
          onChange={(checked) => onUpdateDraft((prev) => ({ ...prev, hideFromAi: checked }))}
        />
      </div>

      <Button
        variant="prominent"
        size="lg"
        className="w-full"
        icon={<CheckCircle size={18} weight="fill" />}
        onClick={onSaveNight}
      >
        Save Night Reflection
      </Button>
    </div>
  );
});

export default JournalNightTab;

