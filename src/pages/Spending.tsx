import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, startOfMonth, endOfMonth, parseISO, isWithinInterval } from 'date-fns';
import type { AppData, Expense, MoneyLentItem } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { LargeTitleHeader, Segmented, Button, Plus } from '../ui';
import DailySpendView from '../features/spending/components/DailySpendView';
import LentBorrowedView from '../features/spending/components/LentBorrowedView';
import AddExpenseSheet from '../features/spending/sheets/AddExpenseSheet';
import AddLentRecordSheet from '../features/spending/sheets/AddLentRecordSheet';
import LentEntityDetailSheet from '../features/spending/sheets/LentEntityDetailSheet';

interface SpendingProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

export default function Spending({ data, updateData }: SpendingProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = (searchParams.get('tab') as 'expenses' | 'lent') || 'expenses';

  const setTab = (newTab: 'expenses' | 'lent') => {
    triggerHaptic('selection');
    setSearchParams(newTab === 'expenses' ? {} : { tab: newTab });
  };

  // ── Section 1: Sheet Mount-on-First-Open State ────────────────────────────
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [hasOpenedExpenseSheet, setHasOpenedExpenseSheet] = useState(false);
  const [isAddLentOpen, setIsAddLentOpen] = useState(false);
  const [hasOpenedLentSheet, setHasOpenedLentSheet] = useState(false);
  const [selectedLentId, setSelectedLentId] = useState<string | null>(null);
  const [hasOpenedEntitySheet, setHasOpenedEntitySheet] = useState(false);

  const [lentStatusFilter, setLentStatusFilter] = useState<'all' | 'pending' | 'returned'>('all');
  const [lentDirectionFilter, setLentDirectionFilter] = useState<'all' | 'given' | 'borrowed'>('all');
  const showTransactionLists = true;

  // ── Section 2: Expense Aggregations ───────────────────────────────────────
  const { monthTotal, todayTotal, categoryBreakdown } = useMemo(() => {
    const nowDate = new Date();
    const start = startOfMonth(nowDate);
    const end = endOfMonth(nowDate);
    const todayStr = format(nowDate, 'yyyy-MM-dd');

    let mTotal = 0;
    let tTotal = 0;
    const catTotals: Record<string, number> = {};

    for (const e of data.expenses || []) {
      if (e.date === todayStr) tTotal += e.amount;
      try {
        if (isWithinInterval(parseISO(e.date), { start, end })) {
          mTotal += e.amount;
          catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
        }
      } catch {
        // skip malformed dates
      }
    }

    return {
      monthTotal: mTotal,
      todayTotal: tTotal,
      categoryBreakdown: Object.entries(catTotals).sort((a, b) => b[1] - a[1]),
    };
  }, [data.expenses]);

  const monthlyBudget = 10000;
  const budgetPercent = Math.min(1, monthTotal / monthlyBudget);

  // ── Section 3: Money Lent & Borrowed Calculations ─────────────────────────
  const {
    totalGivenPending,
    totalBorrowedPending,
    netPending,
    givenCount,
    borrowedCount,
    filteredLentItems,
  } = useMemo(() => {
    const items = data.moneyLent || [];
    let givenSum = 0;
    let borrowedSum = 0;
    let gCount = 0;
    let bCount = 0;

    items.forEach((item) => {
      if (item.status !== 'returned') {
        if (item.type !== 'borrowed') {
          givenSum += item.amount;
          gCount++;
        } else {
          borrowedSum += item.amount;
          bCount++;
        }
      }
    });

    const filtered = items.filter((item) => {
      const matchStatus = lentStatusFilter === 'all' || item.status === lentStatusFilter;
      const itemType = item.type || 'given';
      const matchDirection = lentDirectionFilter === 'all' || itemType === lentDirectionFilter;
      return matchStatus && matchDirection;
    });

    return {
      totalGivenPending: givenSum,
      totalBorrowedPending: borrowedSum,
      netPending: givenSum - borrowedSum,
      givenCount: gCount,
      borrowedCount: bCount,
      filteredLentItems: filtered,
    };
  }, [data.moneyLent, lentStatusFilter, lentDirectionFilter]);

  // ── Section 4: Handlers ───────────────────────────────────────────────────
  const handleAddExpense = useCallback(
    async (amount: number, category: string, note: string) => {
      const newExpense: Expense = {
        id: `exp_${Date.now()}`,
        amount,
        category,
        note: note || undefined,
        date: format(new Date(), 'yyyy-MM-dd'),
      };
      await updateData({ expenses: [newExpense, ...(data.expenses || [])] });
    },
    [data.expenses, updateData]
  );

  const handleDeleteExpense = useCallback(
    async (id: string) => {
      triggerHaptic('error');
      await updateData({ expenses: (data.expenses || []).filter((e) => e.id !== id) });
    },
    [data.expenses, updateData]
  );

  const handleAddLentItem = useCallback(
    async (payload: { personName: string; amount: number; note: string; type: 'given' | 'borrowed' }) => {
      const newItem: MoneyLentItem = {
        id: `lent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        personName: payload.personName,
        amount: payload.amount,
        date: format(new Date(), 'yyyy-MM-dd'),
        note: payload.note || undefined,
        type: payload.type,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      await updateData({ moneyLent: [newItem, ...(data.moneyLent || [])] });
    },
    [data.moneyLent, updateData]
  );

  const selectedLentItem = useMemo(
    () => (data.moneyLent || []).find((i) => i.id === selectedLentId) || null,
    [data.moneyLent, selectedLentId]
  );

  const handleSetLentStatus = useCallback(
    async (item: MoneyLentItem, status: 'pending' | 'returned') => {
      if (item.status === status) return;
      triggerHaptic(status === 'returned' ? 'save' : 'selection');
      const updated: MoneyLentItem[] = (data.moneyLent || []).map((i) =>
        i.id === item.id
          ? {
              ...i,
              status,
              returnedDate: status === 'returned' ? format(new Date(), 'yyyy-MM-dd') : undefined,
            }
          : i
      );
      await updateData({ moneyLent: updated });
    },
    [data.moneyLent, updateData]
  );

  const handleToggleLentStatus = useCallback(
    (item: MoneyLentItem) => {
      handleSetLentStatus(item, item.status === 'pending' ? 'returned' : 'pending');
    },
    [handleSetLentStatus]
  );

  const handleSaveSelectedLentEdits = useCallback(
    async (
      item: MoneyLentItem,
      edits: { personName: string; amount: number; note: string; type: 'given' | 'borrowed' }
    ) => {
      const updated: MoneyLentItem[] = (data.moneyLent || []).map((i) =>
        i.id === item.id
          ? {
              ...i,
              personName: edits.personName,
              amount: edits.amount,
              note: edits.note || undefined,
              type: edits.type,
            }
          : i
      );
      await updateData({ moneyLent: updated });
    },
    [data.moneyLent, updateData]
  );

  const handleDeleteLentItem = useCallback(
    async (id: string) => {
      triggerHaptic('error');
      await updateData({ moneyLent: (data.moneyLent || []).filter((i) => i.id !== id) });
      setSelectedLentId((prev) => (prev === id ? null : prev));
    },
    [data.moneyLent, updateData]
  );

  const openAddExpense = useCallback(() => {
    triggerHaptic('light');
    setHasOpenedExpenseSheet(true);
    setIsAddExpenseOpen(true);
  }, []);

  const openAddLent = useCallback(() => {
    triggerHaptic('light');
    setHasOpenedLentSheet(true);
    setIsAddLentOpen(true);
  }, []);

  const openLentEntitySheet = useCallback((item: MoneyLentItem) => {
    triggerHaptic('selection');
    setHasOpenedEntitySheet(true);
    setSelectedLentId(item.id);
  }, []);

  // ── Section 5: Interface Layout & Lazy Sheets ─────────────────────────────
  return (
    <div className="w-full text-white">
      <LargeTitleHeader
        title={currentTab === 'expenses' ? 'Spending' : 'Lent & Borrowed'}
        subtitle={
          currentTab === 'expenses'
            ? `Rs ${monthTotal} spent · Budget Rs ${monthlyBudget}`
            : `Lent Rs ${totalGivenPending} · Debt Rs ${totalBorrowedPending}`
        }
        actions={
          currentTab === 'expenses' ? (
            <Button variant="glass" size="sm" onClick={openAddExpense} icon={<Plus size={14} weight="bold" />}>
              Add Expense
            </Button>
          ) : (
            <Button variant="glass" size="sm" onClick={openAddLent} icon={<Plus size={14} weight="bold" />}>
              Add Record
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 pb-2">
        <Segmented<'expenses' | 'lent'>
          options={[
            { value: 'expenses', label: 'Daily Spend' },
            { value: 'lent', label: 'Lent & Borrowed' },
          ]}
          value={currentTab}
          onChange={setTab}
        />

        {currentTab === 'expenses' ? (
          <DailySpendView
            expenses={data.expenses || []}
            monthTotal={monthTotal}
            todayTotal={todayTotal}
            monthlyBudget={monthlyBudget}
            budgetPercent={budgetPercent}
            categoryBreakdown={categoryBreakdown}
            showTransactionLists={showTransactionLists}
            onOpenAddExpense={openAddExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        ) : (
          <LentBorrowedView
            totalAllCount={(data.moneyLent || []).length}
            totalGivenPending={totalGivenPending}
            totalBorrowedPending={totalBorrowedPending}
            netPending={netPending}
            givenCount={givenCount}
            borrowedCount={borrowedCount}
            lentDirectionFilter={lentDirectionFilter}
            lentStatusFilter={lentStatusFilter}
            filteredLentItems={filteredLentItems}
            onChangeDirectionFilter={setLentDirectionFilter}
            onChangeStatusFilter={setLentStatusFilter}
            onOpenAddLent={openAddLent}
            onSelectEntity={openLentEntitySheet}
            onToggleStatus={handleToggleLentStatus}
            onDeleteLent={handleDeleteLentItem}
          />
        )}
      </div>

      {hasOpenedExpenseSheet && (
        <AddExpenseSheet
          isOpen={isAddExpenseOpen}
          onClose={() => setIsAddExpenseOpen(false)}
          onSave={handleAddExpense}
        />
      )}

      {hasOpenedLentSheet && (
        <AddLentRecordSheet
          isOpen={isAddLentOpen}
          onClose={() => setIsAddLentOpen(false)}
          onSave={handleAddLentItem}
        />
      )}

      {hasOpenedEntitySheet && (
        <LentEntityDetailSheet
          item={selectedLentItem}
          onClose={() => setSelectedLentId(null)}
          onSetStatus={handleSetLentStatus}
          onSaveEdits={handleSaveSelectedLentEdits}
          onDelete={handleDeleteLentItem}
        />
      )}
    </div>
  );
}
