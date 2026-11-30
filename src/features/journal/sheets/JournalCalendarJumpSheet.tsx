import React from 'react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
} from 'date-fns';
import { Sheet, Button, CaretLeft, CaretRight } from '../../../ui';

// ── Section 1: Journal Month Calendar Jump Sheet ────────────────────────────
export interface JournalCalendarJumpSheetProps {
  isOpen: boolean;
  onClose: () => void;
  calendarMonth: Date;
  onChangeMonth: (updater: (prev: Date) => Date) => void;
  selectedDate: string;
  todayStr: string;
  loggedDatesSet: Set<string>;
  accentText: string;
  onJumpToDate: (dateKey: string) => void;
}

export default function JournalCalendarJumpSheet({
  isOpen,
  onClose,
  calendarMonth,
  onChangeMonth,
  selectedDate,
  todayStr,
  loggedDatesSet,
  accentText,
  onJumpToDate,
}: JournalCalendarJumpSheetProps) {
  const mStart = startOfMonth(calendarMonth);
  const mEnd = endOfMonth(mStart);
  const monthGridDays = eachDayOfInterval({
    start: startOfWeek(mStart, { weekStartsOn: 1 }),
    end: endOfWeek(mEnd, { weekStartsOn: 1 }),
  });

  return (
    <Sheet isOpen={isOpen} onClose={onClose} detent="half" title="Jump to Date">
      <div className="space-y-3.5 pb-4 select-none">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => onChangeMonth((m) => subMonths(m, 1))}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.06] text-white hover:bg-white/[0.12]"
            aria-label="Previous month"
          >
            <CaretLeft size={16} weight="bold" />
          </button>
          <span className="text-base font-bold text-white">{format(calendarMonth, 'MMMM yyyy')}</span>
          <button
            type="button"
            onClick={() => onChangeMonth((m) => addMonths(m, 1))}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.06] text-white hover:bg-white/[0.12]"
            aria-label="Next month"
          >
            <CaretRight size={16} weight="bold" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((lbl) => (
            <span key={lbl} className="text-[11px] font-semibold text-[rgba(235,235,245,0.45)] py-1">
              {lbl}
            </span>
          ))}
          {monthGridDays.map((day) => {
            const dateKey = format(day, 'yyyy-MM-dd');
            const inMonth = isSameMonth(day, calendarMonth);
            const isSelected = dateKey === selectedDate;
            const isTodayCell = dateKey === todayStr;
            const hasEntry = loggedDatesSet.has(dateKey);

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToDate(dateKey);
                }}
                className={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isSelected
                    ? 'droplet-active'
                    : inMonth
                    ? 'hover:bg-white/[0.08] text-white'
                    : 'text-[rgba(235,235,245,0.22)]'
                }`}
              >
                <span
                  className="text-xs font-bold tabular-nums"
                  style={isSelected ? { color: accentText } : isTodayCell ? { color: '#FFFFFF' } : undefined}
                >
                  {format(day, 'd')}
                </span>
                <span
                  className="w-1 h-1 rounded-full"
                  style={{ backgroundColor: hasEntry ? accentText : 'transparent' }}
                />
              </button>
            );
          })}
        </div>

        <Button
          variant="glass"
          className="w-full"
          onClick={() => {
            onClose();
            onJumpToDate(todayStr);
          }}
        >
          Jump to Today
        </Button>
      </div>
    </Sheet>
  );
}

