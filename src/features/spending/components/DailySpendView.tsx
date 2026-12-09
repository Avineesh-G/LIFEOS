import React from 'react';
import type { Expense } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { useWindowedList } from '../../../hooks/useWindowedList';
import {
  GroupedList,
  ListRow,
  SwipeActions,
  ProgressBar,
  EmptyState,
  Wallet,
  Trash,
} from '../../../ui';

// ── Section 1: Daily Expenses & Category Breakdown View ─────────────────────
export interface DailySpendViewProps {
  expenses: Expense[];
  monthTotal: number;
  todayTotal: number;
  monthlyBudget: number;
  budgetPercent: number;
  categoryBreakdown: [string, number][];
  showTransactionLists: boolean;
  onOpenAddExpense: () => void;
  onDeleteExpense: (id: string) => void;
}

export const DailySpendView = React.memo(function DailySpendView({
  expenses,
  monthTotal,
  todayTotal,
  monthlyBudget,
  budgetPercent,
  categoryBreakdown,
  showTransactionLists,
  onOpenAddExpense,
  onDeleteExpense,
}: DailySpendViewProps) {
  const {
    visibleItems: visibleExpenses,
    hasMore: hasMoreExpenses,
    sentinelRef: expensesSentinelRef,
  } = useWindowedList(expenses, expenses.length);

  return (
    <>
      {/* Hero Monthly Ledger Card */}
      <div className="w-full glass-hero p-4 rounded-[26px] flex flex-col gap-3.5 shadow-xl select-none relative overflow-hidden">
        <div className="flex items-start justify-between relative z-10">
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.65)] tracking-wider uppercase">
              Total Monthly Spend
            </span>
            <div
              className="text-[26px] leading-tight font-bold tabular-nums tracking-tight mt-1"
              style={{ color: 'var(--app-accent-text, #93C5FD)' }}
            >
              Rs {monthTotal}{' '}
              <span className="text-[12.5px] font-normal text-[rgba(235,235,245,0.50)]">
                / Rs {monthlyBudget}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[rgba(235,235,245,0.50)]">Today</span>
            <div className="text-[15px] font-bold text-white tabular-nums">
              Rs {todayTotal}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 pt-1 relative z-10">
          <div className="flex justify-between text-[11.5px] font-semibold">
            <span className="text-[rgba(235,235,245,0.60)]">Budget Utilization</span>
            <span className="text-white">{Math.round(budgetPercent * 100)}%</span>
          </div>
          <ProgressBar progress={budgetPercent} height={5} />
        </div>
      </div>

      {/* Category Breakdown */}
      {categoryBreakdown.length > 0 && (
        <div className="w-full glass-card rounded-[24px] p-4 flex flex-col gap-2.5 select-none contain-paint">
          <span className="text-[11px] font-bold text-[rgba(235,235,245,0.65)] uppercase tracking-wider">
            Category Breakdown
          </span>
          <div className="flex flex-col gap-2.5">
            {categoryBreakdown.map(([cat, amt]) => (
              <div key={cat}>
                <div className="flex justify-between text-[12px] font-medium mb-1">
                  <span className="text-white font-semibold">{cat}</span>
                  <span className="tabular-nums font-semibold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                    Rs {amt}{' '}
                    <span className="text-white/55 font-normal">
                      ({Math.round((amt / (monthTotal || 1)) * 100)}%)
                    </span>
                  </span>
                </div>
                <ProgressBar progress={amt / (monthTotal || 1)} height={4} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transaction History (Deferred past initial route commit) */}
      {showTransactionLists &&
        (expenses.length === 0 ? (
          <EmptyState
            icon={<Wallet weight="bold" />}
            title="No Expenses Logged"
            description="Keep track of your coffee, food, groceries and daily purchases."
            actionLabel="Log First Expense"
            onAction={() => {
              triggerHaptic('light');
              onOpenAddExpense();
            }}
          />
        ) : (
          <GroupedList header="Recent Transactions">
            {visibleExpenses.map((exp, idx) => (
              <div key={exp.id} className="lifeos-window-row">
                <SwipeActions
                  actions={[
                    {
                      key: 'delete',
                      label: 'Delete',
                      icon: <Trash size={16} weight="bold" />,
                      color: '#D6708D',
                      onClick: () => onDeleteExpense(exp.id),
                    },
                  ]}
                >
                  <ListRow
                    icon={<Wallet size={17} weight="bold" />}
                    title={exp.note || exp.category}
                    subtitle={`${exp.category} · ${exp.date}`}
                    showSeparator={idx < visibleExpenses.length - 1}
                    trailing={
                      <span className="text-white font-bold tabular-nums text-[13px]">
                        Rs {exp.amount}
                      </span>
                    }
                  />
                </SwipeActions>
              </div>
            ))}
            {hasMoreExpenses && <div ref={expensesSentinelRef} className="h-4" aria-hidden="true" />}
          </GroupedList>
        ))}
    </>
  );
});

export default DailySpendView;

