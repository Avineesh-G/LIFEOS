import React, { useState } from 'react';
import type { JournalEntry, Task } from '../../../types';
import {
  Button,
  TextField,
  CheckCircle,
  CircleIcon,
  Lightning,
  Plus,
} from '../../../ui';
import { triggerHaptic } from '../../../utils/haptics';
import { ENERGY_LEVELS } from '../journalConstants';

// ── Section 1: Morning Reset Reflection View ────────────────────────────────
export interface JournalMorningTabProps {
  selectedDate: string;
  draft: JournalEntry;
  pendingTasksForDate: Task[];
  accentText: string;
  onUpdateDraft: (updater: (prev: JournalEntry) => JournalEntry) => void;
  onTogglePriorityTask: (taskId: string) => void;
  onAddQuickPriorityTask: (text: string) => Promise<void>;
  onSaveMorning: () => Promise<void>;
}

export const JournalMorningTab = React.memo(function JournalMorningTab({
  selectedDate,
  draft,
  pendingTasksForDate,
  accentText,
  onUpdateDraft,
  onTogglePriorityTask,
  onAddQuickPriorityTask,
  onSaveMorning,
}: JournalMorningTabProps) {
  const [quickTaskText, setQuickTaskText] = useState('');

  const handleAddQuick = async () => {
    const trimmed = quickTaskText.trim();
    if (!trimmed) return;
    setQuickTaskText('');
    await onAddQuickPriorityTask(trimmed);
  };

  return (
    <div className="space-y-3.5">
      <section className="p-4 rounded-[24px] glow-card space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-section-header">Morning Energy</span>
          {draft.morningEnergy && (
            <span className="text-badge" style={{ color: accentText }}>
              {ENERGY_LEVELS.find((l) => l.value === draft.morningEnergy)?.label}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {ENERGY_LEVELS.map((lvl) => {
            const selected = draft.morningEnergy === lvl.value;
            return (
              <button
                key={lvl.value}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onUpdateDraft((prev) => ({ ...prev, morningEnergy: lvl.value }));
                }}
                className={`py-2.5 px-1 rounded-[16px] flex flex-col items-center gap-1 transition-colors ${
                  selected ? 'droplet-active' : 'bg-white/[0.04] text-[rgba(240,240,245,0.68)] hover:text-white'
                }`}
                style={selected ? { color: accentText } : undefined}
              >
                <Lightning size={16} weight={selected ? 'fill' : 'duotone'} />
                <span className="text-[11px] font-semibold">{lvl.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="p-4 rounded-[24px] glow-card space-y-2.5">
        <TextField
          label="Main Focus Theme"
          placeholder="What single outcome makes this day a win?"
          value={draft.morningFocusTheme || ''}
          onChange={(e) => onUpdateDraft((prev) => ({ ...prev, morningFocusTheme: e.target.value }))}
          onClear={() => onUpdateDraft((prev) => ({ ...prev, morningFocusTheme: '' }))}
        />
      </section>

      <section className="p-4 rounded-[24px] glow-card space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-section-header">Top 3 Priorities</span>
          <span className="text-sub tabular-nums">
            {(draft.morningPriorityTaskIds || []).length}/3 selected
          </span>
        </div>

        <div className="flex gap-2">
          <TextField
            placeholder="Add a quick priority task..."
            value={quickTaskText}
            onChange={(e) => setQuickTaskText(e.target.value)}
            onClear={() => setQuickTaskText('')}
          />
          <Button variant="glass" icon={<Plus size={16} weight="bold" />} onClick={handleAddQuick}>
            Add
          </Button>
        </div>

        {pendingTasksForDate.length === 0 ? (
          <p className="text-sub py-1">No pending tasks scheduled for {selectedDate}.</p>
        ) : (
          <div className="space-y-1.5">
            {pendingTasksForDate.slice(0, 8).map((task) => {
              const isPicked = (draft.morningPriorityTaskIds || []).includes(task.id);
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onTogglePriorityTask(task.id)}
                  className={`w-full px-3.5 py-2.5 rounded-[16px] flex items-center gap-3 text-left transition-colors ${
                    isPicked ? 'droplet-active' : 'bg-white/[0.04] text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <span style={{ color: isPicked ? accentText : 'rgba(240,240,245,0.45)' }}>
                    {isPicked ? <CheckCircle size={18} weight="fill" /> : <CircleIcon size={18} weight="regular" />}
                  </span>
                  <span className="text-sm font-medium text-white truncate flex-1">{task.text}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="p-4 rounded-[24px] glow-card space-y-2">
        <label className="text-section-header block">Morning Intention</label>
        <textarea
          value={draft.morningNote || ''}
          onChange={(e) => onUpdateDraft((prev) => ({ ...prev, morningNote: e.target.value }))}
          rows={3}
          placeholder="Clear your mind before the day starts..."
          className="w-full rounded-[16px] bg-[#222228] px-3.5 py-2.5 text-body text-white placeholder-[rgba(235,235,245,0.34)] focus:outline-none resize-none"
        />
      </section>

      <Button
        variant="prominent"
        size="lg"
        className="w-full"
        icon={<CheckCircle size={18} weight="fill" />}
        onClick={onSaveMorning}
      >
        Save Morning Reset
      </Button>
    </div>
  );
});

export default JournalMorningTab;

