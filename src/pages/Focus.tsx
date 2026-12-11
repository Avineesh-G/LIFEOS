import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import type { AppData, StudySession, FocusMode } from '../types';
import {
  LargeTitleHeader,
  GroupedList,
  ListRow,
  Segmented,
  Button,
  Badge,
  Stepper,
  EmptyState,
  Play,
  Pause,
  Stop,
  Plus,
  Target,
  CheckCircle,
  Clock,
  Flame,
  HourglassMedium,
  NotePencil,
  Brain,
  SpinnerGap,
} from '../ui';
import { triggerHaptic } from '../utils/haptics';
import { recommendFocusBlock } from '../services/newInterfaceAiService';
import {
  showStudyTimerNotification,
  cancelStudyTimerNotification,
  scheduleFocusCompleteNotification,
  cancelFocusCompleteNotification,
} from '../utils/notifications';
import { useFocusTimer, FOCUS_PRESETS } from '../hooks/useFocusTimer';
import FocusTimerRing from '../features/focus/components/FocusTimerRing';
import FocusTargetSheet from '../features/focus/sheets/FocusTargetSheet';
import FocusNoteSheet from '../features/focus/sheets/FocusNoteSheet';
import { FocusCompleteSheet } from '../components/focus/FocusCompleteSheet';

interface FocusProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

export default function Focus({ data, updateData }: FocusProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [targetSheetOpen, setTargetSheetOpen] = useState(false);
  const [hasOpenedTarget, setHasOpenedTarget] = useState(false);
  const [noteSheetOpen, setNoteSheetOpen] = useState(false);
  const [hasOpenedNote, setHasOpenedNote] = useState(false);
  const [hasCompletedOnce, setHasCompletedOnce] = useState(false);
  const [aiPicking, setAiPicking] = useState(false);
  const [aiPickReason, setAiPickReason] = useState<string | null>(null);

  // ── Section 1: Timer Hook & Native Notification Sync ──────────────────────
  const handleTimerZero = useCallback(() => {
    triggerHaptic('success');
    cancelStudyTimerNotification().catch(() => {});
    cancelFocusCompleteNotification().catch(() => {});
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([120, 80, 120]);
      } catch {}
    }
  }, []);

  const timer = useFocusTimer({ onTimerReachedZero: handleTimerZero });
  const { state, applyExternalTarget } = timer;

  // Hydrate deep-links from Timetable, Tasks, or Command Capture without interrupting running timers
  useEffect(() => {
    const subjectParam = searchParams.get('subject');
    const durationParam = searchParams.get('duration');
    const taskIdParam = searchParams.get('taskId') || undefined;
    const projectIdParam = searchParams.get('projectId') || undefined;
    if (!subjectParam && !durationParam && !taskIdParam && !projectIdParam) return;

    const mins = durationParam ? Number(durationParam) : undefined;
    if (state.status === 'idle') {
      applyExternalTarget({
        label: subjectParam || 'Deep Work',
        minutes: Number.isFinite(mins) ? mins : undefined,
        taskId: taskIdParam,
        projectId: projectIdParam,
      });
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, applyExternalTarget, state.status]);

  useEffect(() => {
    if (state.status === 'completed') setHasCompletedOnce(true);
  }, [state.status]);

  useEffect(() => {
    if (state.status === 'running' && state.targetEndMs) {
      const secsLeft = Math.max(1, Math.round((state.targetEndMs - Date.now()) / 1000));
      showStudyTimerNotification(
        state.phase === 'break' ? 'Recovery Break' : state.targetLabel,
        secsLeft,
        state.phase === 'break' ? 'Rest & recharge' : 'Focus Studio',
        false
      ).catch(() => {});
      scheduleFocusCompleteNotification(
        state.phase === 'break' ? 'Break Complete' : `Focus Complete: ${state.targetLabel}`,
        state.targetEndMs
      ).catch(() => {});
    } else if (state.status === 'paused') {
      showStudyTimerNotification(
        state.targetLabel,
        Math.max(1, Math.round(state.pausedRemainingMs / 1000)),
        'Paused',
        true
      ).catch(() => {});
      cancelFocusCompleteNotification().catch(() => {});
    } else {
      cancelStudyTimerNotification().catch(() => {});
      cancelFocusCompleteNotification().catch(() => {});
    }
  }, [state.status, state.targetEndMs, state.phase, state.targetLabel, state.pausedRemainingMs]);

  // ── Section 2: Derived Targets & Daily Stats ──────────────────────────────
  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const todayDayShort = useMemo(() => format(new Date(), 'EEE'), []);

  const pendingTasks = useMemo(
    () => (data.tasks || []).filter((t) => !t.completed).slice(0, 15),
    [data.tasks]
  );

  const todaySubjects = useMemo(() => {
    const set = new Set<string>();
    (data.timetable || []).forEach((b) => {
      if (b.subject && (b.day?.toLowerCase().startsWith(todayDayShort.toLowerCase()) || !b.day)) {
        set.add(b.subject);
      }
    });
    if (set.size === 0) {
      (data.timetable || []).forEach((b) => {
        if (b.subject) set.add(b.subject);
      });
    }
    return Array.from(set).slice(0, 10);
  }, [data.timetable, todayDayShort]);

  const stats = useMemo(() => {
    const sessions = data.studySessions || [];
    const todayMinutes = sessions
      .filter((s) => s.date === todayStr)
      .reduce((acc, s) => acc + (Number(s.duration) || 0), 0);

    const activeDates = new Set(sessions.filter((s) => (Number(s.duration) || 0) > 0).map((s) => s.date));
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const checkDate = format(subDays(new Date(), i), 'yyyy-MM-dd');
      if (activeDates.has(checkDate)) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
    }

    const recentSessions = [...sessions]
      .sort((a, b) => (b.completedAt || b.date).localeCompare(a.completedAt || a.date))
      .slice(0, 10);

    return {
      todayMinutes,
      todayCount: sessions.filter((s) => s.date === todayStr).length,
      streak,
      recentSessions,
    };
  }, [data.studySessions, todayStr]);

  const currentPreset = useMemo(
    () => FOCUS_PRESETS.find((p) => p.mode === state.mode) || FOCUS_PRESETS[0],
    [state.mode]
  );

  // ── Section 3: Session Completion Persistence ─────────────────────────────
  const handleSaveCompletedSession = async ({
    notes,
    markTaskComplete,
    startBreakAfter,
  }: {
    notes: string;
    markTaskComplete: boolean;
    startBreakAfter: boolean;
  }) => {
    const now = new Date();
    const duration = Math.max(1, state.lastCompletedMinutes || currentPreset.focusMinutes);
    const newSession: StudySession = {
      id: `focus_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      subject: state.targetLabel || 'Open Deep Work',
      topic: currentPreset.label,
      date: format(now, 'yyyy-MM-dd'),
      startTime: state.startedAtIso || format(now, 'HH:mm'),
      duration,
      notes: notes.trim() || undefined,
      mode: state.mode as FocusMode,
      linkedTaskId: state.linkedTaskId,
      linkedProjectId: state.linkedProjectId,
      distractionsLogged: state.distractionsLogged || undefined,
      completedAt: now.toISOString(),
    };

    const nextTasks =
      markTaskComplete && state.linkedTaskId
        ? (data.tasks || []).map((t) => (t.id === state.linkedTaskId ? { ...t, completed: true } : t))
        : data.tasks;

    await updateData({
      studySessions: [newSession, ...(data.studySessions || [])],
      ...(nextTasks !== data.tasks ? { tasks: nextTasks } : {}),
    });

    if (startBreakAfter) {
      timer.startBreak(currentPreset.breakMinutes);
    } else {
      timer.resetToFocusIdle(true);
    }
  };

  const openTargetSheet = useCallback(() => {
    setHasOpenedTarget(true);
    setTargetSheetOpen(true);
  }, []);

  const openNoteSheet = useCallback(() => {
    setHasOpenedNote(true);
    setNoteSheetOpen(true);
  }, []);

  const accentText = 'var(--app-accent-text, #93C5FD)';

  return (
    <div className="pb-28 px-4 w-full max-w-2xl mx-auto">
      <LargeTitleHeader
        title="Focus Studio"
        subtitle="Timed deep work synced to Tasks & History"
        actions={<Badge count={`${stats.todayMinutes}m`} label="Today" />}
      />

      {/* ── Section 4: Hero Liquid Glass Timer Stage ─────────────────────── */}
      <section className="mt-2 p-5 rounded-[28px] liquid-glass space-y-5">
        <Segmented
          value={state.mode}
          onChange={(m) => {
            if (state.status === 'idle') timer.selectMode(m);
          }}
          options={FOCUS_PRESETS.map((p) => ({
            value: p.mode,
            label: p.shortLabel,
          }))}
        />

        <FocusTimerRing
          status={state.status}
          phase={state.phase}
          totalMs={state.totalMs}
          targetEndMs={state.targetEndMs}
          pausedRemainingMs={state.pausedRemainingMs}
          targetLabel={state.targetLabel}
          accentText={accentText}
          onOpenTargetPicker={openTargetSheet}
        />

        {state.mode === 'custom' && state.status === 'idle' && (
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-label">Custom Block Length</span>
            <Stepper
              value={state.customMinutes}
              min={5}
              max={180}
              step={5}
              unit="min"
              size="md"
              onChange={(val) => timer.setCustomDuration(val)}
            />
          </div>
        )}

        {/* Primary Timer Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {state.status === 'idle' && (
            <>
              <Button
                variant="prominent"
                size="lg"
                className="min-w-[176px]"
                icon={<Play size={18} weight="fill" />}
                onClick={() => {
                  triggerHaptic('medium');
                  timer.start();
                }}
              >
                Start Focus
              </Button>
              <Button variant="glass" size="lg" icon={<Target size={18} weight="duotone" />} onClick={openTargetSheet}>
                Link
              </Button>
              <Button
                variant="glass"
                size="lg"
                disabled={aiPicking}
                icon={aiPicking ? <SpinnerGap size={17} className="animate-spin" /> : <Brain size={17} weight="duotone" />}
                onClick={async () => {
                  triggerHaptic('selection');
                  setAiPicking(true);
                  try {
                    const rec = await recommendFocusBlock(
                      data.tasks || [],
                      data.projects || [],
                      data.studySessions || []
                    );
                    timer.selectMode(rec.minutes === 50 ? 'deep' : 'pomodoro');
                    timer.setTarget(rec.label, rec.linkedTaskId, rec.linkedProjectId);
                    setAiPickReason(rec.reason);
                  } catch (err: any) {
                    setAiPickReason(err?.message || 'Configure Groq/Gemini key in Settings to enable smart picks.');
                  } finally {
                    setAiPicking(false);
                  }
                }}
              >
                Pick
              </Button>
            </>
          )}

          {state.status === 'running' && (
            <>
              <Button
                variant="prominent"
                size="md"
                icon={<Pause size={18} weight="fill" />}
                onClick={() => {
                  triggerHaptic('light');
                  timer.pause();
                }}
              >
                Pause
              </Button>
              <Button
                variant="glass"
                size="md"
                icon={<Plus size={16} weight="bold" />}
                onClick={() => {
                  triggerHaptic('light');
                  timer.extend(5);
                }}
              >
                +5m
              </Button>
              <Button variant="glass" size="md" icon={<NotePencil size={16} weight="duotone" />} onClick={openNoteSheet}>
                Note
              </Button>
              <Button
                variant="glass"
                size="md"
                icon={<Stop size={16} weight="fill" />}
                onClick={() => {
                  triggerHaptic('medium');
                  if (state.phase === 'break') {
                    timer.resetToFocusIdle(false);
                  } else {
                    timer.finishEarly();
                  }
                }}
              >
                {state.phase === 'break' ? 'Skip Break' : 'Finish'}
              </Button>
            </>
          )}

          {state.status === 'paused' && (
            <>
              <Button
                variant="prominent"
                size="md"
                icon={<Play size={18} weight="fill" />}
                onClick={() => {
                  triggerHaptic('medium');
                  timer.start();
                }}
              >
                Resume
              </Button>
              <Button
                variant="glass"
                size="md"
                icon={<CheckCircle size={16} weight="duotone" />}
                onClick={() => {
                  triggerHaptic('success');
                  if (state.phase === 'break') {
                    timer.resetToFocusIdle(false);
                  } else {
                    timer.finishEarly();
                  }
                }}
              >
                {state.phase === 'break' ? 'End Break' : 'Save Early'}
              </Button>
              <Button
                variant="glass"
                size="md"
                onClick={() => {
                  triggerHaptic('light');
                  timer.resetToFocusIdle(false);
                }}
              >
                Reset
              </Button>
            </>
          )}
        </div>

        {state.status === 'idle' && aiPickReason && (
          <p className="text-xs text-center text-[rgba(240,240,245,0.72)] px-3">{aiPickReason}</p>
        )}
      </section>

      {/* ── Section 5: Daily Output Metrics ──────────────────────────────── */}
      <div className="grid grid-cols-3 gap-2.5 mt-4">
        <div className="p-3.5 rounded-[22px] glow-card">
          <span className="text-sub flex items-center gap-1">
            <Clock size={13} weight="duotone" style={{ color: accentText }} />
            Focused Today
          </span>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">{stats.todayMinutes}m</p>
        </div>
        <div className="p-3.5 rounded-[22px] glow-card">
          <span className="text-sub flex items-center gap-1">
            <Flame size={13} weight="duotone" style={{ color: accentText }} />
            Focus Streak
          </span>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">{stats.streak}d</p>
        </div>
        <div className="p-3.5 rounded-[22px] glow-card">
          <span className="text-sub flex items-center gap-1">
            <HourglassMedium size={13} weight="duotone" style={{ color: accentText }} />
            Sessions
          </span>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">{stats.todayCount}</p>
        </div>
      </div>

      {/* ── Section 6: Quick Focus Targets ───────────────────────────────── */}
      {(pendingTasks.length > 0 || todaySubjects.length > 0) && state.status === 'idle' && (
        <div className="mt-5 space-y-2">
          <span className="text-section-header px-2 block">Quick Anchor from Today</span>
          <div className="flex flex-wrap gap-2 px-1">
            {todaySubjects.map((subj) => {
              const active = state.targetLabel === subj && !state.linkedTaskId;
              return (
                <button
                  key={`subj_${subj}`}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    timer.setTarget(subj, undefined);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    active ? 'droplet-active' : 'glass-flat text-[rgba(240,240,245,0.75)] hover:text-white'
                  }`}
                  style={active ? { color: accentText } : undefined}
                >
                  {subj}
                </button>
              );
            })}
            {pendingTasks.slice(0, 5).map((task) => {
              const active = state.linkedTaskId === task.id;
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    timer.setTarget(task.text, task.id);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold max-w-[200px] truncate transition-colors ${
                    active ? 'droplet-active' : 'glass-flat text-[rgba(240,240,245,0.75)] hover:text-white'
                  }`}
                  style={active ? { color: accentText } : undefined}
                >
                  {task.text}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Section 7: Recent Focus Log ──────────────────────────────────── */}
      <div className="mt-6">
        {stats.recentSessions.length === 0 ? (
          <EmptyState
            icon={<HourglassMedium size={32} weight="duotone" />}
            title="No focus sessions logged yet"
            description="Pick a preset above or link a task to record your first deep work block."
          />
        ) : (
          <GroupedList header="RECENT FOCUS SESSIONS">
            {stats.recentSessions.map((session, idx) => (
              <ListRow
                key={session.id}
                icon={<HourglassMedium size={18} weight="duotone" />}
                title={session.subject || 'Deep Work'}
                subtitle={`${session.date}${session.startTime ? ` • ${session.startTime}` : ''}${
                  session.notes ? ` — ${session.notes}` : ''
                }`}
                trailing={
                  <span
                    className="text-sm font-bold tabular-nums px-2.5 py-1 rounded-full bg-white/[0.06]"
                    style={{ color: accentText }}
                  >
                    {session.duration}m
                  </span>
                }
                showSeparator={idx < stats.recentSessions.length - 1}
              />
            ))}
          </GroupedList>
        )}
      </div>

      {/* ── Section 8: Focus Sheets (Mount-on-First-Open, 0ms open) ───────────── */}
      {hasOpenedTarget && (
        <FocusTargetSheet
          isOpen={targetSheetOpen}
          onClose={() => setTargetSheetOpen(false)}
          pendingTasks={pendingTasks}
          projects={data.projects || []}
          todaySubjects={todaySubjects}
          onSelectTarget={(label, taskId, projId) => timer.setTarget(label, taskId, projId)}
        />
      )}

      {hasOpenedNote && (
        <FocusNoteSheet
          isOpen={noteSheetOpen}
          onClose={() => setNoteSheetOpen(false)}
          accentText={accentText}
          onSaveNote={timer.addQuickNote}
        />
      )}

      {hasCompletedOnce && (
        <FocusCompleteSheet
          isOpen={state.status === 'completed'}
          onClose={() => timer.resetToFocusIdle(false)}
          phase={state.phase}
          targetLabel={state.targetLabel}
          durationMinutes={state.lastCompletedMinutes || currentPreset.focusMinutes}
          hasLinkedTask={Boolean(state.linkedTaskId)}
          initialNotes={state.quickNotes}
          breakMinutes={currentPreset.breakMinutes}
          onSaveFocus={handleSaveCompletedSession}
          onDiscard={() => timer.resetToFocusIdle(false)}
        />
      )}
    </div>
  );
}
