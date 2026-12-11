import React from 'react';
import type { CurrencyCode, MoneyLentItem } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { formatMoney } from '../../../utils/currency';
import {
  GroupedList,
  ListRow,
  SwipeActions,
  EmptyState,
  Trash,
  Check,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  HandCoins,
} from '../../../ui';

// ── Section 1: Money Lent & Borrowed Position Deck & Ledger ─────────────────
export interface LentBorrowedViewProps {
  totalAllCount: number;
  currency: CurrencyCode;
  totalGivenPending: number;
  totalBorrowedPending: number;
  netPending: number;
  givenCount: number;
  borrowedCount: number;
  lentDirectionFilter: 'all' | 'given' | 'borrowed';
  lentStatusFilter: 'all' | 'pending' | 'returned';
  filteredLentItems: MoneyLentItem[];
  onChangeDirectionFilter: (dir: 'all' | 'given' | 'borrowed') => void;
  onChangeStatusFilter: (status: 'all' | 'pending' | 'returned') => void;
  onOpenAddLent: () => void;
  onSelectEntity: (item: MoneyLentItem) => void;
  onToggleStatus: (item: MoneyLentItem) => void;
  onDeleteLent: (id: string) => void;
}

export const LentBorrowedView = React.memo(function LentBorrowedView({
  totalAllCount,
  currency,
  totalGivenPending,
  totalBorrowedPending,
  netPending,
  givenCount,
  borrowedCount,
  lentDirectionFilter,
  lentStatusFilter,
  filteredLentItems,
  onChangeDirectionFilter,
  onChangeStatusFilter,
  onOpenAddLent,
  onSelectEntity,
  onToggleStatus,
  onDeleteLent,
}: LentBorrowedViewProps) {
  return (
    <>
      {/* 1. Hero Multi-Metric Summary Deck */}
      <div className="w-full glass-hero p-4 rounded-[26px] flex flex-col gap-3.5 shadow-xl select-none relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 relative z-10">
          <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.62)] uppercase tracking-wider">
            Overall Net Position
          </span>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/[0.07] text-white/80 tabular-nums">
            {givenCount + borrowedCount} pending
          </span>
        </div>

        <div className="flex items-baseline gap-2.5 flex-wrap relative z-10">
          <span
            className={`text-[26px] leading-tight font-bold tabular-nums tracking-tight ${
              netPending > 0
                ? 'text-[var(--app-accent-text,#93C5FD)]'
                : netPending < 0
                  ? 'text-[#D6708D]'
                  : 'text-white'
            }`}
          >
            {formatMoney(netPending, currency, { signed: true })}
          </span>
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              netPending > 0
                ? 'bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)]'
                : netPending < 0
                  ? 'bg-[#1B1B20] text-[#D6708D]'
                  : 'bg-white/10 text-white/70'
            }`}
          >
            {netPending > 0 ? 'Net Receivable' : netPending < 0 ? 'Net Payable' : 'All Settled'}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 relative z-10">
          <div
            className={`h-1.5 w-full rounded-full relative overflow-hidden ${
              totalGivenPending + totalBorrowedPending > 0 ? 'bg-[#FB7185]/40' : 'bg-white/10'
            }`}
          >
            {totalGivenPending + totalBorrowedPending > 0 && (
              <div
                className="h-full w-full bg-[#4ADE80] transition-transform duration-300 origin-left"
                style={{
                  transform: `scaleX(${totalGivenPending / (totalGivenPending + totalBorrowedPending)})`,
                }}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 items-stretch">
            <div className="p-3 rounded-[18px] glass-tile flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10.5px] font-bold text-[rgba(235,235,245,0.68)] uppercase tracking-wider truncate">
                  To Receive
                </span>
                <div className="w-5 h-5 rounded-full bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)] flex items-center justify-center shrink-0">
                  <ArrowUpRight size={12} weight="bold" />
                </div>
              </div>
              <div className="text-[18px] leading-tight font-bold text-[var(--app-accent-text,#93C5FD)] tabular-nums">
                {formatMoney(totalGivenPending, currency)}
              </div>
              <span className="text-[10.5px] text-[rgba(235,235,245,0.52)] truncate">
                Lent · {givenCount} loan{givenCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="p-3 rounded-[18px] glass-tile flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10.5px] font-bold text-[rgba(235,235,245,0.68)] uppercase tracking-wider truncate">
                  To Pay
                </span>
                <div className="w-5 h-5 rounded-full bg-[#1B1B20] text-[#D6708D] flex items-center justify-center shrink-0">
                  <ArrowDownLeft size={12} weight="bold" />
                </div>
              </div>
              <div className="text-[18px] leading-tight font-bold text-[#D6708D] tabular-nums">
                {formatMoney(totalBorrowedPending, currency)}
              </div>
              <span className="text-[10.5px] text-[rgba(235,235,245,0.52)] truncate">
                Borrowed · {borrowedCount} debt{borrowedCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Direction & Status Filters */}
      <div className="flex flex-col gap-2 select-none">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full glass-flat">
          {(['all', 'given', 'borrowed'] as const).map((dir) => {
            const active = lentDirectionFilter === dir;
            return (
              <button
                key={dir}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeDirectionFilter(dir);
                }}
                className={`py-1.5 px-2 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer touch-manipulation truncate ${
                  active
                    ? 'droplet-active font-bold'
                    : 'text-[rgba(235,235,245,0.64)] hover:text-white'
                }`}
                style={active ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                {dir === 'all' ? 'All Flows' : dir === 'given' ? 'Lent Out' : 'Borrowed'}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full glass-flat">
          {(['all', 'pending', 'returned'] as const).map((st) => {
            const active = lentStatusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeStatusFilter(st);
                }}
                className={`py-1.5 px-2 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer touch-manipulation truncate ${
                  active
                    ? 'droplet-active font-bold'
                    : 'text-[rgba(235,235,245,0.64)] hover:text-white'
                }`}
                style={active ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
              >
                {st === 'all' ? 'All Status' : st === 'pending' ? 'Pending' : 'Returned'}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Debt & Lending Items Ledger */}
      {filteredLentItems.length === 0 ? (
        <EmptyState
          icon={<HandCoins weight="duotone" />}
          title="No Records Found"
          description={
            totalAllCount === 0
              ? 'Log money given to friends or money borrowed from others to track your debts and receivables.'
              : 'No entries match your selected direction or status filters.'
          }
          actionLabel="Add Record"
          onAction={() => {
            triggerHaptic('light');
            onOpenAddLent();
          }}
        />
      ) : (
        <GroupedList
          header="Lent & Borrowed Ledger"
          footer="Tap any person to mark as Returned, edit amount, or delete."
        >
          {filteredLentItems.map((item, idx) => {
            const isGiven = item.type !== 'borrowed';
            const isReturned = item.status === 'returned';

            return (
              <SwipeActions
                key={item.id}
                actions={[
                  {
                    key: 'toggle-status',
                    label: isReturned ? 'Pending' : 'Returned',
                    icon: isReturned ? <Clock size={16} weight="bold" /> : <Check size={16} weight="bold" />,
                    color: isReturned ? '#FACC15' : '#4ADE80',
                    onClick: () => onToggleStatus(item),
                  },
                  {
                    key: 'delete',
                    label: 'Delete',
                    icon: <Trash size={16} weight="bold" />,
                    color: '#FB7185',
                    onClick: () => onDeleteLent(item.id),
                  },
                ]}
              >
                <ListRow
                  icon={isGiven ? <ArrowUpRight size={16} weight="bold" /> : <ArrowDownLeft size={16} weight="bold" />}
                  iconTint={isReturned ? undefined : isGiven ? '#4ADE80' : '#FB7185'}
                  title={
                    <span className={isReturned ? 'line-through text-white/55' : 'text-white'}>
                      {item.personName}
                    </span>
                  }
                  subtitle={`${item.note ? `${item.note} · ` : ''}${isGiven ? 'Lent' : 'Borrowed'} · ${item.date}${
                    isReturned && item.returnedDate ? ` (Returned ${item.returnedDate})` : ''
                  }`}
                  onClick={() => onSelectEntity(item)}
                  showChevron
                  showSeparator={idx < filteredLentItems.length - 1}
                  trailing={
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`font-bold tabular-nums text-[13px] ${
                          isReturned
                            ? 'text-white/45 line-through'
                            : isGiven
                              ? 'text-[var(--app-accent-text,#93C5FD)]'
                              : 'text-[#D6708D]'
                        }`}
                      >
                        {formatMoney(isGiven ? item.amount : -item.amount, currency, { signed: true })}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleStatus(item);
                        }}
                        className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold cursor-pointer active:scale-95 transition-transform touch-manipulation ${
                          isReturned ? 'bg-[#1B1B20] text-[var(--app-accent-text,#93C5FD)]' : ''
                        }`}
                        style={
                          isReturned
                            ? undefined
                            : {
                                backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                                color: 'var(--app-accent-text, #93C5FD)',
                              }
                        }
                        title={isReturned ? 'Mark as Pending' : 'Mark as Returned'}
                      >
                        {isReturned ? (
                          <>
                            <Check size={10} weight="bold" />
                            <span>Returned</span>
                          </>
                        ) : (
                          <>
                            <Clock size={10} weight="bold" />
                            <span>Pending</span>
                          </>
                        )}
                      </button>
                    </div>
                  }
                />
              </SwipeActions>
            );
          })}
        </GroupedList>
      )}
    </>
  );
});

export default LentBorrowedView;

