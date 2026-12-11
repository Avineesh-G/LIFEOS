import { auth } from '../firebase';
import React, { useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import type { AppData } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  GroupedList,
  ListRow,
  Ring,
  Barbell,
  ForkKnife,
  Wallet,
  CheckCircle,
  Plus,
  MagnifyingGlass,
  Lightning,
} from '../ui';

import { HomeCalendarSync } from '../components/home/HomeCalendarSync';
import HomeStreakQuotesCard from '../components/home/HomeStreakQuotesCard';
import { WeeklyReviewCard } from '../components/home/WeeklyReviewCard';
import { formatMoney, resolveCurrency } from '../utils/currency';
import { getProjectMetrics } from '../utils/projectHelpers';
import { useUserProfile } from '../utils/userProfileCache';
import { prefetchRoute } from '../utils/routePrefetch';

interface HomeProps {
  data: AppData;
  refresh?: () => Promise<AppData>;
  updateData?: (partial: Partial<AppData>) => Promise<AppData>;
}

export default function Home({ data, updateData }: HomeProps) {
  const navigate = useNavigate();

  // Circadian Greeting
  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const todayDisplay = useMemo(() => format(new Date(), 'EEE, d MMM'), []);
  const dayOfWeek = useMemo(() => format(new Date(), 'EEEE'), []);

  const currency = resolveCurrency(data.settings);

  // Spending today
  const totalSpentToday = useMemo(() => {
    const expenses = (data.expenses || []).filter((e) => e.date === todayStr);
    return expenses.reduce((sum, e) => sum + e.amount, 0);
  }, [data.expenses, todayStr]);

  // Workout today
  const workoutToday = useMemo(() => {
    const log = (data.workoutLogs || []).find((w) => w.date === todayStr);
    if (log) return { name: log.type || 'Workout Done', done: true };
    const dayMap: Record<string, string> = {
      Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday',
      Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday',
    };
    const planned = (data.workoutPlans || []).find((p) => dayMap[p.day] === dayOfWeek);
    return {
      name: planned?.type || 'Rest Day',
      done: false,
    };
  }, [data.workoutLogs, data.workoutPlans, todayStr, dayOfWeek]);

  // Calories today
  const nutritionToday = useMemo(() => {
    const log = (data.nutritionLogs || []).find((n) => n.date === todayStr);
    const cals = log?.dailyTotal || 0;
    const target = data.profile?.currentCalorieTarget || 2200;
    return {
      calories: cals,
      target,
      percent: Math.min(1, cals / target),
    };
  }, [data.nutritionLogs, data.profile, todayStr]);

  // Top 3 active tasks summary
  const { topTasks } = useMemo(() => {
    const allTasks = data.tasks || [];
    const priority = allTasks.filter((t) => t.date === todayStr || !t.completed).slice(0, 3);
    return { topTasks: priority };
  }, [data.tasks, todayStr]);

  // Nearest pinned exam/deadline countdown project (only renders when pinned)
  const pinnedCountdown = useMemo(() => {
    const candidates = (data.projects || []).filter(
      (p) => p.status === 'active' && p.isPinnedCountdown && p.targetDate
    );
    let best: { project: typeof candidates[number]; daysLeft: number; dailySuggestedMinutes: number } | null = null;
    for (const project of candidates) {
      const m = getProjectMetrics(project, data.studySessions || []);
      if (m.daysLeft !== null && m.daysLeft >= 0) {
        if (!best || m.daysLeft < best.daysLeft) {
          best = { project, daysLeft: m.daysLeft, dailySuggestedMinutes: m.dailySuggestedMinutes };
        }
      }
    }
    return best;
  }, [data.projects, data.studySessions]);

  const handleToggleTask = useCallback(
    (taskId: string) => {
      if (!updateData) return;
      triggerHaptic('success');
      const updated = (data.tasks || []).map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      );
      updateData({ tasks: updated });
    },
    [updateData, data.tasks]
  );

  const userProfile = useUserProfile();
  const userName = useMemo(() => {
    return (
      userProfile.displayName?.trim() ||
      auth.currentUser?.displayName?.trim() ||
      userProfile.email?.split('@')[0]?.trim() ||
      auth.currentUser?.email?.split('@')[0]?.trim() ||
      'Avineesh'
    );
  }, [userProfile]);

  return (
    <div className="w-full text-white">
      {/* ── Two-Tone Greeting Header ── */}
      <div className="pt-1 pb-3.5 px-0.5 select-none">
        <div className="min-w-0">
          <p
            className="text-[12.5px] font-semibold tracking-tight flex items-center gap-1.5"
            style={{ color: 'var(--app-accent-text, #93C5FD)' }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }}
            />
            <span>{greeting} &middot; {todayDisplay}</span>
          </p>
          <h1 className="text-[24px] leading-[30px] font-bold text-white tracking-tight mt-0.5 truncate">
            {userName}
          </h1>
        </div>
      </div>

      {/* ── Quick Command Search & Capture Trigger ── */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          window.dispatchEvent(new CustomEvent('lifeos-open-command'));
        }}
        className="w-full mb-3.5 glass-tile rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer active:scale-[0.988] transition-transform select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <MagnifyingGlass size={15} weight="bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }} className="shrink-0" />
          <span className="text-[12.5px] font-medium text-[rgba(235,235,245,0.58)] truncate">
            Search or capture (spent, task, focus, buy)...
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1B1B20] text-[10.5px] font-bold shrink-0" style={{ color: '#4ADE80' }}>
          <Lightning size={11} weight="fill" />
          <span className="hidden sm:inline">Ctrl+K</span>
          <span className="sm:hidden">Quick</span>
        </span>
      </button>

      {/* ── 0. Daily Motivation Quotes Marquee ── */}
      <div className="mb-3.5">
        <HomeStreakQuotesCard />
      </div>

      {/* ── Pinned Exam / Deadline Countdown Strip ── */}
      {pinnedCountdown && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            prefetchRoute('/projects');
            navigate('/projects');
          }}
          className="w-full mb-3.5 glass-tile rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer active:scale-[0.988] transition-transform select-none"
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <span
              className="px-2 py-0.5 rounded-full bg-[#1B1B20] text-[11px] font-bold tabular-nums shrink-0"
              style={{ color: '#2DD4BF' }}
            >
              {pinnedCountdown.daysLeft === 0 ? 'D-Day' : `D-${pinnedCountdown.daysLeft}`}
            </span>
            <span className="text-[12.5px] font-semibold text-white truncate">
              {pinnedCountdown.project.title}
            </span>
          </div>
          <span className="text-[11px] font-bold shrink-0 tabular-nums" style={{ color: '#2DD4BF' }}>
            {pinnedCountdown.dailySuggestedMinutes > 0
              ? `${pinnedCountdown.dailySuggestedMinutes}m/day`
              : 'On Track'}
          </span>
        </button>
      )}

      <div className="flex flex-col gap-3.5 pb-2">
        {/* ── 1. Synced Monthly Calendar & Daily Agenda ── */}
        <HomeCalendarSync data={data} updateData={updateData} />

        {/* ── 2. Today's Vitals Refined 3-Card Bento Grid (2 + 1) ── */}
        <div className="grid grid-cols-2 gap-2.5 select-none">
          {/* Tile A: Daily Fuel */}
          <button
            type="button"
            onMouseEnter={() => prefetchRoute('/nutrition')}
            onPointerDown={() => prefetchRoute('/nutrition')}
            onClick={() => {
              triggerHaptic('medium');
              navigate('/nutrition');
            }}
            className="glass-tile p-3.5 flex flex-col justify-between h-[108px] text-left cursor-pointer select-none active:scale-[0.985] transition-transform duration-150 min-w-0"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="min-w-0 flex items-baseline gap-1">
                <span className="text-[20px] font-semibold tabular-nums tracking-[-0.02em] leading-none truncate" style={{ color: '#4ADE80' }}>
                  {nutritionToday.calories.toLocaleString()}
                </span>
                <span className="text-[11px] font-normal text-[rgba(235,235,245,0.52)] shrink-0">
                  kcal
                </span>
              </div>
              <Ring progress={nutritionToday.percent} size={34} strokeWidth={3.5} color="#4ADE80">
                <ForkKnife size={14} style={{ color: '#4ADE80' }} weight="bold" />
              </Ring>
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-white tracking-tight leading-tight">
                Daily Fuel
              </div>
              <div className="text-[11px] font-medium text-[rgba(235,235,245,0.55)] mt-0.5 tabular-nums truncate">
                {nutritionToday.target.toLocaleString()} kcal target
              </div>
            </div>
          </button>

          {/* Tile B: Daily Ledger */}
          <button
            type="button"
            onMouseEnter={() => prefetchRoute('/spending')}
            onPointerDown={() => prefetchRoute('/spending')}
            onClick={() => {
              triggerHaptic('medium');
              navigate('/spending');
            }}
            className="glass-tile p-3.5 flex flex-col justify-between h-[108px] text-left cursor-pointer select-none active:scale-[0.985] transition-transform duration-150 min-w-0"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span
                className="text-[20px] font-semibold tabular-nums tracking-[-0.02em] leading-none truncate"
                style={{ color: '#38BDF8' }}
              >
                {formatMoney(totalSpentToday, currency)}
              </span>
              <div
                className="w-[34px] h-[34px] rounded-[11px] flex items-center justify-center shrink-0 bg-[#1B1B20]"
                style={{ color: '#38BDF8' }}
              >
                <Wallet size={16} weight="bold" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-white tracking-tight leading-tight">
                Daily Ledger
              </div>
              <div className="text-[11px] font-medium text-[rgba(235,235,245,0.55)] mt-0.5 truncate">
                Spent today
              </div>
            </div>
          </button>

          {/* Tile C: Full-Width Balanced Workout Split Card */}
          <button
            type="button"
            onMouseEnter={() => prefetchRoute('/gym')}
            onPointerDown={() => prefetchRoute('/gym')}
            onClick={() => {
              triggerHaptic('medium');
              navigate('/gym');
            }}
            className="col-span-2 glass-tile px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer select-none active:scale-[0.988] transition-transform duration-150 min-w-0"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                className="w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 bg-[#1B1B20]"
                style={{ color: '#FFA94D' }}
              >
                <Barbell size={17} weight="bold" />
              </div>

              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-medium text-[rgba(235,235,245,0.55)] leading-tight">
                  {workoutToday.done ? 'Workout Completed' : "Today's Gym Split"}
                </span>
                <span className="text-[14.5px] font-semibold text-white tracking-[-0.01em] truncate leading-tight mt-0.5">
                  {workoutToday.name}
                </span>
              </div>
            </div>

            <span
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 bg-[#1B1B20]"
              style={{ color: '#FFA94D' }}
            >
              {workoutToday.done ? 'Done' : workoutToday.name === 'Rest Day' ? 'Rest' : 'Active'}
            </span>
          </button>
        </div>

        {/* ── 3. Priority Tasks Checklist ── */}
        <GroupedList
          header="Priority Tasks"
          footer={topTasks.length === 0 ? 'No pending tasks for today.' : undefined}
        >
          {topTasks.map((t) => (
            <ListRow
              key={t.id}
              icon={<CheckCircle weight={t.completed ? 'fill' : 'regular'} />}
              iconTint="#60A5FA"
              title={
                <span className={t.completed ? 'line-through text-[rgba(235,235,245,0.45)]' : 'text-white'}>
                  {t.text}
                </span>
              }
              subtitle={t.subtask || 'Task'}
              onClick={() => handleToggleTask(t.id)}
            />
          ))}

          <ListRow
            icon={<Plus weight="bold" />}
            iconTint="#60A5FA"
            title={
              <span className="font-semibold" style={{ color: '#60A5FA' }}>
                Add new task
              </span>
            }
            onClick={() => {
              prefetchRoute('/tasks');
              navigate('/tasks');
            }}
            showSeparator={false}
          />
        </GroupedList>

        {/* ── 4. Weekly Review & Burnout Radar ── */}
        <WeeklyReviewCard data={data} />
      </div>
    </div>
  );
}
