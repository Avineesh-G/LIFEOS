import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sheet,
  Button,
  Barbell,
  Play,
  Pause,
  ArrowCounterClockwise,
  CheckCircle,
  WarningCircle,
  Clock,
  Flame,
  ListChecks,
  SpinnerGap,
  X,
} from '../../ui';
import { triggerHaptic } from '../../utils/haptics';
import {
  resolveGymExerciseGuide,
  type ResolvedExerciseGuide,
} from '../../utils/exerciseVideoResolver';
import {
  releaseVideoElement,
  resolveCachedOrStreamUrl,
  warmCacheVideoInBackground,
} from '../../utils/exerciseVideoCache';

export interface ExerciseVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  exerciseName: string;
  catalogId?: string;
  howTo?: string;
  primaryActionLabel?: string;
  onPrimaryAction?: (guide: ResolvedExerciseGuide) => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: (guide: ResolvedExerciseGuide) => void;
}

export function ExerciseVideoModal({
  isOpen,
  onClose,
  exerciseName,
  catalogId,
  howTo,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}: ExerciseVideoModalProps) {
  const guide = useMemo(
    () =>
      resolveGymExerciseGuide({
        name: exerciseName,
        catalogId,
        howTo,
      }),
    [exerciseName, catalogId, howTo]
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const [activeSrc, setActiveSrc] = useState<string>('');
  const [usedFallback, setUsedFallback] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<0.5 | 1>(1);
  const [isFromCache, setIsFromCache] = useState(false);
  const [guideTab, setGuideTab] = useState<'howTo' | 'proceed'>('howTo');

  // Reset UI & load verified MP4 stream cleanly when pop-up opens
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!isOpen) {
      releaseVideoElement(videoEl, activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
      setActiveSrc('');
      return;
    }

    let cancelled = false;
    setGuideTab('howTo');
    setPlaybackRate(1);
    setUsedFallback(false);
    setVideoError(null);
    setIsPlaying(true);

    if (!guide.videoUrl) {
      setIsBuffering(false);
      setActiveSrc('');
      return;
    }

    setIsBuffering(true);
    const primaryUrl = guide.videoUrl;

    void resolveCachedOrStreamUrl(primaryUrl).then((resolved) => {
      if (cancelled) {
        if (resolved.objectUrl) URL.revokeObjectURL(resolved.objectUrl);
        return;
      }
      activeObjectUrlRef.current = resolved.objectUrl;
      setIsFromCache(resolved.fromCache);
      setActiveSrc(resolved.src);
      if (!resolved.fromCache) {
        warmCacheVideoInBackground(primaryUrl);
      }
    });

    return () => {
      cancelled = true;
      releaseVideoElement(videoEl, activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    };
  }, [isOpen, guide.videoUrl]);

  // Keep native playbackRate synced smoothly
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeSrc]);

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    triggerHaptic('light');
    if (el.paused) {
      void el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleRestartLoop = () => {
    const el = videoRef.current;
    if (!el) return;
    triggerHaptic('selection');
    el.currentTime = 0;
    void el.play().catch(() => {});
    setIsPlaying(true);
  };

  const handleToggleSpeed = () => {
    triggerHaptic('selection');
    setPlaybackRate((prev) => (prev === 1 ? 0.5 : 1));
  };

  const handleVideoError = () => {
    if (!isOpen) return;
    if (!usedFallback && guide.cdnFallbackUrl && activeSrc !== guide.cdnFallbackUrl) {
      setUsedFallback(true);
      setIsBuffering(true);
      setActiveSrc(guide.cdnFallbackUrl);
      return;
    }
    setIsBuffering(false);
    setVideoError('Unable to stream MP4 clip right now. Check connection to load video.');
  };

  const cat = guide.catalogItem;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={() => {
        releaseVideoElement(videoRef.current, activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
        onClose();
      }}
      detent="full"
      title={
        <div className="flex items-center justify-between gap-2 w-full pr-1">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/50 truncate">
              {guide.categoryLabel}
            </div>
            <div className="text-[17px] font-bold text-white truncate">
              {guide.title}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              releaseVideoElement(videoRef.current, activeObjectUrlRef.current);
              activeObjectUrlRef.current = null;
              onClose();
            }}
            aria-label="Close video guide"
            className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.14] flex items-center justify-center text-white/80 shrink-0 transition-colors cursor-pointer"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
      }
      footer={
        <div className="flex items-center gap-2.5 w-full">
          {primaryActionLabel && onPrimaryAction && (
            <Button
              variant="prominent"
              size="md"
              className="flex-1"
              onClick={() => {
                triggerHaptic('save');
                onPrimaryAction(guide);
              }}
            >
              {primaryActionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button
              variant="glass"
              size="md"
              onClick={() => {
                triggerHaptic('nav');
                onSecondaryAction(guide);
              }}
            >
              {secondaryActionLabel}
            </Button>
          )}
          <Button
            variant={primaryActionLabel ? 'glass' : 'prominent'}
            size="md"
            className={primaryActionLabel ? '' : 'flex-1'}
            onClick={() => {
              triggerHaptic('light');
              releaseVideoElement(videoRef.current, activeObjectUrlRef.current);
              activeObjectUrlRef.current = null;
              onClose();
            }}
          >
            Close
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5 pb-4 text-white">
        {/* ── 1. Mobile Portrait (4:5) In-App MP4 Video Player Container ── */}
        <div className="rounded-[24px] overflow-hidden glass-card shadow-lg w-full max-w-[340px] mx-auto">
          <div className="relative w-full aspect-[4/5] bg-[#08080C] flex items-center justify-center overflow-hidden">
            {isOpen && guide.hasVerifiedVideo && activeSrc && !videoError ? (
              <>
                <video
                  ref={videoRef}
                  key={activeSrc}
                  src={activeSrc}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  onLoadedData={() => {
                    setIsBuffering(false);
                    if (videoRef.current) {
                      videoRef.current.playbackRate = playbackRate;
                      void videoRef.current.play().catch(() => {});
                    }
                  }}
                  onCanPlay={() => setIsBuffering(false)}
                  onWaiting={() => setIsBuffering(true)}
                  onPlaying={() => {
                    setIsBuffering(false);
                    setIsPlaying(true);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onError={handleVideoError}
                  className="w-full h-full object-cover"
                />

                {isBuffering && (
                  <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 pointer-events-none">
                    <SpinnerGap
                      size={28}
                      weight="bold"
                      className="animate-spin"
                      style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                    />
                    <span className="text-[11.5px] font-semibold text-white/75">
                      Loading Mobile MP4 demonstration...
                    </span>
                  </div>
                )}

                {/* Crisp Status Pill (Top Left) */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 text-[10.5px] font-bold text-white/90">
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: '#4ADE80' }}
                  />
                  <span>{isFromCache ? 'Cached Mobile MP4' : 'Mobile MP4'}</span>
                </div>
              </>
            ) : (
              <div className="px-6 py-8 text-center flex flex-col items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#18181F] flex items-center justify-center text-white/60">
                  {videoError ? (
                    <WarningCircle size={22} weight="duotone" />
                  ) : (
                    <Barbell size={22} weight="duotone" />
                  )}
                </div>
                <div className="text-sm font-bold text-white">
                  {videoError
                    ? 'Video Stream Unavailable'
                    : 'Custom Activity (No Backend MP4 Mapped)'}
                </div>
                <p className="text-xs text-white/55 max-w-xs leading-relaxed">
                  {videoError ||
                    `To avoid showing an incorrect exercise clip, LifeOS only plays verified exact-match videos. Follow the step-by-step form guide below for ${guide.title}.`}
                </p>
                {videoError && guide.videoUrl && (
                  <Button
                    variant="glass"
                    size="sm"
                    onClick={() => {
                      setVideoError(null);
                      setUsedFallback(false);
                      setIsBuffering(true);
                      setActiveSrc(guide.videoUrl || '');
                    }}
                  >
                    Retry Stream
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Native-Grade Compact Controls Strip */}
          {guide.hasVerifiedVideo && !videoError && (
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-3.5 py-1.5 rounded-full glass-tile text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause size={13} weight="fill" /> : <Play size={13} weight="fill" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestartLoop}
                  aria-label="Restart loop"
                  className="px-3 py-1.5 rounded-full glass-flat text-xs font-semibold text-white/80 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ArrowCounterClockwise size={13} weight="bold" />
                  <span>Loop</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleToggleSpeed}
                className="px-3 py-1.5 rounded-full glass-flat text-xs font-bold transition-colors cursor-pointer"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                {playbackRate === 0.5 ? '0.5× Form Speed' : '1.0× Live Pace'}
              </button>
            </div>
          )}
        </div>

        {/* ── 2. Quick Muscle & Protocol Chips ── */}
        {cat && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="px-3 py-1 rounded-full glass-tile text-[11px] font-bold"
              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
            >
              {cat.primaryMuscle}
            </span>
            {cat.secondaryMuscles.slice(0, 2).map((m) => (
              <span
                key={m}
                className="px-3 py-1 rounded-full glass-flat text-[11px] font-medium text-white/75"
              >
                {m}
              </span>
            ))}
            <span className="px-3 py-1 rounded-full glass-flat text-[11px] font-medium text-white/65 capitalize">
              {cat.equipment.join(' · ')}
            </span>
            <span className="px-3 py-1 rounded-full glass-flat text-[11px] font-semibold text-white/80 flex items-center gap-1">
              {cat.trackingMode === 'time' ? (
                <>
                  <Clock size={12} weight="bold" />
                  <span>
                    {cat.defaults.sets} × {cat.defaults.durationSec || 45}s
                  </span>
                </>
              ) : (
                <>
                  <Flame size={12} weight="bold" />
                  <span>
                    {cat.defaults.sets} × {cat.defaults.reps} reps
                  </span>
                </>
              )}
            </span>
          </div>
        )}

        {/* ── 3. Interactive Guide Switcher: How to Do It vs How to Proceed ── */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[18px] glass-card">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setGuideTab('howTo');
            }}
            className={`py-2 px-3 rounded-[14px] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              guideTab === 'howTo' ? 'glass-tile' : 'text-white/55 hover:text-white'
            }`}
            style={
              guideTab === 'howTo'
                ? { color: 'var(--app-accent-text, #93C5FD)' }
                : undefined
            }
          >
            <CheckCircle size={14} weight="bold" />
            <span>How to Do It</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setGuideTab('proceed');
            }}
            className={`py-2 px-3 rounded-[14px] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              guideTab === 'proceed' ? 'glass-tile' : 'text-white/55 hover:text-white'
            }`}
            style={
              guideTab === 'proceed'
                ? { color: 'var(--app-accent-text, #93C5FD)' }
                : undefined
            }
          >
            <ListChecks size={14} weight="bold" />
            <span>How to Proceed</span>
          </button>
        </div>

        {/* ── 4. Active Tab Content ── */}
        {guideTab === 'howTo' ? (
          <div className="rounded-[22px] glass-card p-4 flex flex-col gap-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/45">
              Step-by-Step Execution
            </div>
            <div className="flex flex-col gap-2.5">
              {guide.howToDoIt.map((stepText, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <span
                    className="w-6 h-6 rounded-full glass-flat flex items-center justify-center text-[11.5px] font-extrabold shrink-0 mt-0.5"
                    style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  >
                    {idx + 1}
                  </span>
                  <p className="text-[13.5px] leading-relaxed text-white/90">
                    {stepText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="rounded-[20px] glass-card p-3.5 space-y-1">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                Setup & Readiness
              </div>
              <p className="text-[13px] text-white/85 leading-relaxed">
                {guide.howToProceed.setup}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-[20px] glass-card p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Pace & Tempo
                </div>
                <p className="text-[12.5px] text-white/90 leading-relaxed">
                  {guide.howToProceed.tempoOrPace}
                </p>
              </div>
              <div className="rounded-[20px] glass-card p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Breathing Pattern
                </div>
                <p className="text-[12.5px] text-white/90 leading-relaxed">
                  {guide.howToProceed.breathing}
                </p>
              </div>
            </div>

            <div className="rounded-[20px] glass-card p-3.5 space-y-1">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: '#4ADE80' }}
              >
                How to Progress
              </div>
              <p className="text-[13px] text-white/85 leading-relaxed">
                {guide.howToProceed.progression}
              </p>
            </div>

            {guide.howToProceed.avoidMistakes.length > 0 && (
              <div className="rounded-[20px] glass-card p-3.5 space-y-1.5">
                <div
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: '#FBBF24' }}
                >
                  Mistakes to Avoid
                </div>
                <ul className="space-y-1 text-[12.5px] text-white/80">
                  {guide.howToProceed.avoidMistakes.map((m, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-white/40">•</span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

