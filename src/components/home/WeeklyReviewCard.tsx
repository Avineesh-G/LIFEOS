import React, { useMemo, useState, startTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AppData } from '../../types';
import { computeWeeklyReviewSummary } from '../../utils/weeklyReviewEngine';
import { computePersonalPatternInsights } from '../../utils/patternInsightsEngine';
import { formatMoney } from '../../utils/currency';
import { triggerHaptic } from '../../utils/haptics';
import { prefetchRoute } from '../../utils/routePrefetch';
import {
  Sheet,
  Button,
  TrendUp,
  WarningCircle,
  ShieldCheck,
  HourglassMedium,
  CheckCircle,
  Barbell,
  Wallet,
  ArrowRight,
  BookBookmark,
} from '../../ui';

interface WeeklyReviewCardProps {
  data: AppData;
}

function formatFocusHours(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

export const WeeklyReviewCard = React.memo(function WeeklyReviewCard({ data }: WeeklyReviewCardProps) {
  const navigate = useNavigate();
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const summary = useMemo(
    () =>
      computeWeeklyReviewSummary({
        studySessions: data.studySessions,
        tasks: data.tasks,
        workoutLogs: data.workoutLogs,
        nutritionLogs: data.nutritionLogs,
        expenses: data.expenses,
        journalEntries: data.journalEntries,
        reviews: data.reviews,
        settings: data.settings,
        profile: data.profile,
      }),
    [
      data.studySessions,
      data.tasks,
      data.workoutLogs,
      data.nutritionLogs,
      data.expenses,
      data.journalEntries,
      data.reviews,
      data.settings,
      data.profile,
    ]
  );

  const { metrics, burnoutLevel, burnoutScore, burnoutHeadline, burnoutDrivers, recommendations } = summary;

  const patternInsights = useMemo(
    () => (isDetailOpen ? computePersonalPatternInsights(data) : []),
    [isDetailOpen, data]
  );

  const badgePalette =
    burnoutLevel === 'recovery_needed'
      ? { label: 'Recovery Needed', color: '#FB7185', icon: <WarningCircle size={13} weight="bold" /> }
      : burnoutLevel === 'elevated'
        ? { label: 'Elevated Load', color: '#FBBF24', icon: <TrendUp size={13} weight="bold" /> }
        : { label: 'Balanced', color: '#4ADE80', icon: <ShieldCheck size={13} weight="bold" /> };

  const handleOpenRoute = (route: string) => {
    triggerHaptic('selection');
    prefetchRoute(route);
    setIsDetailOpen(false);
    startTransition(() => {
      navigate(route);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          setIsDetailOpen(true);
        }}
        className="w-full text-left glass-card rounded-[24px] p-3.5 sm:p-4 flex flex-col gap-3 cursor-pointer active:scale-[0.988] transition-transform select-none"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[rgba(235,235,245,0.52)]">
              Weekly Review · {summary.windowLabel}
            </div>
            <div className="text-[14px] font-bold text-white tracking-tight truncate mt-0.5">
              Burnout & Balance Radar
            </div>
          </div>

          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B20] text-[11px] font-bold shrink-0"
            style={{ color: badgePalette.color }}
          >
            {badgePalette.icon}
            <span>{badgePalette.label}</span>
          </span>
        </div>

        {/* 4-Domain Compact Summary Row */}
        <div className="grid grid-cols-4 gap-1.5 w-full">
          <div className="glass-flat rounded-[14px] px-2.5 py-2 min-w-0">
            <div className="text-[10px] font-medium text-[rgba(235,235,245,0.50)] truncate">Focus</div>
            <div className="text-[13px] font-bold tabular-nums mt-0.5 truncate" style={{ color: '#A78BFA' }}>
              {formatFocusHours(metrics.focusMinutes)}
            </div>
          </div>

          <div className="glass-flat rounded-[14px] px-2.5 py-2 min-w-0">
            <div className="text-[10px] font-medium text-[rgba(235,235,245,0.50)] truncate">Tasks</div>
            <div className="text-[13px] font-bold tabular-nums mt-0.5 truncate" style={{ color: '#60A5FA' }}>
              {metrics.tasksCompleted} done
            </div>
          </div>

          <div className="glass-flat rounded-[14px] px-2.5 py-2 min-w-0">
            <div className="text-[10px] font-medium text-[rgba(235,235,245,0.50)] truncate">Gym</div>
            <div className="text-[13px] font-bold tabular-nums mt-0.5 truncate" style={{ color: '#FFA94D' }}>
              {metrics.gymSessionsCount}/7d
            </div>
          </div>

          <div className="glass-flat rounded-[14px] px-2.5 py-2 min-w-0">
            <div className="text-[10px] font-medium text-[rgba(235,235,245,0.50)] truncate">Spend</div>
            <div className="text-[13px] font-bold tabular-nums mt-0.5 truncate" style={{ color: '#38BDF8' }}>
              {formatMoney(metrics.spendTotal, summary.currency)}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="text-[rgba(235,235,245,0.68)] truncate">{burnoutDrivers[0]}</span>
          <span className="font-semibold shrink-0 flex items-center gap-1" style={{ color: badgePalette.color }}>
            Inspect
            <ArrowRight size={12} weight="bold" />
          </span>
        </div>
      </button>

      {isDetailOpen && (
        <Sheet
          isOpen={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          detent="full"
          title={`Weekly Review (${summary.windowLabel})`}
        >
          <div className="flex flex-col gap-3.5 pb-4">
            {/* Burnout Radar Hero */}
            <div className="glass-hero rounded-[24px] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.55)]">
                  Strain & Recovery Score
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1B1B20] text-[11px] font-bold"
                  style={{ color: badgePalette.color }}
                >
                  {badgePalette.label} · {burnoutScore}/100
                </span>
              </div>

              <div className="text-[16px] font-bold text-white">{burnoutHeadline}</div>

              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full w-full origin-left transition-transform duration-300"
                  style={{
                    transform: `scaleX(${burnoutScore / 100})`,
                    backgroundColor: badgePalette.color,
                  }}
                />
              </div>

              <div className="flex flex-col gap-1 pt-1">
                {burnoutDrivers.map((driver, i) => (
                  <div key={i} className="text-[12px] text-[rgba(235,235,245,0.72)]">
                    • {driver}
                  </div>
                ))}
              </div>
            </div>

            {/* Detailed 7d Comparison Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="glass-card rounded-[20px] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: '#A78BFA' }}>
                  <HourglassMedium size={14} weight="bold" />
                  <span>Focus Load</span>
                </div>
                <div className="text-[18px] font-bold text-white tabular-nums">
                  {formatFocusHours(metrics.focusMinutes)}
                </div>
                <div className="text-[11px] text-[rgba(235,235,245,0.55)] tabular-nums">
                  {metrics.focusDeltaPct >= 0 ? `+${metrics.focusDeltaPct}%` : `${metrics.focusDeltaPct}%`} vs prev 7d ({metrics.focusSessionsCount} blocks)
                </div>
              </div>

              <div className="glass-card rounded-[20px] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: '#60A5FA' }}>
                  <CheckCircle size={14} weight="bold" />
                  <span>Tasks Velocity</span>
                </div>
                <div className="text-[18px] font-bold text-white tabular-nums">
                  {metrics.tasksCompleted} done
                </div>
                <div className="text-[11px] text-[rgba(235,235,245,0.55)] tabular-nums">
                  {metrics.pendingOverdueTasks} overdue · prev {metrics.prevTasksCompleted} done
                </div>
              </div>

              <div className="glass-card rounded-[20px] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: '#FFA94D' }}>
                  <Barbell size={14} weight="bold" />
                  <span>Gym & Nutrition</span>
                </div>
                <div className="text-[18px] font-bold text-white tabular-nums">
                  {metrics.gymSessionsCount} workouts
                </div>
                <div className="text-[11px] text-[rgba(235,235,245,0.55)] tabular-nums">
                  {metrics.nutritionLoggedDays}d logged{metrics.avgDailyCalories > 0 ? ` · ~${metrics.avgDailyCalories} kcal` : ''}
                </div>
              </div>

              <div className="glass-card rounded-[20px] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: '#38BDF8' }}>
                  <Wallet size={14} weight="bold" />
                  <span>Weekly Spend</span>
                </div>
                <div className="text-[18px] font-bold text-white tabular-nums">
                  {formatMoney(metrics.spendTotal, summary.currency)}
                </div>
                <div className="text-[11px] text-[rgba(235,235,245,0.55)] tabular-nums truncate">
                  {metrics.topSpendCategory ? `Top: ${metrics.topSpendCategory}` : 'No expenses'} ({metrics.spendDeltaPct >= 0 ? `+${metrics.spendDeltaPct}%` : `${metrics.spendDeltaPct}%`})
                </div>
              </div>
            </div>

            {/* Personal Pattern Insights (computed lazily when sheet opens) */}
            {patternInsights.length > 0 && (
              <div className="glass-card rounded-[22px] p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.52)]">
                  Personal Pattern Insights
                </div>
                <div className="flex flex-col gap-2">
                  {patternInsights.map((ins) => {
                    const color =
                      ins.tone === 'warning'
                        ? '#FBBF24'
                        : ins.tone === 'success'
                          ? '#4ADE80'
                          : 'var(--app-accent-text, #2DD4BF)';
                    return (
                      <button
                        key={ins.id}
                        type="button"
                        onClick={() => handleOpenRoute(ins.route)}
                        className="w-full text-left px-3 py-2.5 rounded-[14px] glass-flat flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.985] transition-transform"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-bold truncate" style={{ color }}>
                            {ins.title}
                          </div>
                          <div className="text-[11px] text-[rgba(235,235,245,0.62)] leading-snug mt-0.5">
                            {ins.detail}
                          </div>
                        </div>
                        <ArrowRight size={14} weight="bold" style={{ color }} className="shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recommended Next Moves */}
            <div className="glass-card rounded-[22px] p-3.5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[rgba(235,235,245,0.52)]">
                Suggested Next Actions
              </div>
              <div className="flex flex-col gap-1.5">
                {recommendations.map((rec, i) => {
                  const color =
                    rec.tone === 'danger'
                      ? '#FB7185'
                      : rec.tone === 'warning'
                        ? '#FBBF24'
                        : rec.tone === 'success'
                          ? '#4ADE80'
                          : 'var(--app-accent-text, #2DD4BF)';
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleOpenRoute(rec.route)}
                      className="w-full px-3 py-2.5 rounded-[14px] glass-flat flex items-center justify-between gap-2 cursor-pointer active:scale-[0.985] transition-transform"
                    >
                      <span className="text-[12.5px] font-semibold" style={{ color }}>
                        {rec.label}
                      </span>
                      <ArrowRight size={14} weight="bold" style={{ color }} />
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              variant="prominent"
              className="w-full"
              icon={<BookBookmark size={16} weight="bold" />}
              onClick={() => handleOpenRoute('/journal')}
            >
              Open Journal Reflection
            </Button>
          </div>
        </Sheet>
      )}
    </>
  );
});

export default WeeklyReviewCard;

