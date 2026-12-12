import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Trash,
  Barbell,
  Check,
  Flame,
  Play,
  Sparkle,
} from '../ui/tokens/icons';
import { Button } from '../ui/controls/Button';
import { GroupedList } from '../ui/grouped/GroupedList';
import { ListRow } from '../ui/grouped/ListRow';
import { TextField } from '../ui/controls/TextField';
import { Sheet } from '../ui/feedback/Sheet';
import { ExerciseVideoModal } from '../components/gym/ExerciseVideoModal';
import { ActivityVideoBrowser } from '../components/gym/ActivityVideoBrowser';
import {
  buildDefaultRoutineForSplit,
  catalogItemToExercise,
  findExactCatalogExercise,
  getAllowedCatalogItemsForSplit,
} from '../utils/exerciseVideoResolver';
import { getAiWorkoutPlan } from '../utils/geminiCoach';
import type { GymExerciseCatalogItem } from '../data/gymExercisesCatalog';
import { triggerHaptic } from '../utils/haptics';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import type { AppData, WorkoutPlan, Exercise } from '../types';

interface GymSplitProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SPLIT_PRESETS = [
  'PUSH',
  'PULL',
  'LEGS',
  'UPPER',
  'LOWER',
  'CORE',
  'SHOULDERS',
  'ARMS',
  'CARDIO',
  'HIIT',
  'FULL BODY',
  'REST',
];

export default function GymSplit({ data, updateData }: GymSplitProps) {
  const { confirmDelete, showSavedFeedback, showEditedFeedback } = useM3Feedback();
  const [searchParams] = useSearchParams();
  const initialDayParam = searchParams.get('day');
  const [selectedDay, setSelectedDay] = useState(() =>
    initialDayParam && DAYS.includes(initialDayParam) ? initialDayParam : 'Mon'
  );
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiCoachTip, setAiCoachTip] = useState<{
    day: string;
    split: string;
    tip: string;
    muscles: string;
  } | null>(null);

  useEffect(() => {
    if (initialDayParam && DAYS.includes(initialDayParam)) {
      setSelectedDay(initialDayParam);
    }
  }, [initialDayParam]);
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExMode, setNewExMode] = useState<'reps' | 'time'>('reps');
  const [newExSets, setNewExSets] = useState('3');
  const [newExReps, setNewExReps] = useState('30');
  const [newExMinutes, setNewExMinutes] = useState('1');
  const [newExWeight, setNewExWeight] = useState('');
  const [videoModalTarget, setVideoModalTarget] = useState<{
    open: boolean;
    name: string;
    catalogId?: string;
    howTo?: string;
  }>({ open: false, name: '' });

  const workoutPlans: WorkoutPlan[] = data.workoutPlans && data.workoutPlans.length > 0
    ? data.workoutPlans
    : DAYS.map((d) => {
        const type =
          d === 'Mon'
            ? 'PUSH'
            : d === 'Tue'
              ? 'PULL'
              : d === 'Wed'
                ? 'CORE'
                : d === 'Thu'
                  ? 'PUSH'
                  : d === 'Fri'
                    ? 'PULL'
                    : d === 'Sat'
                      ? 'SHOULDERS'
                      : 'REST';
        return {
          day: d,
          type,
          exercises: buildDefaultRoutineForSplit(type),
        };
      });

  const currentPlan = workoutPlans.find((p) => p.day === selectedDay) || {
    day: selectedDay,
    type: 'REST',
    exercises: [],
  };
  const currentDaySplit = currentPlan.type || 'REST';
  const currentExercises: Exercise[] = currentPlan.exercises || [];

  const handleUpdateSplitType = async (type: string) => {
    triggerHaptic('selection');
    const isRest = type.toUpperCase() === 'REST';
    const isChangingSplit = type.toUpperCase() !== currentDaySplit.toUpperCase();
    const shouldPopulate =
      !isRest && (isChangingSplit || !currentPlan.exercises || currentPlan.exercises.length === 0);
    const injuryProfile = data.profile?.injury ? { injury: data.profile.injury } : undefined;
    const nextExercises = isRest
      ? []
      : shouldPopulate
        ? buildDefaultRoutineForSplit(type, injuryProfile)
        : currentPlan.exercises;
    const updatedPlans = workoutPlans.map((p) =>
      p.day === selectedDay ? { ...p, type, exercises: nextExercises } : p
    );
    if (!updatedPlans.some((p) => p.day === selectedDay)) {
      updatedPlans.push({ day: selectedDay, type, exercises: nextExercises });
    }

    await updateData({
      workoutPlans: updatedPlans,
    });
    showEditedFeedback({
      title: 'Split Focus Updated',
      itemName: `${selectedDay} · ${type}`,
      message: isRest
        ? 'Rest & recovery day set'
        : shouldPopulate
          ? `Switched to ${type} · ${nextExercises.length} video-backed exercises loaded`
          : 'Weekly workout split saved',
      section: 'gym',
    });
  };

  const openAddExerciseModal = () => {
    const upperSplit = currentDaySplit.toUpperCase();
    setNewExMode(
      upperSplit.includes('CARDIO') || upperSplit.includes('HIIT') || upperSplit.includes('MOBIL')
        ? 'time'
        : 'reps'
    );
    setNewExSets('3');
    setNewExReps('30');
    setNewExMinutes('1');
    setExerciseModalOpen(true);
  };

  const handleAddExercise = async () => {
    const trimmed = newExName.trim();
    if (!trimmed) return;
    triggerHaptic('medium');

    const matchedCatalog = findExactCatalogExercise(trimmed);
    const isCardioTimed =
      newExMode === 'time' ||
      matchedCatalog?.trackingMode === 'time' ||
      /run|jog|sprint|cycl|bike|swim|skip|jump\s*rope|plank|cardio|row/i.test(trimmed);
    const setsCount = parseInt(newExSets, 10) || matchedCatalog?.defaults.sets || 3;
    const rawMins = parseFloat(newExMinutes);
    const convertedSeconds = Math.max(
      15,
      Math.round((Number.isFinite(rawMins) && rawMins > 0 ? rawMins : 1) * 60)
    );
    const rawRepsInput = parseInt(newExReps, 10);
    const repsCount =
      Number.isFinite(rawRepsInput) && rawRepsInput > 0 && rawRepsInput <= 50
        ? rawRepsInput
        : matchedCatalog?.defaults.reps || 30;
    const weightVal = isCardioTimed
      ? 0
      : newExWeight.trim() !== ''
        ? parseFloat(newExWeight)
        : matchedCatalog?.defaults.weight || 0;

    const newEx: Exercise = matchedCatalog
      ? catalogItemToExercise(matchedCatalog, {
          name: matchedCatalog.name,
          sets: setsCount,
          trackingMode: isCardioTimed ? 'time' : matchedCatalog.trackingMode,
          ...(isCardioTimed
            ? { durationSec: convertedSeconds, reps: convertedSeconds, weight: 0 }
            : { reps: repsCount, weight: weightVal }),
        })
      : {
          id: `ex_${Date.now()}`,
          name: trimmed,
          trackingMode: isCardioTimed ? 'time' : weightVal > 0 ? 'weighted' : 'bodyweight_reps',
          category: isCardioTimed ? 'cardio' : undefined,
          sets: setsCount,
          reps: isCardioTimed ? convertedSeconds : repsCount,
          ...(isCardioTimed ? { durationSec: convertedSeconds } : {}),
          weight: weightVal,
        };

    const updatedPlans = workoutPlans.map((p) => {
      if (p.day === selectedDay) {
        return {
          ...p,
          exercises: [...(p.exercises || []), newEx],
        };
      }
      return p;
    });

    await updateData({
      workoutPlans: updatedPlans,
    });

    setNewExName('');
    setNewExSets('3');
    setNewExReps('30');
    setNewExMinutes('1');
    setNewExWeight('');
    setExerciseModalOpen(false);
    showSavedFeedback({
      title: 'Exercise Added',
      itemName: newEx.name,
      message: isCardioTimed
        ? `${selectedDay} (${currentDaySplit}) · ${newEx.sets} × ${convertedSeconds}s (${Number((convertedSeconds / 60).toFixed(1))}m)`
        : `${selectedDay} (${currentDaySplit}) · ${newEx.sets} × ${newEx.reps}`,
      section: 'gym',
    });
  };

  const handleAddCatalogExercise = async (item: GymExerciseCatalogItem) => {
    triggerHaptic('medium');
    const newEx = catalogItemToExercise(item);
    const hasDay = workoutPlans.some((p) => p.day === selectedDay);
    const updatedPlans = hasDay
      ? workoutPlans.map((p) =>
          p.day === selectedDay
            ? { ...p, exercises: [...(p.exercises || []), newEx] }
            : p
        )
      : [...workoutPlans, { day: selectedDay, type: currentDaySplit, exercises: [newEx] }];

    await updateData({ workoutPlans: updatedPlans });
    setExerciseModalOpen(false);
    showSavedFeedback({
      title: 'Video Exercise Added',
      itemName: newEx.name,
      message: `${selectedDay} (${currentDaySplit}) · HD MP4 guide linked`,
      section: 'gym',
    });
  };

  const handleAutoFillRoutine = async () => {
    triggerHaptic('save');
    const injuryProfile = data.profile?.injury ? { injury: data.profile.injury } : undefined;
    const generated = buildDefaultRoutineForSplit(currentDaySplit, injuryProfile);
    const hasDay = workoutPlans.some((p) => p.day === selectedDay);
    const updatedPlans = hasDay
      ? workoutPlans.map((p) =>
          p.day === selectedDay ? { ...p, exercises: generated } : p
        )
      : [...workoutPlans, { day: selectedDay, type: currentDaySplit, exercises: generated }];

    await updateData({ workoutPlans: updatedPlans });
    showSavedFeedback({
      title: 'Routine Populated',
      itemName: `${selectedDay} · ${currentDaySplit}`,
      message: `${generated.length} video-backed exercises added`,
      section: 'gym',
    });
  };

  const handleAiGenerateRoutine = async () => {
    if (isAiGenerating || currentDaySplit === 'REST') return;
    triggerHaptic('save');
    setIsAiGenerating(true);
    try {
      const plan = await getAiWorkoutPlan(currentDaySplit, data.profile, data.geminiApiKey);
      const allowedIds = new Set(
        getAllowedCatalogItemsForSplit(currentDaySplit, data.profile?.injury).map((c) => c.id)
      );
      const seenIds = new Set<string>();
      const mappedExercises: Exercise[] = [];

      plan.exercises.forEach((aiEx, idx) => {
        const matched = findExactCatalogExercise(aiEx.name);
        if (!matched || !allowedIds.has(matched.id) || seenIds.has(matched.id)) {
          return;
        }
        seenIds.add(matched.id);
        const repNums = String(aiEx.reps).match(/\d+/g);
        const rawParsedReps = repNums
          ? repNums.length >= 2
            ? Math.round((parseInt(repNums[0], 10) + parseInt(repNums[1], 10)) / 2)
            : parseInt(repNums[0], 10)
          : 0;
        const isTime = matched.trackingMode === 'time';
        const parsedReps = !isTime && (rawParsedReps <= 0 || rawParsedReps > 50) ? 30 : rawParsedReps;
        const parsedSec =
          isTime && typeof aiEx.reps === 'string' && aiEx.reps.toLowerCase().includes('s') && rawParsedReps > 0
            ? rawParsedReps
            : matched.defaults.durationSec || 60;
        mappedExercises.push(
          catalogItemToExercise(matched, {
            id: `ex_ai_${Date.now()}_${idx}`,
            sets: 3,
            reps: isTime ? parsedSec : (parsedReps > 0 ? parsedReps : 30),
            durationSec: parsedSec,
            weight:
              matched.trackingMode === 'weighted' && typeof aiEx.weight === 'number' && !Number.isNaN(aiEx.weight)
                ? aiEx.weight
                : matched.defaults.weight,
            rest: aiEx.rest || `${matched.defaults.restSec}s`,
            howTo: aiEx.howTo || matched.howToDoIt[0],
          })
        );
      });

      const finalExercises =
        mappedExercises.length > 0
          ? mappedExercises
          : buildDefaultRoutineForSplit(
              currentDaySplit,
              data.profile?.injury ? { injury: data.profile.injury } : undefined
            );

      const hasDay = workoutPlans.some((p) => p.day === selectedDay);
      const updatedPlans = hasDay
        ? workoutPlans.map((p) =>
            p.day === selectedDay ? { ...p, exercises: finalExercises } : p
          )
        : [...workoutPlans, { day: selectedDay, type: currentDaySplit, exercises: finalExercises }];

      await updateData({ workoutPlans: updatedPlans });
      if (plan.tip) {
        setAiCoachTip({
          day: selectedDay,
          split: currentDaySplit,
          tip: plan.tip,
          muscles: plan.muscles,
        });
      }
      showSavedFeedback({
        title: 'AI Coach Plan Applied',
        itemName: `${selectedDay} · ${currentDaySplit}`,
        message: `${finalExercises.length} split-matched exercises with video guides`,
        section: 'gym',
      });
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleDeleteExercise = async (exId: string) => {
    const target = currentExercises.find((e) => e.id === exId);
    await confirmDelete({
      title: 'Remove Exercise?',
      itemName: target?.name,
      message: `Remove this exercise from your ${selectedDay} (${currentDaySplit}) routine?`,
      section: 'gym',
      onConfirm: async () => {
        const updatedPlans = workoutPlans.map((p) => {
          if (p.day === selectedDay) {
            return {
              ...p,
              exercises: (p.exercises || []).filter((e) => e.id !== exId),
            };
          }
          return p;
        });

        await updateData({
          workoutPlans: updatedPlans,
        });
      },
    });
  };

  return (
    <div className="w-full flex flex-col pb-4 pt-1">
      {/* Day Selector Pill Bar */}
      <div className="grid grid-cols-7 gap-1 p-1 glass-card rounded-[22px] my-3">
        {DAYS.map((day) => {
          const isSelected = day === selectedDay;
          const planItem = workoutPlans.find((p) => p.day === day);
          const type = planItem?.type || 'REST';

          return (
            <button
              key={day}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setSelectedDay(day);
              }}
              className={`py-2 px-1 rounded-[18px] flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'glass-tile font-bold shadow-sm'
                  : 'text-white/60 hover:text-white'
              }`}
              style={isSelected ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
            >
              <span className="text-[11px] font-bold uppercase">{day}</span>
              <span
                className={`text-[9px] font-semibold truncate w-full text-center ${
                  isSelected ? '' : 'text-white/40'
                }`}
                style={isSelected ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                {type}
              </span>
            </button>
          );
        })}
      </div>

      {/* Split Type Selector */}
      <GroupedList header="FOCUS MUSCLE / SPLIT TYPE">
        <div className="p-3 flex flex-wrap gap-2">
          {SPLIT_PRESETS.map((preset) => {
            const isActive = currentDaySplit.toUpperCase() === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => handleUpdateSplitType(preset)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'glass-tile shadow-sm'
                    : 'glass-flat text-white/70 hover:text-white'
                }`}
                style={isActive ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </GroupedList>

      {/* Exercise Routine List */}
      <div className="flex flex-wrap items-center justify-between px-1 pt-2 gap-2">
        <span className="text-[11.5px] font-bold uppercase tracking-wider text-white/55">
          {currentDaySplit} Routine ({currentExercises.length})
        </span>
        {currentDaySplit !== 'REST' && (
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="glass"
              size="sm"
              disabled={isAiGenerating}
              icon={<Sparkle size={13} weight="fill" />}
              onClick={handleAiGenerateRoutine}
            >
              {isAiGenerating ? 'Generating...' : 'AI Coach'}
            </Button>
            <Button
              variant="glass"
              size="sm"
              onClick={handleAutoFillRoutine}
            >
              Reset
            </Button>
            <Button
              variant="glass"
              size="sm"
              icon={<Plus size={14} weight="bold" />}
              onClick={openAddExerciseModal}
            >
              Add
            </Button>
          </div>
        )}
      </div>

      {aiCoachTip &&
        aiCoachTip.day === selectedDay &&
        aiCoachTip.split.toUpperCase() === currentDaySplit.toUpperCase() && (
          <div className="mt-2 rounded-[18px] glass-card px-4 py-3 flex items-start gap-2.5">
            <Sparkle
              size={15}
              weight="fill"
              className="shrink-0 mt-0.5"
              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div
                className="text-[10.5px] font-bold uppercase tracking-[0.08em]"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                AI Coach · {aiCoachTip.muscles}
              </div>
              <p className="text-[12.5px] text-white/85 leading-snug">{aiCoachTip.tip}</p>
            </div>
          </div>
        )}

      {currentDaySplit === 'REST' ? (
        <div className="my-6 p-8 rounded-[28px] glass-card text-center space-y-2">
          <div className="w-12 h-12 rounded-full glass-flat flex items-center justify-center text-white/50 mx-auto">
            <Flame size={24} weight="duotone" />
          </div>
          <h3 className="text-base font-bold text-white">Rest & Recovery Day</h3>
          <p className="text-xs text-white/50 max-w-xs mx-auto leading-relaxed">
            Muscles rebuild and grow during rest periods. Prioritize hydration, sleep, and nutrition.
          </p>
        </div>
      ) : currentExercises.length === 0 ? (
        <div className="my-6 p-8 rounded-[28px] glass-card text-center space-y-3">
          <Barbell size={32} weight="duotone" className="mx-auto" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
          <h3 className="text-base font-bold text-white">No exercises planned for {currentDaySplit}</h3>
          <p className="text-xs text-white/50 max-w-xs mx-auto leading-relaxed">
            Auto-fill a curated video-backed routine or pick activities individually.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="prominent"
              icon={<Sparkle size={16} weight="fill" />}
              onClick={handleAutoFillRoutine}
            >
              Auto-Fill Video Routine
            </Button>
            <Button
              variant="glass"
              icon={<Plus size={16} weight="bold" />}
              onClick={openAddExerciseModal}
            >
              Pick Exercise
            </Button>
          </div>
        </div>
      ) : (
        <GroupedList className="mt-3">
          {currentExercises.map((ex, i) => (
            <ListRow
              key={ex.id || i}
              icon={<Barbell size={18} weight="duotone" />}
              title={ex.name}
              subtitle={
                ex.trackingMode === 'time'
                  ? (() => {
                      const sec = ex.durationSec || 60;
                      const mins = Number((sec / 60).toFixed(1));
                      return `${ex.sets || 3} sets × ${sec}s (${mins}m)`;
                    })()
                  : `${ex.sets || 3} sets × ${ex.reps || 30} reps${
                      ex.weight ? ` • ${ex.weight} kg` : ''
                    }`
              }
              onClick={() =>
                setVideoModalTarget({
                  open: true,
                  name: ex.name,
                  catalogId: ex.catalogId,
                  howTo: ex.howTo,
                })
              }
              trailing={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setVideoModalTarget({
                        open: true,
                        name: ex.name,
                        catalogId: ex.catalogId,
                        howTo: ex.howTo,
                      });
                    }}
                    aria-label={`Watch ${ex.name} video`}
                    className="w-7 h-7 rounded-full glass-flat flex items-center justify-center transition-colors cursor-pointer"
                    style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  >
                    <Play size={13} weight="fill" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteExercise(ex.id);
                    }}
                    aria-label={`Remove ${ex.name}`}
                    className="p-1.5 rounded-full text-white/30 hover:text-[var(--app-accent-text,#93C5FD)] transition-colors cursor-pointer"
                  >
                    <Trash size={16} />
                  </button>
                </div>
              }
              showSeparator={i < currentExercises.length - 1}
            />
          ))}
        </GroupedList>
      )}

      {/* Add Exercise Modal Sheet */}
      <Sheet
        isOpen={exerciseModalOpen}
        onClose={() => setExerciseModalOpen(false)}
        detent="full"
        title={`Add Activity to ${currentDaySplit}`}
      >
        <div className="space-y-4 py-2 text-white">
          <ActivityVideoBrowser
            title="Pick From Video-Backed Catalog"
            initialCategory={(() => {
              const upperSplit = currentDaySplit.toUpperCase();
              if (upperSplit.includes('CARDIO') || upperSplit.includes('HIIT')) return 'cardio';
              if (upperSplit.includes('PULL') || upperSplit.includes('BACK')) return 'pull';
              if (upperSplit.includes('LEG') || upperSplit.includes('LOWER')) return 'legs';
              if (upperSplit.includes('SHOULDER') || upperSplit.includes('DELT')) return 'shoulders';
              if (upperSplit.includes('ARM') || upperSplit.includes('BICEP') || upperSplit.includes('TRICEP')) return 'arms';
              if (upperSplit.includes('CORE') || upperSplit.includes('ABS')) return 'core';
              if (upperSplit.includes('MOBIL') || upperSplit.includes('STRETCH')) return 'mobility';
              return 'push';
            })()}
            onSelectVideo={(item) =>
              setVideoModalTarget({
                open: true,
                name: item.name,
                catalogId: item.id,
                howTo: item.howToDoIt[0],
              })
            }
            onAddExercise={(item) => {
              void handleAddCatalogExercise(item);
            }}
          />

          <div className="glass-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-white/50">
                Or Add Custom Exercise Manually
              </div>
              <div className="flex items-center gap-1 rounded-full bg-[#101015] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNewExMode('reps');
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold transition-colors cursor-pointer ${
                    newExMode === 'reps' ? 'glass-tile' : 'text-white/55'
                  }`}
                  style={newExMode === 'reps' ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
                >
                  Reps (3 × 30)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNewExMode('time');
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold transition-colors cursor-pointer ${
                    newExMode === 'time' ? 'glass-tile' : 'text-white/55'
                  }`}
                  style={newExMode === 'time' ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
                >
                  Cardio (Min → Sec)
                </button>
              </div>
            </div>
            <TextField
              label="Exercise Name"
              value={newExName}
              onChange={(e) => {
                const v = e.target.value;
                setNewExName(v);
                const cat = findExactCatalogExercise(v);
                if (cat?.trackingMode === 'time') {
                  setNewExMode('time');
                  setNewExMinutes(String(Math.max(1, Math.round((cat.defaults.durationSec || 60) / 60))));
                }
              }}
              placeholder="e.g. Jumping Jacks or Dumbbell Bench Press"
            />

            {newExMode === 'time' ? (
              <div className="grid grid-cols-2 gap-2">
                <TextField
                  label="Sets"
                  value={newExSets}
                  onChange={(e) => setNewExSets(e.target.value)}
                  type="number"
                  placeholder="3"
                />
                <TextField
                  label={`Duration (Min → ${Math.max(15, Math.round((parseFloat(newExMinutes) || 1) * 60))}s)`}
                  value={newExMinutes}
                  onChange={(e) => setNewExMinutes(e.target.value)}
                  type="number"
                  placeholder="1"
                />
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <TextField
                  label="Sets"
                  value={newExSets}
                  onChange={(e) => setNewExSets(e.target.value)}
                  type="number"
                  placeholder="3"
                />
                <TextField
                  label="Reps"
                  value={newExReps}
                  onChange={(e) => setNewExReps(e.target.value)}
                  type="number"
                  placeholder="30"
                />
                <TextField
                  label="Weight (kg)"
                  value={newExWeight}
                  onChange={(e) => setNewExWeight(e.target.value)}
                  type="number"
                  placeholder="0"
                />
              </div>
            )}

            <div className="flex justify-end pt-1">
              <Button
                variant="prominent"
                onClick={handleAddExercise}
              >
                Add Custom Exercise
              </Button>
            </div>
          </div>
        </div>
      </Sheet>

      <ExerciseVideoModal
        isOpen={videoModalTarget.open}
        onClose={() => setVideoModalTarget((prev) => ({ ...prev, open: false }))}
        exerciseName={videoModalTarget.name}
        catalogId={videoModalTarget.catalogId}
        howTo={videoModalTarget.howTo}
      />
    </div>
  );
}
