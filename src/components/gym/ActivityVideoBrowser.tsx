import React, { useEffect, useMemo, useState } from 'react';
import {
  GYM_CATEGORY_TABS,
  GYM_EXERCISES_CATALOG,
  type GymActivityCategory,
  type GymExerciseCatalogItem,
} from '../../data/gymExercisesCatalog';
import {
  Barbell,
  Clock,
  Flame,
  MagnifyingGlass,
  Play,
  Plus,
  Sparkle,
} from '../../ui';
import { triggerHaptic } from '../../utils/haptics';

export interface ActivityVideoBrowserProps {
  onSelectVideo: (item: GymExerciseCatalogItem) => void;
  onAddExercise?: (item: GymExerciseCatalogItem) => void;
  initialCategory?: 'all' | GymActivityCategory;
  compact?: boolean;
  title?: string;
}

export function ActivityVideoBrowser({
  onSelectVideo,
  onAddExercise,
  initialCategory = 'cardio',
  compact = false,
  title = 'Activity & Video Guides',
}: ActivityVideoBrowserProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GymActivityCategory>(
    initialCategory
  );
  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GYM_EXERCISES_CATALOG.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.primaryMuscle.toLowerCase().includes(q) ||
        item.equipment.some((eq) => eq.toLowerCase().includes(q)) ||
        item.aliases.some((al) => al.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, query]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: GYM_EXERCISES_CATALOG.length };
    for (const item of GYM_EXERCISES_CATALOG) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, []);

  const displayed = compact ? filtered.slice(0, 12) : filtered;

  return (
    <div className="glass-card p-4 flex flex-col gap-3.5 select-none">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-section-header">{title}</div>
          <div className="text-[11.5px] text-[rgba(235,235,245,0.58)] mt-0.5 truncate">
            Tap any activity to watch its HD MP4 form guide in-app
          </div>
        </div>
        <span
          className="px-2.5 py-1 rounded-full bg-[#15151C] text-[10.5px] font-bold shrink-0"
          style={{ color: 'var(--app-accent-text, #93C5FD)' }}
        >
          {filtered.length} MP4s
        </span>
      </div>

      {/* Category Pill Tabs (Zero layoutId for 120Hz Android smoothness) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {GYM_CATEGORY_TABS.map((tab) => {
          const active = selectedCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setSelectedCategory(tab.id);
              }}
              className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                active
                  ? 'glass-tile shadow-sm'
                  : 'glass-flat text-white/65 hover:text-white'
              }`}
              style={active ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] opacity-60">
                {categoryCounts[tab.id] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Input */}
      <div className="relative">
        <MagnifyingGlass
          size={15}
          weight="bold"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search exercise, muscle, or gear (e.g. Jumping Jacks)"
          className="w-full bg-[#101015] rounded-[14px] pl-9 pr-3 py-2.5 text-[12.5px] text-white placeholder:text-white/35 focus:outline-none"
        />
      </div>

      {/* Refined Borderless Liquid Glass Activity Grid (Zero mounted <video> tags inside list) */}
      {displayed.length === 0 ? (
        <div className="rounded-[18px] bg-[#101015] py-7 px-4 text-center text-xs text-white/50">
          No activities matched "{query}". Try another muscle or switch category to All.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {displayed.map((item) => (
            <div
              key={item.id}
              className="rounded-[18px] bg-[#121218] hover:bg-[#181822] p-3 flex items-center justify-between gap-2.5 transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onSelectVideo(item);
                }}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <div
                  className="w-10 h-10 rounded-[13px] bg-[#191922] flex items-center justify-center shrink-0"
                  style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                >
                  {item.category === 'cardio' ? (
                    <Flame size={18} weight="fill" />
                  ) : item.category === 'mobility' ? (
                    <Sparkle size={18} weight="fill" />
                  ) : (
                    <Barbell size={18} weight="duotone" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-bold text-white truncate">
                    {item.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-white/55 truncate">
                    <span className="truncate">{item.primaryMuscle}</span>
                    <span>•</span>
                    {item.trackingMode === 'time' ? (
                      <span className="inline-flex items-center gap-0.5 shrink-0">
                        <Clock size={10} weight="bold" />
                        {(() => {
                          const sec = item.defaults.durationSec || 60;
                          const mins = Number((sec / 60).toFixed(1));
                          return `${mins}m (${sec}s)`;
                        })()}
                      </span>
                    ) : (
                      <span className="shrink-0">
                        {item.defaults.sets} × {item.defaults.reps}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onSelectVideo(item);
                  }}
                  aria-label={`Watch ${item.name} video`}
                  className="w-8 h-8 rounded-full bg-[#1C1C26] hover:bg-[#262634] flex items-center justify-center transition-colors cursor-pointer"
                  style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                >
                  <Play size={13} weight="fill" />
                </button>

                {onAddExercise && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      onAddExercise(item);
                    }}
                    aria-label={`Add ${item.name} to routine`}
                    className="w-8 h-8 rounded-full bg-[#1C1C26] hover:bg-[#262634] text-white/85 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plus size={14} weight="bold" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {compact && filtered.length > displayed.length && (
        <div className="text-[11px] text-center text-white/45 pt-0.5">
          Showing {displayed.length} of {filtered.length} activities · refine search above to narrow
        </div>
      )}
    </div>
  );
}

