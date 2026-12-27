import React, { useState, useEffect, useMemo, useRef, startTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import type { AppData, DailyFuelBoost, Exercise, WorkoutLog } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { triggerConfettiBurst } from '../utils/confetti';
import { computePostWorkoutFuelBoost } from '../utils/crossDomainCorrelations';
import { ExerciseVideoModal } from '../components/gym/ExerciseVideoModal';
import {
  buildDefaultRoutineForSplit,
  resolveGymExerciseGuide,
} from '../utils/exerciseVideoResolver';
import {
  Button,
  Stepper,
  Ring,
  Badge,
  Sheet,
  GroupedList,
  ListRow,
  Barbell,
  ForkKnife,
  Check,
  Play,
  Pause,
  Clock,
  ArrowCounterClockwise,
} from '../ui';

interface GymWorkoutProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

export default function GymWorkout({ data, updateData }: GymWorkoutProps) {
  const navigate = useNavigate();
  const todayDay = format(new Date(), 'EEEE');
  const todayDate = format(new Date(), 'yyyy-MM-dd');

  // Active workout plan
  const activePlan = useMemo(() => {
    const dayMap: Record<string, string> = {
      Monday: 'Mon',
      Tuesday: 'Tue',
      Wednesday: 'Wed',
      Thursday: 'Thu',
      Friday: 'Fri',
      Saturday: 'Sat',
      Sunday: 'Sun',
    };
    const short = dayMap[todayDay] || 'Mon';
    const found = (data.workoutPlans || []).find((p) => p.day === short);
    if (found && Array.isArray(found.exercises) && found.exercises.length > 0) {
      return found;
    }
    const splitType = found?.type && found.type !== 'REST' ? found.type : 'PUSH';
    return {
      day: short,
      type: splitType,
      exercises: buildDefaultRoutineForSplit(splitType),
    };
  }, [data.workoutPlans, todayDay]);

  const [currentExIndex, setCurrentExIndex] = useState(0);
  const [currentSetIndex, setCurrentSetIndex] = useState(0);

  const currentExercise: Exercise = useMemo(
    () =>
      activePlan.exercises[currentExIndex] || {
        id: 'fallback_db_bench',
        name: 'Dumbbell Bench Press',
        catalogId: 'dumbbell-bench-press',
        trackingMode: 'weighted',
        sets: 3,
        reps: 30,
        weight: 20,
      },
    [activePlan.exercises, currentExIndex]
  );

  const resolvedGuide = useMemo(
    () =>
      resolveGymExerciseGuide({
        name: currentExercise.name,
        catalogId: currentExercise.catalogId,
        howTo: currentExercise.howTo,
      }),
    [currentExercise.name, currentExercise.catalogId, currentExercise.howTo]
  );

  const trackingMode =
    currentExercise.trackingMode ||
    resolvedGuide.catalogItem?.trackingMode ||
    'weighted';
  const targetIntervalSec =
    currentExercise.durationSec ||
    resolvedGuide.catalogItem?.defaults.durationSec ||
    60;

  const [weight, setWeight] = useState(currentExercise.weight || 0);
  const [reps, setReps] = useState(currentExercise.reps || 30);
  const [intervalDuration, setIntervalDuration] = useState(targetIntervalSec);
  const [intervalRemaining, setIntervalRemaining] = useState(targetIntervalSec);
  const [isIntervalRunning, setIsIntervalRunning] = useState(false);

  const [videoModalTarget, setVideoModalTarget] = useState<{
    open: boolean;
    name: string;
    catalogId?: string;
    howTo?: string;
  }>({
    open: false,
    name: '',
  });

  // Sync state when exercise changes
  useEffect(() => {
    setWeight(currentExercise.weight ?? 0);
    setReps(currentExercise.reps || 30);
    setIntervalDuration(targetIntervalSec);
    setIntervalRemaining(targetIntervalSec);
    setIsIntervalRunning(false);
  }, [currentExIndex, currentExercise, targetIntervalSec]);

  // Rest Timer State
  const [isResting, setIsResting] = useState(false);
  const [restSeconds, setRestSeconds] = useState(60);
  const [restDuration, setRestDuration] = useState(60);

  // Completed sets tracker
  const [completedSets, setCompletedSets] = useState<
    Record<string, Array<{ reps: number; weight: number }>>
  >({});

  const [isListSheetOpen, setIsListSheetOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [suggestedBoost, setSuggestedBoost] = useState<DailyFuelBoost | null>(null);
  const [boostApplied, setBoostApplied] = useState(false);
  const [loggedSetsTotal, setLoggedSetsTotal] = useState(0);
  const workoutStartMsRef = useRef<number>(Date.now());

  // Rest timer interval with haptic cues at 10s, 3s, 0s
  useEffect(() => {
    if (!isResting) return;
    const interval = setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          triggerHaptic('milestone');
          setIsResting(false);
          return 0;
        }
        if (prev === 10 || prev === 3 || prev === 2) {
          triggerHaptic('light');
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isResting]);

  // Timed cardio / mobility active interval timer (pauses cleanly when Video Modal opens)
  useEffect(() => {
    if (!isIntervalRunning || videoModalTarget.open) return;
    const timer = setInterval(() => {
      setIntervalRemaining((prev) => {
        if (prev <= 1) {
          triggerHaptic('milestone');
          setIsIntervalRunning(false);
          return 0;
        }
        if (prev === 10 || prev === 3 || prev === 2) {
          triggerHaptic('light');
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isIntervalRunning, videoModalTarget.open]);

  const handleCompleteSet = () => {
    triggerHaptic('success');
    const exName = currentExercise.name;
    const loggedReps = trackingMode === 'time' ? intervalDuration : reps;
    const loggedWeight = trackingMode === 'time' ? 0 : weight;
    const newSets = [...(completedSets[exName] || []), { reps: loggedReps, weight: loggedWeight }];
    setCompletedSets((prev) => ({ ...prev, [exName]: newSets }));
    setIsIntervalRunning(false);
    setIntervalRemaining(intervalDuration);

    // Adaptive rest timer (25s default for cardio/time, 60s for lifting unless specified)
    const nextRest =
      resolvedGuide.catalogItem?.defaults.restSec ||
      (trackingMode === 'time' ? 25 : 60);
    setRestDuration(nextRest);
    setRestSeconds(nextRest);
    setIsResting(true);

    if (currentSetIndex + 1 < currentExercise.sets) {
      setCurrentSetIndex(currentSetIndex + 1);
    } else if (currentExIndex + 1 < activePlan.exercises.length) {
      setCurrentExIndex(currentExIndex + 1);
      setCurrentSetIndex(0);
    } else {
      // Finished all exercises
      handleFinishWorkout();
    }
  };

  const handleFinishWorkout = async () => {
    triggerHaptic('milestone');
    triggerConfettiBurst();

    const endMs = Date.now();
    // Create WorkoutLog entry
    const newLog: WorkoutLog = {
      id: `log_${endMs}`,
      date: todayDate,
      day: todayDay,
      type: activePlan.type,
      startTime: workoutStartMsRef.current,
      endTime: endMs,
      isSaved: true,
      exercises: activePlan.exercises.map((ex) => ({
        name: ex.name,
        sets: (completedSets[ex.name] || []).map((s) => ({
          reps: s.reps,
          weight: s.weight,
          completed: true,
        })),
      })),
    };

    const totalCompleted = newLog.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
    setLoggedSetsTotal(totalCompleted);
    const computedBoost = computePostWorkoutFuelBoost(newLog);
    setSuggestedBoost(computedBoost);
    setBoostApplied(
      Boolean(
        data.profile?.dailyFuelBoost?.date === todayDate &&
          data.profile?.dailyFuelBoost?.sourceWorkoutId === newLog.id
      )
    );

    const updatedLogs = [
      newLog,
      ...(data.workoutLogs || []).filter((w) => w.date !== todayDate),
    ];
    await updateData({ workoutLogs: updatedLogs });
    setIsSummaryOpen(true);
  };

  const handleApplyFuelBoost = async () => {
    if (!suggestedBoost) return;
    triggerHaptic('success');
    const baseProfile = data.profile || {
      age: 21,
      height: 175,
      gender: 'male' as const,
      activityLevel: 'moderate' as const,
      goalWeight: 70,
      weightHistory: [],
      currentCalorieTarget: 2200,
      dailyProteinTarget: 140,
    };
    await updateData({
      profile: {
        ...baseProfile,
        dailyFuelBoost: boostApplied ? undefined : suggestedBoost,
      },
    });
    setBoostApplied(!boostApplied);
  };

  return (
    <div className="w-full min-h-[calc(100vh-92px)] bg-black text-white flex flex-col justify-between p-4 pt-2 selection:bg-white/20">
      {/* Exercises Drawer Quick Row */}
      <div className="w-full flex items-center justify-between pt-1">
        <span className="text-xs font-bold uppercase tracking-wider text-[rgba(235,235,245,0.55)]">
          Live Workout HUD
        </span>
        <button
          type="button"
          onClick={() => setIsListSheetOpen(true)}
          className="px-3 py-1.5 rounded-full glass-tile text-xs font-bold text-white active:scale-95 transition-transform cursor-pointer"
          style={{ color: 'var(--app-accent-text, #93C5FD)' }}
        >
          Exercises ({currentExIndex + 1}/{activePlan.exercises.length || 1})
        </button>
      </div>

      {/* Center Immersive HUD Display */}
      <div className="flex-1 flex flex-col items-center justify-center gap-5 py-4 select-none max-w-sm mx-auto w-full">
        {/* Exercise Title, Set Status & Form Video Trigger */}
        <div className="text-center flex flex-col items-center gap-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/45">
            {resolvedGuide.categoryLabel}
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {currentExercise.name}
          </h1>
          <p className="text-sm font-semibold text-[rgba(235,235,245,0.60)]">
            {trackingMode === 'time' ? 'Round' : 'Set'} {currentSetIndex + 1} of {currentExercise.sets}
          </p>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setVideoModalTarget({
                open: true,
                name: currentExercise.name,
                catalogId: currentExercise.catalogId,
                howTo: currentExercise.howTo,
              });
            }}
            className="mt-1 px-3.5 py-1.5 rounded-full glass-tile text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
            style={{ color: 'var(--app-accent-text, #93C5FD)' }}
          >
            <Play size={12} weight="fill" />
            <span>Watch Form Video & Cues</span>
          </button>
        </div>

        {/* Inline "How to Proceed" Guidance Strip */}
        <div className="w-full rounded-[20px] bg-[#121217] p-3.5 space-y-1.5 text-left">
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-wider">
            <span className="whitespace-nowrap shrink-0" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
              How to Proceed
            </span>
            <span className="text-white/45 truncate">
              {activePlan.exercises[currentExIndex + 1]
                ? `Next: ${activePlan.exercises[currentExIndex + 1].name}`
                : 'Final activity'}
            </span>
          </div>
          <p className="text-[12.5px] text-white/85 leading-snug">
            {resolvedGuide.howToDoIt[0]}
          </p>
          <p className="text-[11.5px] text-white/55">
            {resolvedGuide.howToProceed.tempoOrPace}
          </p>
        </div>

        {/* Adaptive Steppers or Cardio Timed Countdown */}
        {trackingMode === 'time' ? (
          <div className="glass-card rounded-[28px] p-4 flex flex-col items-center gap-3 w-full">
            <div className="w-full flex items-center justify-between text-xs font-bold text-[rgba(235,235,245,0.55)]">
              <span className="flex items-center gap-1.5">
                <Clock size={14} weight="bold" />
                <span>CARDIO / TIMED INTERVAL</span>
              </span>
              <span>{intervalDuration}s target</span>
            </div>

            <Ring
              progress={intervalDuration > 0 ? intervalRemaining / intervalDuration : 0}
              size={104}
              strokeWidth={8}
            >
              <span className="text-2xl font-extrabold tabular-nums text-white">
                {intervalRemaining}s
              </span>
            </Ring>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setIsIntervalRunning((v) => !v);
                }}
                className="px-4 py-2 rounded-full glass-tile text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                {isIntervalRunning ? (
                  <>
                    <Pause size={13} weight="fill" />
                    <span>Pause Timer</span>
                  </>
                ) : (
                  <>
                    <Play size={13} weight="fill" />
                    <span>{intervalRemaining < intervalDuration ? 'Resume' : 'Start Timer'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setIsIntervalRunning(false);
                  setIntervalRemaining(intervalDuration);
                }}
                aria-label="Reset timer"
                className="p-2 rounded-full glass-flat text-white/70 hover:text-white cursor-pointer"
              >
                <ArrowCounterClockwise size={15} weight="bold" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-center pt-1">
              {[1, 2, 3, 5].map((mins) => {
                const sec = mins * 60;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setIsIntervalRunning(false);
                      setIntervalDuration(sec);
                      setIntervalRemaining(sec);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                      intervalDuration === sec
                        ? 'glass-tile'
                        : 'bg-[#17171E] text-white/55 hover:text-white'
                    }`}
                    style={
                      intervalDuration === sec
                        ? { color: 'var(--app-accent-text, #93C5FD)' }
                        : undefined
                    }
                  >
                    {mins}m · {sec}s
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* Two Large Display Steppers */}
            <div className="grid grid-cols-1 min-[300px]:grid-cols-2 gap-3 sm:gap-4 w-full">
              {/* Weight Stepper */}
              <div className="glass-card rounded-[28px] p-3 min-[340px]:p-4 flex flex-col items-center gap-3 min-w-0">
                <span className="text-xs font-bold text-[rgba(235,235,245,0.50)]">
                  {trackingMode === 'bodyweight_reps' ? 'ADDED KG (OPT)' : 'WEIGHT (KG)'}
                </span>
                <Stepper
                  value={weight}
                  onChange={setWeight}
                  step={2.5}
                  size="lg"
                />
              </div>

              {/* Reps Stepper */}
              <div className="glass-card rounded-[28px] p-3 min-[340px]:p-4 flex flex-col items-center gap-3 min-w-0">
                <span className="text-xs font-bold text-[rgba(235,235,245,0.50)]">
                  REPS
                </span>
                <Stepper
                  value={reps}
                  onChange={setReps}
                  step={1}
                  size="lg"
                />
              </div>
            </div>

            {/* Ghost text for previous set */}
            <div className="text-xs text-[rgba(235,235,245,0.40)] font-medium text-center">
              Target: {weight > 0 ? `${weight} kg × ` : ''}{reps} reps
            </div>
          </>
        )}

        {/* Circular Rest Timer Overlay (when active) */}
        {isResting && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center gap-2 p-4 rounded-[28px] glass-card w-full"
          >
            <div className="text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
              Rest Timer
            </div>
            <Ring
              progress={restSeconds / restDuration}
              size={84}
              strokeWidth={7}
            >
              <span className="text-2xl font-bold tabular-nums text-white">
                {restSeconds}s
              </span>
            </Ring>
            <button
              type="button"
              onClick={() => setIsResting(false)}
              className="text-xs text-[rgba(235,235,245,0.60)] underline hover:text-white pt-1"
            >
              Skip rest
            </button>
          </motion.div>
        )}
      </div>

      {/* Bottom Action Controls */}
      <div
        className="flex flex-col gap-2 max-w-sm mx-auto w-full"
        style={{ paddingBottom: 'max(var(--safe-bottom), 16px)' }}
      >
        <Button
          variant="prominent"
          size="lg"
          onClick={handleCompleteSet}
          icon={<Check size={20} weight="bold" />}
        >
          {trackingMode === 'time' ? `Complete Round ${currentSetIndex + 1}` : `Complete Set ${currentSetIndex + 1}`}
        </Button>

        <Button
          variant="plain"
          tint="rgba(235,235,245,0.60)"
          size="md"
          onClick={handleFinishWorkout}
        >
          Finish Workout Early
        </Button>
      </div>

      {/* Exercise List Sheet */}
      <Sheet
        isOpen={isListSheetOpen}
        onClose={() => setIsListSheetOpen(false)}
        detent="half"
        title="Workout Routine"
      >
        <GroupedList>
          {activePlan.exercises.map((ex, idx) => {
            const completedCount = (completedSets[ex.name] || []).length;

            return (
              <ListRow
                key={ex.id}
                icon={<Barbell weight="bold" />}
                title={ex.name}
                subtitle={
                  ex.trackingMode === 'time'
                    ? `${ex.sets} rounds • ${ex.durationSec || 45}s`
                    : `${ex.sets} sets • ${ex.weight} kg`
                }
                trailing={
                  <div className="flex items-center gap-2">
                    {completedCount >= ex.sets ? (
                      <span className="font-bold text-xs" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>DONE</span>
                    ) : (
                      <span className="text-xs font-semibold text-white/70">
                        {completedCount}/{ex.sets}
                      </span>
                    )}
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
                      className="w-7 h-7 rounded-full bg-[#1C1C24] flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                    >
                      <Play size={11} weight="fill" />
                    </button>
                  </div>
                }
                onClick={() => {
                  setCurrentExIndex(idx);
                  setCurrentSetIndex(0);
                  setIsListSheetOpen(false);
                }}
              />
            );
          })}
        </GroupedList>
      </Sheet>

      {/* Workout Complete Summary Sheet */}
      <Sheet
        isOpen={isSummaryOpen}
        onClose={() => startTransition(() => { navigate('/gym'); })}
        detent="half"
        title="Workout Complete!"
      >
        <div className="flex flex-col items-center gap-3.5 py-2 text-center">
          <Badge count="PR" label={loggedSetsTotal > 0 ? `${loggedSetsTotal} Sets Logged` : 'Workout Finished'} points={12} />
          <h2 className="text-2xl font-bold text-white">{activePlan.type}</h2>
          <p className="text-xs text-[rgba(235,235,245,0.62)]">
            Your sets, reps, and weights have been saved to Gym History.
          </p>

          {suggestedBoost && (
            <div className="w-full glass-card rounded-[22px] p-3.5 text-left space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-[9px] bg-[#1B1B20] flex items-center justify-center shrink-0" style={{ color: '#4ADE80' }}>
                    <ForkKnife size={15} weight="bold" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-white truncate">
                      Post-Workout Fuel Bridge
                    </div>
                    <div className="text-[11px] font-semibold tabular-nums" style={{ color: '#4ADE80' }}>
                      +{suggestedBoost.extraCalories} kcal · +{suggestedBoost.extraProtein}g protein today
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApplyFuelBoost}
                  className="px-3 py-1.5 rounded-full text-[11.5px] font-bold shrink-0 cursor-pointer active:scale-95 transition-transform bg-[#1B1B20]"
                  style={{ color: boostApplied ? '#4ADE80' : '#FFA94D' }}
                >
                  {boostApplied ? 'Boost Active' : 'Boost Today'}
                </button>
              </div>
            </div>
          )}

          <div className="w-full grid grid-cols-2 gap-2.5 pt-2">
            <Button
              variant="glass"
              className="w-full"
              onClick={() => startTransition(() => { navigate('/nutrition'); })}
              icon={<ForkKnife size={16} weight="bold" />}
            >
              Open Nutrition
            </Button>
            <Button
              variant="prominent"
              className="w-full"
              onClick={() => startTransition(() => { navigate('/gym'); })}
            >
              Gym Hub
            </Button>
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
