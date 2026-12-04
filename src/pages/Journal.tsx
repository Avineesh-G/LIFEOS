import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { format, addDays, subDays, startOfWeek, endOfWeek, eachDayOfInterval, parseISO } from 'date-fns';
import type { AppData, JournalEntry, Task } from '../types';
import {
  LargeTitleHeader,
  Segmented,
  Badge,
  CaretLeft,
  CaretRight,
  CalendarBlank,
  CheckCircle,
  SunHorizon,
  MoonStars,
  BookBookmark,
} from '../ui';
import { triggerHaptic } from '../utils/haptics';
import {
  getDailyOutputSummary,
  calculateJournalStreak,
  getRolloverCandidates,
  getTomorrowDateStr,
  resolveEntryForDate,
} from '../utils/journalHelpers';
import { hasJournalContent, type JournalTab } from '../features/journal/journalConstants';
import JournalMorningTab from '../features/journal/components/JournalMorningTab';
import JournalNightTab from '../features/journal/components/JournalNightTab';
import JournalTimelineTab from '../features/journal/components/JournalTimelineTab';
import JournalCalendarJumpSheet from '../features/journal/sheets/JournalCalendarJumpSheet';

interface JournalProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

export default function Journal({ data, updateData }: JournalProps) {
  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [activeTab, setActiveTab] = useState<JournalTab>(() =>
    new Date().getHours() >= 16 ? 'night' : 'morning'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [calendarSheetOpen, setCalendarSheetOpen] = useState(false);
  const [hasOpenedCalendarSheet, setHasOpenedCalendarSheet] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  // ── Section 1: Buffered Draft State (Zero Keystroke Re-Upload) ───────────
  const [draft, setDraft] = useState<JournalEntry>(() =>
    resolveEntryForDate(data.journalEntries, data.reviews, todayStr)
  );
  const [isDirty, setIsDirty] = useState(false);
  const draftRef = useRef(draft);
  const isDirtyRef = useRef(isDirty);
  draftRef.current = draft;
  isDirtyRef.current = isDirty;

  useEffect(() => {
    if (!isDirtyRef.current) {
      setDraft(resolveEntryForDate(data.journalEntries, data.reviews, selectedDate));
    }
  }, [selectedDate, data.journalEntries, data.reviews]);

  const updateDraft = useCallback((updater: (prev: JournalEntry) => JournalEntry) => {
    setIsDirty(true);
    setDraft((prev) => updater(prev));
  }, []);

  const showToast = useCallback((msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // ── Section 2: Date Switching, Rollover & Persistence ─────────────────────
  const loggedDatesSet = useMemo(() => {
    const set = new Set<string>();
    (data.journalEntries || []).forEach((e) => {
      if (e.date && hasJournalContent(e)) set.add(e.date);
    });
    (data.reviews || []).forEach((r) => {
      if (r.date) set.add(r.date);
    });
    return set;
  }, [data.journalEntries, data.reviews]);

  const persistEntryObject = useCallback(
    async (entryToSave: JournalEntry) => {
      const nowIso = new Date().toISOString();
      const cleanedWins = (entryToSave.wins || []).map((w) => w.trim()).filter(Boolean);
      const updatedEntry: JournalEntry = {
        ...entryToSave,
        id: entryToSave.id || `journal_${entryToSave.date}`,
        wins: cleanedWins,
        updatedAt: nowIso,
      };
      const existingList = data.journalEntries || [];
      const idx = existingList.findIndex((e) => e.date === updatedEntry.date);
      const nextList =
        idx >= 0 ? existingList.map((e, i) => (i === idx ? updatedEntry : e)) : [updatedEntry, ...existingList];

      await updateData({ journalEntries: nextList });
      return updatedEntry;
    },
    [data.journalEntries, updateData]
  );

  const switchToDate = useCallback(
    async (nextDate: string, targetTab?: JournalTab) => {
      if (nextDate === selectedDate && !targetTab) return;
      triggerHaptic('selection');

      if (isDirtyRef.current) {
        const snapshot = draftRef.current;
        if (hasJournalContent(snapshot)) await persistEntryObject(snapshot);
        setIsDirty(false);
        isDirtyRef.current = false;
      }

      setSelectedDate(nextDate);
      setDraft(resolveEntryForDate(data.journalEntries, data.reviews, nextDate));
      try {
        setCalendarMonth(parseISO(nextDate));
      } catch {}
      if (targetTab) setActiveTab(targetTab);
    },
    [selectedDate, persistEntryObject, data.journalEntries, data.reviews]
  );

  const selectedDateObj = useMemo(() => {
    try {
      return parseISO(selectedDate);
    } catch {
      return new Date();
    }
  }, [selectedDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(selectedDateObj, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end: endOfWeek(selectedDateObj, { weekStartsOn: 1 }) });
  }, [selectedDateObj]);

  const streak = useMemo(
    () => calculateJournalStreak(data.journalEntries, data.reviews),
    [data.journalEntries, data.reviews]
  );

  const dailySummary = useMemo(() => getDailyOutputSummary(data, selectedDate), [data, selectedDate]);

  const pendingTasksForDate = useMemo(
    () => (data.tasks || []).filter((t) => !t.completed && t.date <= selectedDate),
    [data.tasks, selectedDate]
  );

  const rolloverCandidates = useMemo(
    () => getRolloverCandidates(data.tasks, selectedDate),
    [data.tasks, selectedDate]
  );

  const timelineItems = useMemo(() => {
    const map = new Map<string, JournalEntry>();
    (data.reviews || []).forEach((r) => {
      if (r.date) map.set(r.date, resolveEntryForDate([], [r], r.date));
    });
    (data.journalEntries || []).forEach((e) => {
      if (e.date && hasJournalContent(e)) map.set(e.date, e);
    });
    const list = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (item) =>
        item.date.includes(q) ||
        (item.morningFocusTheme || '').toLowerCase().includes(q) ||
        (item.morningNote || '').toLowerCase().includes(q) ||
        (item.gratitude || '').toLowerCase().includes(q) ||
        (item.improve || '').toLowerCase().includes(q) ||
        (item.brainDump || '').toLowerCase().includes(q) ||
        (item.wins || []).some((w) => w.toLowerCase().includes(q))
    );
  }, [data.journalEntries, data.reviews, searchQuery]);

  const handleSaveEntry = useCallback(
    async (customBanner?: string) => {
      triggerHaptic('success');
      const saved = await persistEntryObject(draftRef.current);
      setDraft({
        ...saved,
        wins: saved.wins && saved.wins.length > 0 ? saved.wins : ['', '', ''],
      });
      setIsDirty(false);
      isDirtyRef.current = false;
      showToast(customBanner || (activeTab === 'morning' ? 'Morning reset saved' : 'Night reflection saved'));
    },
    [persistEntryObject, showToast, activeTab]
  );

  const togglePriorityTask = useCallback(
    (taskId: string) => {
      triggerHaptic('selection');
      updateDraft((prev) => {
        const current = prev.morningPriorityTaskIds || [];
        if (current.includes(taskId)) {
          return { ...prev, morningPriorityTaskIds: current.filter((id) => id !== taskId) };
        }
        if (current.length >= 3) {
          return { ...prev, morningPriorityTaskIds: [...current.slice(1), taskId] };
        }
        return { ...prev, morningPriorityTaskIds: [...current, taskId] };
      });
    },
    [updateDraft]
  );

  const handleAddQuickPriorityTask = useCallback(
    async (trimmed: string) => {
      triggerHaptic('light');
      const newTask: Task = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: trimmed,
        completed: false,
        date: selectedDate,
      };
      const nextPriorityIds = [...(draftRef.current.morningPriorityTaskIds || []).slice(-2), newTask.id];
      updateDraft((prev) => ({ ...prev, morningPriorityTaskIds: nextPriorityIds }));
      await updateData({ tasks: [newTask, ...(data.tasks || [])] });
      showToast('Added priority task');
    },
    [selectedDate, updateDraft, updateData, data.tasks, showToast]
  );

  const handleAddExtractedTasks = useCallback(
    async (newTasks: Task[], tomorrowStr: string) => {
      await updateData({ tasks: [...newTasks, ...(data.tasks || [])] });
      showToast(`Added ${newTasks.length} extracted task(s) for ${tomorrowStr}`);
    },
    [updateData, data.tasks, showToast]
  );

  const handleRolloverUnfinishedTasks = useCallback(async () => {
    if (rolloverCandidates.length === 0) return;
    triggerHaptic('success');
    const tomorrowStr = getTomorrowDateStr(selectedDate);
    const candidateIds = new Set(rolloverCandidates.map((t) => t.id));
    const nextTasks = (data.tasks || []).map((t) =>
      candidateIds.has(t.id) ? { ...t, date: tomorrowStr } : t
    );

    const nowIso = new Date().toISOString();
    const updatedEntry: JournalEntry = {
      ...draftRef.current,
      id: draftRef.current.id || `journal_${selectedDate}`,
      date: selectedDate,
      rolledOverAt: nowIso,
      updatedAt: nowIso,
    };
    const existingList = data.journalEntries || [];
    const idx = existingList.findIndex((e) => e.date === selectedDate);
    const nextEntries =
      idx >= 0 ? existingList.map((e, i) => (i === idx ? updatedEntry : e)) : [updatedEntry, ...existingList];

    setDraft(updatedEntry);
    setIsDirty(false);
    isDirtyRef.current = false;
    await updateData({ tasks: nextTasks, journalEntries: nextEntries });
    showToast(`Moved ${rolloverCandidates.length} unfinished task(s) to ${tomorrowStr}`);
  }, [rolloverCandidates, selectedDate, data.tasks, data.journalEntries, updateData, showToast]);

  const winsList = useMemo(() => [0, 1, 2].map((i) => (draft.wins && draft.wins[i]) || ''), [draft.wins]);
  const accentText = 'var(--app-accent-text, #E28BA4)';

  // ── Section 3: Interface Layout & Lazy Tabs/Sheets ────────────────────────
  return (
    <div className="w-full text-white">
      <LargeTitleHeader
        title="Daily Journal"
        subtitle={
          activeTab === 'timeline'
            ? `${timelineItems.length} logged reflections`
            : format(selectedDateObj, 'EEE, d MMM yyyy')
        }
        actions={<Badge count={`${streak}d`} label="Streak" />}
      />

      <div className="flex flex-col gap-3.5 pb-2">
        <Segmented
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'morning', label: 'Morning', icon: <SunHorizon size={15} weight="duotone" /> },
            { value: 'night', label: 'Night', icon: <MoonStars size={15} weight="duotone" /> },
            { value: 'timeline', label: 'Timeline', icon: <BookBookmark size={15} weight="duotone" /> },
          ]}
        />

        {activeTab !== 'timeline' && (
          <section className="p-3.5 rounded-[24px] liquid-glass space-y-3 select-none">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setCalendarMonth(selectedDateObj);
                    setHasOpenedCalendarSheet(true);
                    setCalendarSheetOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-white hover:opacity-85 transition-opacity"
                >
                  <CalendarBlank size={16} weight="duotone" style={{ color: accentText }} />
                  <span>{format(selectedDateObj, 'MMMM yyyy')}</span>
                </button>
                {selectedDate !== todayStr && (
                  <button
                    type="button"
                    onClick={() => void switchToDate(todayStr)}
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] transition-colors"
                    style={{ color: accentText }}
                  >
                    Today
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {isDirty && (
                  <span className="text-[11px] font-medium text-[rgba(240,240,245,0.55)] mr-1">Unsaved</span>
                )}
                <button
                  type="button"
                  onClick={() => void switchToDate(format(subDays(selectedDateObj, 7), 'yyyy-MM-dd'))}
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-white/[0.06] text-white hover:bg-white/[0.12] transition-colors"
                  aria-label="Previous week"
                >
                  <CaretLeft size={14} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() => void switchToDate(format(addDays(selectedDateObj, 7), 'yyyy-MM-dd'))}
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-white/[0.06] text-white hover:bg-white/[0.12] transition-colors"
                  aria-label="Next week"
                >
                  <CaretRight size={14} weight="bold" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {weekDays.map((dayDate) => {
                const dateKey = format(dayDate, 'yyyy-MM-dd');
                const isSelected = dateKey === selectedDate;
                const isTodayCell = dateKey === todayStr;
                const hasEntry = loggedDatesSet.has(dateKey);

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => void switchToDate(dateKey)}
                    className={`py-2 rounded-[16px] flex flex-col items-center justify-center gap-1 transition-colors ${
                      isSelected
                        ? 'droplet-active'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] text-[rgba(240,240,245,0.72)]'
                    }`}
                  >
                    <span
                      className="text-[10px] font-semibold uppercase tracking-wide"
                      style={{
                        color: isSelected
                          ? accentText
                          : isTodayCell
                          ? '#FFFFFF'
                          : 'rgba(235, 235, 245, 0.5)',
                      }}
                    >
                      {format(dayDate, 'EEE').slice(0, 2)}
                    </span>
                    <span
                      className={`text-[15px] leading-none font-bold tabular-nums ${
                        isSelected || isTodayCell ? 'text-white' : 'text-[rgba(240,240,245,0.85)]'
                      }`}
                    >
                      {format(dayDate, 'd')}
                    </span>
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        backgroundColor: hasEntry
                          ? accentText
                          : isTodayCell
                          ? 'rgba(255, 255, 255, 0.35)'
                          : 'transparent',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {feedbackBanner && (
          <div
            className="px-4 py-2.5 rounded-2xl glass-surface flex items-center gap-2 text-xs font-semibold"
            style={{ color: accentText }}
          >
            <CheckCircle size={16} weight="fill" />
            <span className="text-white">{feedbackBanner}</span>
          </div>
        )}

        {activeTab === 'morning' && (
          <JournalMorningTab
            selectedDate={selectedDate}
            draft={draft}
            pendingTasksForDate={pendingTasksForDate}
            accentText={accentText}
            onUpdateDraft={updateDraft}
            onTogglePriorityTask={togglePriorityTask}
            onAddQuickPriorityTask={handleAddQuickPriorityTask}
            onSaveMorning={() => handleSaveEntry('Morning reset saved')}
          />
        )}

        {activeTab === 'night' && (
          <JournalNightTab
            selectedDate={selectedDate}
            draft={draft}
            winsList={winsList}
            dailySummary={dailySummary}
            rolloverCount={rolloverCandidates.length}
            accentText={accentText}
            onUpdateDraft={updateDraft}
            onAddExtractedTasks={handleAddExtractedTasks}
            onRolloverUnfinished={handleRolloverUnfinishedTasks}
            onSaveNight={() => handleSaveEntry('Night reflection saved')}
          />
        )}

        {activeTab === 'timeline' && (
          <JournalTimelineTab
            allEntries={data.journalEntries || []}
            timelineItems={timelineItems}
            searchQuery={searchQuery}
            accentText={accentText}
            onSearchChange={setSearchQuery}
            onSelectEntry={(date, mode) => void switchToDate(date, mode)}
          />
        )}
      </div>

      {hasOpenedCalendarSheet && (
        <JournalCalendarJumpSheet
          isOpen={calendarSheetOpen}
          onClose={() => setCalendarSheetOpen(false)}
          calendarMonth={calendarMonth}
          onChangeMonth={setCalendarMonth}
          selectedDate={selectedDate}
          todayStr={todayStr}
          loggedDatesSet={loggedDatesSet}
          accentText={accentText}
          onJumpToDate={(d) => void switchToDate(d)}
        />
      )}
    </div>
  );
}
