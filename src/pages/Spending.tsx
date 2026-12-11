import React, { useState, useMemo, useCallback, useEffect, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, startOfMonth, endOfMonth, parseISO, isWithinInterval } from 'date-fns';
import type { AppData, CurrencyCode, Expense, MoneyLentItem, RecurringBill } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { formatMoney, resolveCurrency, resolveMonthlyBudget } from '../utils/currency';
import { computeFixedVsDiscretionary, resolveDueRecurringBills } from '../utils/recurringBillsEngine';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import { LargeTitleHeader, Segmented, Button, Sheet, TextField, Plus, SlidersHorizontal } from '../ui';
import DailySpendView from '../features/spending/components/DailySpendView';
const LentBorrowedView = lazy(() => import('../features/spending/components/LentBorrowedView'));
const FixedBillsView = lazy(() => import('../features/spending/components/FixedBillsView'));
const AddExpenseSheet = lazy(() => import('../features/spending/sheets/AddExpenseSheet'));
const AddLentRecordSheet = lazy(() => import('../features/spending/sheets/AddLentRecordSheet'));
const AddRecurringBillSheet = lazy(() => import('../features/spending/sheets/AddRecurringBillSheet'));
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
  const tabParam = searchParams.get('tab');
  const currentTab: 'expenses' | 'bills' | 'lent' =
    tabParam === 'lent' ? 'lent' : tabParam === 'bills' ? 'bills' : 'expenses';

  const setTab = useCallback(
    (newTab: 'expenses' | 'bills' | 'lent') => {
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
  const [isAddBillOpen, setIsAddBillOpen] = useState(false);
  const [hasOpenedBillSheet, setHasOpenedBillSheet] = useState(false);
  const [selectedLentId, setSelectedLentId] = useState<string | null>(null);
  const [hasOpenedEntitySheet, setHasOpenedEntitySheet] = useState(false);

  // Deep-link ?action=new handler (e.g. from Android Launcher shortcut)
  useEffect(() => {
    if (searchParams.get('action') !== 'new') return;
    setHasOpenedExpenseSheet(true);
    setIsAddExpenseOpen(true);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('action');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // Idempotent monthly auto-poster for due fixed bills
  useEffect(() => {
    if (!data.recurringBills || data.recurringBills.length === 0) return;
    const due = resolveDueRecurringBills(data.recurringBills, data.expenses || []);
    if (!due) return;
    void updateData({
      expenses: due.nextExpenses,
      recurringBills: due.nextBills,
    });
  }, [data.recurringBills, data.expenses, updateData]);

  const [lentStatusFilter, setLentStatusFilter] = useState<'all' | 'pending' | 'returned'>('all');
  const [lentDirectionFilter, setLentDirectionFilter] = useState<'all' | 'given' | 'borrowed'>('all');
  const [isBudgetSheetOpen, setIsBudgetSheetOpen] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');
  const showTransactionLists = true;

  const currency = resolveCurrency(data.settings);
  const monthlyBudget = resolveMonthlyBudget(data.settings);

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

  const currentMonthKey = useMemo(() => format(new Date(), 'yyyy-MM'), []);
  const { fixedTotal, discretionaryTotal } = useMemo(
    () => computeFixedVsDiscretionary(data.expenses || [], currentMonthKey),
    [data.expenses, currentMonthKey]
  );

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
        message: `${formatMoney(amount, currency)} logged to Daily Spend`,
        detail: `Category: ${category}`,
        section: 'spending',
      });
    },
    [data.expenses, updateData, showSavedFeedback, currency]
  );

  const handleDeleteExpense = useCallback(
    async (id: string) => {
      const target = (data.expenses || []).find((e) => e.id === id);
      await confirmDelete({
        title: 'Delete Expense?',
        itemName: target ? `${target.note || target.category} (${formatMoney(target.amount, currency)})` : undefined,
        message: 'Remove this transaction from your Daily Spend ledger?',
        section: 'spending',
        onConfirm: async () => {
          await updateData({ expenses: (data.expenses || []).filter((e) => e.id !== id) });
        },
      });
    },
    [data.expenses, updateData, confirmDelete, currency]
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
        message: `${payload.type === 'given' ? 'Lent' : 'Borrowed'} ${formatMoney(payload.amount, currency)}`,
        section: 'spending',
      });
    },
    [data.moneyLent, updateData, showSavedFeedback, currency]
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
        message: `${formatMoney(edits.amount, currency)} (${edits.type === 'given' ? 'Lent' : 'Borrowed'})`,
        section: 'spending',
      });
    },
    [data.moneyLent, updateData, showEditedFeedback, currency]
  );

  const handleDeleteLentItem = useCallback(
    async (id: string) => {
      const target = (data.moneyLent || []).find((i) => i.id === id);
      await confirmDelete({
        title: 'Delete Lending Record?',
        itemName: target ? `${target.personName} · ${formatMoney(target.amount, currency)}` : undefined,
        message: 'Permanently delete this lent/borrowed entry?',
        section: 'spending',
        onConfirm: async () => {
          await updateData({ moneyLent: (data.moneyLent || []).filter((i) => i.id !== id) });
          setSelectedLentId((prev) => (prev === id ? null : prev));
        },
      });
    },
    [data.moneyLent, updateData, confirmDelete, currency]
  );

  const handleChangeCurrency = useCallback(
    async (nextCurrency: CurrencyCode) => {
      if (nextCurrency === currency) return;
      triggerHaptic('selection');
      await updateData({
        settings: {
          ...data.settings,
          currency: nextCurrency,
        },
      });
    },
    [currency, data.settings, updateData]
  );

  const handleSaveBudget = useCallback(async () => {
    const parsed = Number(budgetDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    triggerHaptic('success');
    await updateData({
      settings: {
        ...data.settings,
        monthlyBudget: Math.round(parsed),
      },
    });
    setIsBudgetSheetOpen(false);
  }, [budgetDraft, data.settings, updateData]);

  const openAddBill = useCallback(() => {
    triggerHaptic('light');
    setHasOpenedBillSheet(true);
    setIsAddBillOpen(true);
  }, []);

  const handleAddRecurringBill = useCallback(
    async (payload: {
      title: string;
      amount: number;
      category: string;
      billingDay: number;
      autoPost: boolean;
    }) => {
      const bill: RecurringBill = {
        id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: payload.title,
        amount: payload.amount,
        category: payload.category,
        billingDay: payload.billingDay,
        autoPost: payload.autoPost,
        active: true,
        createdAt: new Date().toISOString(),
      };
      await updateData({ recurringBills: [bill, ...(data.recurringBills || [])] });
      showSavedFeedback({
        title: 'Fixed Bill Saved',
        itemName: payload.title,
        message: `${formatMoney(payload.amount, currency)} on day ${payload.billingDay} monthly`,
        section: 'spending',
      });
    },
    [data.recurringBills, updateData, showSavedFeedback, currency]
  );

  const handleToggleBillActive = useCallback(
    async (bill: RecurringBill) => {
      triggerHaptic('selection');
      const next = (data.recurringBills || []).map((b) =>
        b.id === bill.id ? { ...b, active: !b.active } : b
      );
      await updateData({ recurringBills: next });
    },
    [data.recurringBills, updateData]
  );

  const handleManualPostBill = useCallback(
    async (bill: RecurringBill) => {
      if (bill.lastPostedMonth === currentMonthKey) return;
      triggerHaptic('success');
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const exp: Expense = {
        id: `exp_bill_${bill.id}_${currentMonthKey}`,
        amount: bill.amount,
        category: bill.category,
        note: `${bill.title} (Fixed Bill)`,
        date: todayStr,
        billingType: 'fixed',
        recurringBillId: bill.id,
      };
      const nextBills = (data.recurringBills || []).map((b) =>
        b.id === bill.id ? { ...b, lastPostedMonth: currentMonthKey } : b
      );
      await updateData({
        expenses: [exp, ...(data.expenses || [])],
        recurringBills: nextBills,
      });
      showSavedFeedback({
        title: 'Bill Posted',
        itemName: bill.title,
        message: `${formatMoney(bill.amount, currency)} logged to Daily Spend`,
        section: 'spending',
      });
    },
    [currentMonthKey, data.recurringBills, data.expenses, updateData, showSavedFeedback, currency]
  );

  const handleDeleteBill = useCallback(
    async (id: string) => {
      const target = (data.recurringBills || []).find((b) => b.id === id);
      await confirmDelete({
        title: 'Delete Fixed Bill?',
        itemName: target ? `${target.title} (${formatMoney(target.amount, currency)})` : undefined,
        message: 'Future auto-posts for this bill will stop. Past logged expenses stay in history.',
        section: 'spending',
        onConfirm: async () => {
          await updateData({ recurringBills: (data.recurringBills || []).filter((b) => b.id !== id) });
        },
      });
    },
    [data.recurringBills, updateData, confirmDelete, currency]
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
        title={currentTab === 'expenses' ? 'Spending' : currentTab === 'bills' ? 'Fixed Bills' : 'Lent & Borrowed'}
        subtitle={
          currentTab === 'expenses'
            ? `${formatMoney(monthTotal, currency)} spent · Budget ${formatMoney(monthlyBudget, currency)}`
            : currentTab === 'bills'
              ? `${(data.recurringBills || []).length} monthly recurring bill${(data.recurringBills || []).length === 1 ? '' : 's'}`
              : `Lent ${formatMoney(totalGivenPending, currency)} · Debt ${formatMoney(totalBorrowedPending, currency)}`
        }
        actions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setBudgetDraft(String(monthlyBudget));
                setIsBudgetSheetOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-full glass-tile text-[11px] font-bold text-white/85 hover:text-white flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              title="Currency & Monthly Budget"
            >
              <SlidersHorizontal size={13} weight="bold" />
              <span>{currency}</span>
            </button>
            {currentTab === 'expenses' ? (
              <Button variant="glass" size="sm" onClick={openAddExpense} icon={<Plus size={14} weight="bold" />}>
                Add
              </Button>
            ) : currentTab === 'bills' ? (
              <Button variant="glass" size="sm" onClick={openAddBill} icon={<Plus size={14} weight="bold" />}>
                Add
              </Button>
            ) : (
              <Button variant="glass" size="sm" onClick={openAddLent} icon={<Plus size={14} weight="bold" />}>
                Add
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-col gap-3 pb-2">
        <Segmented<'expenses' | 'bills' | 'lent'>
          options={[
            { value: 'expenses', label: 'Daily Spend' },
            { value: 'bills', label: 'Fixed Bills' },
            { value: 'lent', label: 'Lent & Debt' },
          ]}
          value={currentTab}
          onChange={setTab}
        />

        {currentTab === 'expenses' ? (
          <DailySpendView
            expenses={data.expenses || EMPTY_EXPENSES}
            currency={currency}
            monthTotal={monthTotal}
            fixedTotal={fixedTotal}
            discretionaryTotal={discretionaryTotal}
            todayTotal={todayTotal}
            monthlyBudget={monthlyBudget}
            budgetPercent={budgetPercent}
            categoryBreakdown={categoryBreakdown}
            showTransactionLists={showTransactionLists}
            onOpenAddExpense={openAddExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        ) : currentTab === 'bills' ? (
          <Suspense fallback={null}>
            <FixedBillsView
              bills={data.recurringBills || []}
              currency={currency}
              currentMonthKey={currentMonthKey}
              onOpenAddBill={openAddBill}
              onToggleBillActive={handleToggleBillActive}
              onManualPostBill={handleManualPostBill}
              onDeleteBill={handleDeleteBill}
            />
          </Suspense>
        ) : (
          <Suspense fallback={null}>
            <LentBorrowedView
              totalAllCount={(data.moneyLent || EMPTY_LENT_ITEMS).length}
              currency={currency}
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
            currency={currency}
            onSave={handleAddExpense}
          />
        </Suspense>
      )}

      {hasOpenedLentSheet && (
        <Suspense fallback={null}>
          <AddLentRecordSheet
            isOpen={isAddLentOpen}
            onClose={() => setIsAddLentOpen(false)}
            currency={currency}
            onSave={handleAddLentItem}
          />
        </Suspense>
      )}

      {hasOpenedBillSheet && (
        <Suspense fallback={null}>
          <AddRecurringBillSheet
            isOpen={isAddBillOpen}
            onClose={() => setIsAddBillOpen(false)}
            currency={currency}
            onSave={handleAddRecurringBill}
          />
        </Suspense>
      )}

      {isBudgetSheetOpen && (
        <Sheet
          isOpen={isBudgetSheetOpen}
          onClose={() => setIsBudgetSheetOpen(false)}
          detent="half"
          title="Currency & Budget"
        >
          <div className="flex flex-col gap-4 py-1.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
                Display Currency (Default INR)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['INR', 'USD'] as const).map((code) => {
                  const active = currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleChangeCurrency(code)}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition-colors cursor-pointer ${
                        active ? 'bg-[#1B1B20]' : 'glass-tile text-[rgba(235,235,245,0.65)]'
                      }`}
                      style={active ? { color: 'var(--app-accent-text, #38BDF8)' } : undefined}
                    >
                      {code === 'INR' ? '₹ INR (Rupees)' : '$ USD (Dollars)'}
                    </button>
                  );
                })}
              </div>
            </div>

            <TextField
              label={`Monthly Budget (${currency})`}
              type="number"
              value={budgetDraft}
              onChange={(e) => setBudgetDraft(e.target.value)}
              placeholder={currency === 'USD' ? '500' : '10000'}
            />

            <Button variant="prominent" className="w-full" onClick={handleSaveBudget}>
              Save Budget
            </Button>
          </div>
        </Sheet>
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
