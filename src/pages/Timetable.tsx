import React, { useState, useEffect, useMemo, startTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, startOfWeek, addDays } from 'date-fns';
import { motion } from 'framer-motion';
import type { AppData, TimetableBlock } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { syncTimetableNotifications } from '../utils/notifications';
import { computeTimetableFreeGaps } from '../utils/crossDomainCorrelations';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import {
  LargeTitleHeader,
  Button,
  Sheet,
  TextField,
  EmptyState,
  CalendarDots,
  Timer,
  Plus,
  Trash,
} from '../ui';

interface TimetableProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Timetable({ data, updateData }: TimetableProps) {
  const navigate = useNavigate();
  const { confirmDelete, showSavedFeedback } = useM3Feedback();
  const todayName = format(new Date(), 'EEEE');
  const todayIndex = DAYS.indexOf(todayName) >= 0 ? DAYS.indexOf(todayName) : 0;
  const [activeDayIndex, setActiveDayIndex] = useState(todayIndex);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');

  const weekDates = useMemo(() => {
    const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
    return DAYS.map((_, idx) => addDays(monday, idx));
  }, []);

  // Defer background timetable notification sync so page entry never competes with UI frames
  useEffect(() => {
    if (!data?.timetable) return;
    const lead = data.settings?.notificationLeadMinutes || 10;
    const timer = setTimeout(() => {
      if ('requestIdleCallback' in window) {
        (window as any).requestIdleCallback(() => {
          syncTimetableNotifications(data.timetable, lead).catch(() => {});
        }, { timeout: 2500 });
      } else {
        syncTimetableNotifications(data.timetable, lead).catch(() => {});
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [data?.timetable, data?.settings?.notificationLeadMinutes]);

  const activeDayName = DAYS[activeDayIndex];

  const dayBlocks = useMemo(() => {
    const list = (data.timetable || []).filter(
      (b) => b.day.toLowerCase() === activeDayName.toLowerCase()
    );
    return list.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [data.timetable, activeDayName]);

  const freeGapsAfterBlock = useMemo(() => {
    const gaps = computeTimetableFreeGaps(dayBlocks, { minGapMinutes: 20 });
    const byEndTime = new Map(gaps.map((g) => [g.startTime, g]));
    return byEndTime;
  }, [dayBlocks]);

  const isCurrentBlock = (block: TimetableBlock) => {
    if (activeDayName !== todayName) return false;
    const nowTime = format(new Date(), 'HH:mm');
    return nowTime >= block.startTime && nowTime <= block.endTime;
  };

  const handleCreateBlock = async () => {
    if (!subject.trim()) return;
    triggerHaptic('success');
    const cleanSubject = subject.trim();
    const newBlock: TimetableBlock = {
      id: `block_${Date.now()}`,
      day: activeDayName,
      subject: cleanSubject,
      startTime,
      endTime,
      room: room.trim() || undefined,
    };
    const updated = [...(data.timetable || []), newBlock];
    await updateData({ timetable: updated });
    setSubject('');
    setRoom('');
    setIsAddOpen(false);
    showSavedFeedback({
      title: 'Class Block Saved',
      itemName: cleanSubject,
      message: `${activeDayName} · ${startTime}–${endTime}`,
      detail: newBlock.room ? `Room: ${newBlock.room}` : undefined,
      section: 'timetable',
    });
  };

  const handleDeleteBlock = async (id: string) => {
    const target = (data.timetable || []).find((b) => b.id === id);
    await confirmDelete({
      title: 'Remove Class Block?',
      itemName: target?.subject,
      message: target ? `Remove ${target.day} (${target.startTime}–${target.endTime}) from timetable?` : undefined,
      section: 'timetable',
      onConfirm: async () => {
        const updated = (data.timetable || []).filter((b) => b.id !== id);
        await updateData({ timetable: updated });
      },
    });
  };

  const handleStartTimer = (block: TimetableBlock, durationMinutes = 50) => {
    triggerHaptic('selection');
    startTransition(() => {
      navigate(
        `/focus?subject=${encodeURIComponent(block.subject)}&duration=${durationMinutes}&source=timetable`
      );
    });
  };

  return (
    <div className="w-full text-white selection:bg-white/20">
      <LargeTitleHeader
        title="Timetable"
        subtitle={`${activeDayName}, ${format(weekDates[activeDayIndex], 'd MMM')} · ${dayBlocks.length} classes`}
        actions={
          <Button
            variant="glass"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            icon={<Plus size={15} weight="bold" />}
          >
            Add
          </Button>
        }
      />

      <div className="flex flex-col gap-3.5 pb-2">
        {/* Horizontal Week Strip */}
        <div className="grid grid-cols-7 gap-1.5 p-1.5 glass-card rounded-full select-none">
          {DAYS.map((day, idx) => {
            const isSelected = idx === activeDayIndex;
            const isCur = idx === todayIndex;

            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveDayIndex(idx);
                }}
                className={`relative flex flex-col items-center justify-center py-2 rounded-full transition-colors cursor-pointer ${
                  isSelected ? 'text-white shadow-md' : 'text-[rgba(235,235,245,0.62)] hover:text-white'
                }`}
                style={
                  isSelected
                    ? { background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }
                    : undefined
                }
              >
                <span className="text-[10px] font-bold uppercase">{SHORT_DAYS[idx]}</span>
                <span
                  className="text-xs font-bold mt-0.5"
                  style={isCur && !isSelected ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
                >
                  {format(weekDates[idx], 'd')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Vertical Timeline of Rounded Pills */}
        {dayBlocks.length === 0 ? (
          <EmptyState
            icon={<CalendarDots weight="bold" />}
            title={`No classes on ${activeDayName}`}
            description="Enjoy your free time or schedule study blocks."
            actionLabel="Add Class"
            onAction={() => setIsAddOpen(true)}
          />
        ) : (
          <div className="flex flex-col gap-3 py-1">
            {dayBlocks.map((block) => {
              const active = isCurrentBlock(block);
              const followingGap = freeGapsAfterBlock.get(block.endTime);

              return (
                <React.Fragment key={block.id}>
                  <motion.div
                    whileTap={{ scale: 0.985 }}
                    className={`w-full rounded-[24px] p-4 flex items-center justify-between gap-3 transition-colors ${
                      active ? 'glass-hero droplet-active' : 'glass-card'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex flex-col items-center justify-center min-w-[50px] pr-3 shrink-0">
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: active ? 'var(--app-accent-text, #A78BFA)' : '#FFFFFF' }}
                        >
                          {block.startTime}
                        </span>
                        <span className="text-[11px] text-[rgba(235,235,245,0.45)] tabular-nums">
                          {block.endTime}
                        </span>
                      </div>
                      <div className="w-px self-stretch bg-white/[0.06] shrink-0" aria-hidden="true" />

                      <div className="flex flex-col min-w-0">
                        <div
                          className="text-[16px] font-bold truncate"
                          style={{ color: active ? 'var(--app-accent-text, #A78BFA)' : '#FFFFFF' }}
                        >
                          {block.subject}
                        </div>
                        <div className="text-[12px] text-[rgba(235,235,245,0.60)] truncate flex items-center gap-2 mt-0.5">
                          {block.room && <span>Room {block.room}</span>}
                          {active && (
                            <span
                              className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1B1B20]"
                              style={{ color: 'var(--app-accent-text, #A78BFA)' }}
                            >
                              LIVE NOW
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="glass"
                        size="sm"
                        onClick={() => handleStartTimer(block)}
                        icon={<Timer size={15} weight="bold" />}
                      >
                        Focus
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(block.id)}
                        className="p-2 rounded-full text-[rgba(235,235,245,0.35)] hover:text-[var(--app-accent-text,#93C5FD)] transition-colors cursor-pointer"
                      >
                        <Trash size={15} weight="bold" />
                      </button>
                    </div>
                  </motion.div>

                  {followingGap && (
                    <div className="glass-flat rounded-[18px] px-3.5 py-2 flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex items-center gap-2">
                        <Timer size={14} weight="bold" style={{ color: 'var(--app-accent-text, #A78BFA)' }} className="shrink-0" />
                        <span className="text-[11.5px] font-medium text-[rgba(235,235,245,0.72)] truncate">
                          Free Window · {followingGap.startTime}–{followingGap.endTime} ({followingGap.gapMinutes}m)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          startTransition(() => {
                            const label = followingGap.nextSubject ? `Prep: ${followingGap.nextSubject}` : 'Study Window';
                            navigate(`/focus?subject=${encodeURIComponent(label)}&duration=${followingGap.recommendedFocusMinutes}&source=gap`);
                          });
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#1B1B20] text-[11px] font-bold shrink-0 cursor-pointer active:scale-95 transition-transform"
                        style={{ color: 'var(--app-accent-text, #A78BFA)' }}
                      >
                        Start {followingGap.recommendedFocusMinutes}m Focus
                      </button>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Class Sheet */}
      <Sheet
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        detent="half"
        title="Add Schedule Class"
      >
        <div className="flex flex-col gap-4 py-2">
          <TextField
            label="Course / Subject Name"
            placeholder="Operating Systems, DBMS..."
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            autoFocus
          />

          <TextField
            label="Room / Hall"
            placeholder="Room 402, CS Lab..."
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Start Time (HH:MM)"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <TextField
              label="End Time (HH:MM)"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>

          <div className="pt-3">
            <Button
              variant="prominent"
              className="w-full"
              disabled={!subject.trim()}
              onClick={handleCreateBlock}
            >
              Save to Timetable
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

