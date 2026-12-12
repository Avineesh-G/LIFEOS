import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import type { AppData } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { ExerciseVideoModal } from '../components/gym/ExerciseVideoModal';
import { buildDefaultRoutineForSplit } from '../utils/exerciseVideoResolver';
import {
  LargeTitleHeader,
  GroupedList,
  ListRow,
  Button,
  EmptyState,
  ContextMenu,
  MOTION_SPRINGS,
  Barbell,
  Play,
  Check,
  SlidersHorizontal,
  Flame,
  Clock,
} from '../ui';

interface GymProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

const SHORT_DAYS = [
  { short: 'Mon', initial: 'M' },
  { short: 'Tue', initial: 'T' },
  { short: 'Wed', initial: 'W' },
  { short: 'Thu', initial: 'T' },
  { short: 'Fri', initial: 'F' },
  { short: 'Sat', initial: 'S' },
  { short: 'Sun', initial: 'S' },
];

const DAY_MAP: Record<string, string> = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun',
};

export default function Gym({ data, updateData }: GymProps) {
  const navigate = useNavigate();
  const todayName = format(new Date(), 'EEEE');
  const todayShort = DAY_MAP[todayName] || 'Mon';
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [selectedDay, setSelectedDay] = useState(todayShort);
  const [videoModalState, setVideoModalState] = useState<{
    open: boolean;
    name: string;
    catalogId?: string;
    howTo?: string;
  }>({
    open: false,
    name: '',
  });

  const activePlan = useMemo(() => {
    const plan = (data.workoutPlans || []).find((p) => p.day === selectedDay) || {
      day: selectedDay,
      type: 'PUSH',
      exercises: [],
    };
    const isRest = String(plan.type || '').toUpperCase() === 'REST';
    const exercises =
      Array.isArray(plan.exercises) && plan.exercises.length > 0
        ? plan.exercises
        : isRest
          ? []
          : buildDefaultRoutineForSplit(plan.type || 'PUSH');
    return {
      ...plan,
      exercises,
    };
  }, [data.workoutPlans, selectedDay]);

  const isTodayActive = selectedDay === todayShort;
  const todayLog = (data.workoutLogs || []).find((w) => w.date === todayStr);
  const isCompletedToday = Boolean(todayLog?.isSaved);

  const handleStartWorkout = () => {
    triggerHaptic('save');
    navigate('/gym/workout');
  };

  return (
    <div className="w-full text-white selection:bg-white/20">
      <LargeTitleHeader
        title="Gym"
        subtitle={
          isCompletedToday
            ? 'Workout completed today'
            : `${isTodayActive ? todayName : selectedDay} · ${activePlan.exercises?.length || 0} exercises`
        }
        actions={
          <Button
            variant="glass"
            size="sm"
            onClick={() => {
              triggerHaptic('nav');
              navigate(`/gym/split?day=${selectedDay}`);
            }}
            icon={<SlidersHorizontal size={15} weight="bold" />}
          >
            Split
          </Button>
        }
      />

      <div className="flex flex-col gap-3.5 pb-2">
        {/* ── 7-Day Strip with Workout Dots ── */}
        <div className="droplet-card p-1.5 flex items-center justify-between rounded-[22px] select-none">
          {SHORT_DAYS.map((d) => {
            const isSelected = selectedDay === d.short;
            const isToday = todayShort === d.short;

            return (
              <button
                key={d.short}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedDay(d.short);
                }}
                className={`relative flex-1 py-2 flex flex-col items-center justify-center rounded-[16px] transition-colors cursor-pointer ${
                  isSelected
                    ? 'droplet-active'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                }`}
                style={isSelected ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                <span className="text-[12px] font-bold tracking-tight">{d.short}</span>
                {isToday && (
                  <span
                    className="w-1 h-1 rounded-full mt-1"
                    style={{
                      backgroundColor: 'var(--app-accent-text, #93C5FD)',
                      opacity: isSelected ? 1 : 0.48,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* ── 1. Hero Summary Tile (Pure Liquid Glass + Single Ambient Hue) ── */}
        <div className="glass-hero p-5 flex flex-col gap-4 select-none min-h-[140px]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col">
              <div className="text-[11.5px] font-semibold text-[rgba(235,235,245,0.65)] uppercase tracking-wider">
                {isTodayActive ? 'Scheduled for today' : `Planned for ${selectedDay}`}
              </div>
              {/* Two-tone headline */}
              <div className="text-[22px] font-bold tracking-tight text-white mt-1">
                <span>{activePlan.type || 'Rest Day'}</span>
                <span className="text-[rgba(235,235,245,0.45)] font-normal text-[17px]">
                  {isTodayActive ? ' today' : ''}
                </span>
              </div>
            </div>

            {isCompletedToday ? (
              <div
                className="px-3 py-1.5 rounded-full glass-flat font-bold text-xs flex items-center gap-1"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                <Check size={14} weight="bold" />
                <span>Finished</span>
              </div>
            ) : (
              <Button
                variant="prominent"
                size="md"
                onClick={handleStartWorkout}
                icon={<Play size={15} weight="fill" />}
              >
                Start workout
              </Button>
            )}
          </div>

          {/* Muscle Chips & Estimated Duration (glass-flat) */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="glass-flat px-3 py-1 text-[12px] font-semibold text-white">
              {activePlan.type || 'Recovery'}
            </span>
            <span className="glass-flat px-3 py-1 text-[12px] font-semibold text-white">
              ~{Math.max(15, (activePlan.exercises?.length || 0) * 9)} min
            </span>
            <span className="glass-flat px-3 py-1 text-[12px] font-semibold text-[rgba(235,235,245,0.72)]">
              {activePlan.exercises?.length || 0} Exercises
            </span>
          </div>
        </div>

        {/* ── 2. Exercises Grouped List (Video directly in existing routine list) ── */}
        {(activePlan.exercises || []).length === 0 ? (
          <EmptyState
            icon={<Barbell weight="bold" />}
            title="Rest Day"
            description="No exercises planned for this day. Rest and recover."
            actionLabel="Customize Split"
            onAction={() => navigate('/gym/split')}
          />
        ) : (
          <GroupedList
            header="Exercises Routine"
            footer="Tap any exercise to watch its MP4 form video & training steps · Long-press for options"
          >
            {activePlan.exercises.map((ex, idx) => (
              <ContextMenu
                key={ex.id || `${ex.name}-${idx}`}
                items={[
                  {
                    key: 'video',
                    label: 'Watch Video & Form Guide',
                    onClick: () =>
                      setVideoModalState({
                        open: true,
                        name: ex.name,
                        catalogId: ex.catalogId,
                        howTo: ex.howTo,
                      }),
                  },
                  {
                    key: 'history',
                    label: 'Exercise History',
                    onClick: () => navigate(`/gym/history/${encodeURIComponent(ex.name)}`),
                  },
                  {
                    key: 'edit',
                    label: 'Edit Exercise',
                    onClick: () => navigate('/gym/split'),
                  },
                ]}
              >
                <ListRow
                  icon={
                    ex.trackingMode === 'time' ? (
                      <Clock weight="bold" />
                    ) : ex.category === 'cardio' ? (
                      <Flame weight="fill" />
                    ) : (
                      <Barbell weight="bold" />
                    )
                  }
                  title={ex.name}
                  subtitle={
                    ex.trackingMode === 'time'
                      ? (() => {
                          const sec = ex.durationSec || 60;
                          const mins = Number((sec / 60).toFixed(1));
                          return `${mins} min (${sec}s) · ${ex.rest || '30s'} rest`;
                        })()
                      : ex.rest
                        ? `Rest: ${ex.rest}${ex.weight ? ` · ${ex.weight} kg` : ''}`
                        : ex.weight
                          ? `Target: ${ex.weight} kg`
                          : 'Bodyweight'
                  }
                  trailing={
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-semibold text-white/70">
                        {ex.trackingMode === 'time'
                          ? `${ex.sets || 3} × ${ex.durationSec || 60}s`
                          : `${ex.sets || 3} × ${ex.reps || 30}`}
                      </span>
                      <span
                        className="w-7 h-7 rounded-full bg-[#1C1C24] flex items-center justify-center"
                        style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                      >
                        <Play size={12} weight="fill" />
                      </span>
                    </div>
                  }
                  onClick={() =>
                    setVideoModalState({
                      open: true,
                      name: ex.name,
                      catalogId: ex.catalogId,
                      howTo: ex.howTo,
                    })
                  }
                />
              </ContextMenu>
            ))}
          </GroupedList>
        )}
      </div>

      {/* ── In-App Exercise Video & Training Guide Pop-Up ── */}
      <ExerciseVideoModal
        isOpen={videoModalState.open}
        onClose={() => setVideoModalState((prev) => ({ ...prev, open: false }))}
        exerciseName={videoModalState.name}
        catalogId={videoModalState.catalogId}
        howTo={videoModalState.howTo}
        primaryActionLabel="Start Workout"
        onPrimaryAction={() => {
          setVideoModalState((prev) => ({ ...prev, open: false }));
          navigate('/gym/workout');
        }}
        secondaryActionLabel="History"
        onSecondaryAction={() => {
          const target = videoModalState.name;
          setVideoModalState((prev) => ({ ...prev, open: false }));
          navigate(`/gym/history/${encodeURIComponent(target)}`);
        }}
      />
    </div>
  );
}

