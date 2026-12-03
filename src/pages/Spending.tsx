import React, { useState, useMemo, useCallback, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, startOfMonth, endOfMonth, parseISO, isWithinInterval } from 'date-fns';
import type { AppData, Expense, MoneyLentItem } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import { LargeTitleHeader, Segmented, Button, Plus } from '../ui';
import DailySpendView from '../features/spending/components/DailySpendView';
const LentBorrowedView = lazy(() => import('../features/spending/components/LentBorrowedView'));
const AddExpenseSheet = lazy(() => import('../features/spending/sheets/AddExpenseSheet'));
const AddLentRecordSheet = lazy(() => import('../features/spending/sheets/AddLentRecordSheet'));
const LentEntityDetailSheet = lazy(() => import('../features/spending/sheets/LentEntityDetailSheet'));

interface SpendingProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

const EMPTY_EXPENSES: Expense[] = [];
const EMPTY_LENT_ITEMS: MoneyLentItem[] = [];

export default function Spending({ data, updateData }: SpendingProps) {
  const { confirmDelete, showSavedFeedback, showEditedFeedback } = useM3Feedback();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = (searchParams.get('tab') as 'expenses' | 'lent') || 'expenses';

  const setTab = useCallback(
    (newTab: 'expenses' | 'lent') => {
      triggerHaptic('selection');
      setSearchParams(newTab === 'expenses' ? {} : { tab: newTab });
    },
    [setSearchParams]
  );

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
      showSavedFeedback({
        title: 'Expense Saved',
        itemName: note || category,
        message: `₹${amount.toLocaleString('en-IN')} logged to Daily Spend`,
        detail: `Category: ${category}`,
        section: 'spending',
      });
    },
    [data.expenses, updateData, showSavedFeedback]
  );

  const handleDeleteExpense = useCallback(
    async (id: string) => {
      const target = (data.expenses || []).find((e) => e.id === id);
      await confirmDelete({
        title: 'Delete Expense?',
        itemName: target ? `${target.note || target.category} (₹${target.amount.toLocaleString('en-IN')})` : undefined,
        message: 'Remove this transaction from your Daily Spend ledger?',
        section: 'spending',
        onConfirm: async () => {
          await updateData({ expenses: (data.expenses || []).filter((e) => e.id !== id) });
        },
      });
    },
    [data.expenses, updateData, confirmDelete]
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
      showSavedFeedback({
        title: 'Record Saved',
        itemName: payload.personName,
        message: `${payload.type === 'given' ? 'Lent' : 'Borrowed'} ₹${payload.amount.toLocaleString('en-IN')}`,
        section: 'spending',
      });
    },
    [data.moneyLent, updateData, showSavedFeedback]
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
      showEditedFeedback({
        title: 'Record Updated',
        itemName: edits.personName,
        message: `₹${edits.amount.toLocaleString('en-IN')} (${edits.type === 'given' ? 'Lent' : 'Borrowed'})`,
        section: 'spending',
      });
    },
    [data.moneyLent, updateData, showEditedFeedback]
  );

  const handleDeleteLentItem = useCallback(
    async (id: string) => {
      const target = (data.moneyLent || []).find((i) => i.id === id);
      await confirmDelete({
        title: 'Delete Lending Record?',
        itemName: target ? `${target.personName} · ₹${target.amount.toLocaleString('en-IN')}` : undefined,
        message: 'Permanently delete this lent/borrowed entry?',
        section: 'spending',
        onConfirm: async () => {
          await updateData({ moneyLent: (data.moneyLent || []).filter((i) => i.id !== id) });
          setSelectedLentId((prev) => (prev === id ? null : prev));
        },
      });
    },
    [data.moneyLent, updateData, confirmDelete]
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
            expenses={data.expenses || EMPTY_EXPENSES}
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
          <Suspense fallback={null}>
            <LentBorrowedView
              totalAllCount={(data.moneyLent || EMPTY_LENT_ITEMS).length}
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
          </Suspense>
        )}
      </div>

      {hasOpenedExpenseSheet && (
        <Suspense fallback={null}>
          <AddExpenseSheet
            isOpen={isAddExpenseOpen}
            onClose={() => setIsAddExpenseOpen(false)}
            onSave={handleAddExpense}
          />
        </Suspense>
      )}

      {hasOpenedLentSheet && (
        <Suspense fallback={null}>
          <AddLentRecordSheet
            isOpen={isAddLentOpen}
            onClose={() => setIsAddLentOpen(false)}
            onSave={handleAddLentItem}
          />
        </Suspense>
      )}

      {hasOpenedEntitySheet && (
        <Suspense fallback={null}>
          <LentEntityDetailSheet
            item={selectedLentItem}
            onClose={() => setSelectedLentId(null)}
            onSetStatus={handleSetLentStatus}
            onSaveEdits={handleSaveSelectedLentEdits}
            onDelete={handleDeleteLentItem}
          />
        </Suspense>
      )}
    </div>
  );
}
