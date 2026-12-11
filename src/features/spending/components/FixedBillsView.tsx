import React from 'react';
import type { CurrencyCode, RecurringBill } from '../../../types';
import { formatMoney } from '../../../utils/currency';
import { triggerHaptic } from '../../../utils/haptics';
import {
  GroupedList,
  ListRow,
  SwipeActions,
  EmptyState,
  Button,
  Wallet,
  Trash,
  Check,
  Clock,
  ArrowClockwise,
} from '../../../ui';

export interface FixedBillsViewProps {
  bills: RecurringBill[];
  currency: CurrencyCode;
  currentMonthKey: string;
  onOpenAddBill: () => void;
  onToggleBillActive: (bill: RecurringBill) => void;
  onManualPostBill: (bill: RecurringBill) => void;
  onDeleteBill: (id: string) => void;
}

export const FixedBillsView = React.memo(function FixedBillsView({
  bills,
  currency,
  currentMonthKey,
  onOpenAddBill,
  onToggleBillActive,
  onManualPostBill,
  onDeleteBill,
}: FixedBillsViewProps) {
  const monthlyFixedCommitment = bills.reduce(
    (sum, b) => (b.active ? sum + (Number(b.amount) || 0) : sum),
    0
  );
  const postedThisMonthCount = bills.filter((b) => b.lastPostedMonth === currentMonthKey).length;

  return (
    <>
      <div className="w-full glass-hero p-4 rounded-[26px] flex flex-col gap-3 shadow-xl select-none">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.65)] tracking-wider uppercase">
              Monthly Fixed Commitment
            </span>
            <div
              className="text-[26px] leading-tight font-bold tabular-nums tracking-tight mt-1"
              style={{ color: 'var(--app-accent-text, #38BDF8)' }}
            >
              {formatMoney(monthlyFixedCommitment, currency)}
            </div>
          </div>

          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#1B1B20] text-[#4ADE80] shrink-0 tabular-nums">
            {postedThisMonthCount}/{bills.length} posted
          </span>
        </div>

        <p className="text-[11.5px] text-[rgba(235,235,245,0.58)] leading-snug">
          Auto-post bills log automatically once per month on their billing day and stay separated from daily discretionary spend.
        </p>
      </div>

      {bills.length === 0 ? (
        <EmptyState
          icon={<ArrowClockwise weight="bold" />}
          title="No Fixed Bills Added"
          description="Track monthly subscriptions, mess/rent fees, gym membership, or phone bills automatically."
          actionLabel="Add Fixed Bill"
          onAction={() => {
            triggerHaptic('light');
            onOpenAddBill();
          }}
        />
      ) : (
        <GroupedList
          header="Recurring Monthly Bills"
          footer="Swipe to post now or remove. Toggle pause directly on each row."
        >
          {bills.map((bill, idx) => {
            const isPostedThisMonth = bill.lastPostedMonth === currentMonthKey;
            return (
              <SwipeActions
                key={bill.id}
                actions={[
                  ...(!isPostedThisMonth
                    ? [
                        {
                          key: 'post-now',
                          label: 'Post',
                          icon: <Check size={16} weight="bold" />,
                          color: '#4ADE80',
                          onClick: () => onManualPostBill(bill),
                        },
                      ]
                    : []),
                  {
                    key: 'delete',
                    label: 'Delete',
                    icon: <Trash size={16} weight="bold" />,
                    color: '#FB7185',
                    onClick: () => onDeleteBill(bill.id),
                  },
                ]}
              >
                <ListRow
                  icon={<Wallet size={17} weight="bold" />}
                  iconTint={bill.active ? '#38BDF8' : undefined}
                  title={
                    <span className={bill.active ? 'text-white' : 'text-white/45 line-through'}>
                      {bill.title}
                    </span>
                  }
                  subtitle={`${bill.category} · Day ${bill.billingDay} · ${
                    bill.autoPost ? 'Auto-post' : 'Manual'
                  }${isPostedThisMonth ? ' · Posted this month' : ''}`}
                  showSeparator={idx < bills.length - 1}
                  onClick={() => onToggleBillActive(bill)}
                  trailing={
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-white font-bold tabular-nums text-[13px]">
                        {formatMoney(bill.amount, currency)}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-[#1B1B20]"
                        style={{
                          color: !bill.active
                            ? 'rgba(235,235,245,0.45)'
                            : isPostedThisMonth
                              ? '#4ADE80'
                              : '#FBBF24',
                        }}
                      >
                        {!bill.active ? (
                          <span>Paused</span>
                        ) : isPostedThisMonth ? (
                          <>
                            <Check size={10} weight="bold" />
                            <span>Posted</span>
                          </>
                        ) : (
                          <>
                            <Clock size={10} weight="bold" />
                            <span>Scheduled</span>
                          </>
                        )}
                      </span>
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

export default FixedBillsView;

