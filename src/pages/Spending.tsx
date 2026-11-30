import React, { useState, useMemo, useEffect, startTransition } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, startOfMonth, endOfMonth, parseISO, isWithinInterval } from 'date-fns';
import type { AppData, Expense, MoneyLentItem } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  LargeTitleHeader,
  GroupedList,
  ListRow,
  SwipeActions,
  Segmented,
  Button,
  ProgressBar,
  Sheet,
  TextField,
  EmptyState,
  Wallet,
  Plus,
  Trash,
  Check,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  HandCoins,
} from '../ui';

interface SpendingProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Other'];

export default function Spending({ data, updateData }: SpendingProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = (searchParams.get('tab') as 'expenses' | 'lent') || 'expenses';

  const setTab = (newTab: 'expenses' | 'lent') => {
    triggerHaptic('selection');
    setSearchParams(newTab === 'expenses' ? {} : { tab: newTab });
  };

  // Dedicated Sheet visibility states for the two pages
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isAddLentOpen, setIsAddLentOpen] = useState(false);
  const [selectedLentId, setSelectedLentId] = useState<string | null>(null);

  // ── Page 1: Expense Form State ──
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Food');
  const [expenseNote, setExpenseNote] = useState('');

  // ── Page 2: Money Lent & Borrowed Form State ──
  const [lentType, setLentType] = useState<'given' | 'borrowed'>('given');
  const [lentPerson, setLentPerson] = useState('');
  const [lentAmount, setLentAmount] = useState('');
  const [lentNote, setLentNote] = useState('');
  const [lentStatusFilter, setLentStatusFilter] = useState<'all' | 'pending' | 'returned'>('all');
  const [lentDirectionFilter, setLentDirectionFilter] = useState<'all' | 'given' | 'borrowed'>('all');

  // Selected entity edit draft state
  const [editPerson, setEditPerson] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editType, setEditType] = useState<'given' | 'borrowed'>('given');

  // Two-phase progressive hydration: hero budget/flow cards render immediately, lists mount smoothly after dock settles
  const [showTransactionLists, setShowTransactionLists] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      if (!cancelled) {
        startTransition(() => setShowTransactionLists(true));
      }
    }, 160);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  // Single-pass month & today stats for Expenses
  const { monthExpenses, monthTotal, todayTotal, categoryBreakdown } = useMemo(() => {
    const nowDate = new Date();
    const start = startOfMonth(nowDate);
    const end = endOfMonth(nowDate);
    const todayStr = format(nowDate, 'yyyy-MM-dd');

    const mExpenses: Expense[] = [];
    let mTotal = 0;
    let tTotal = 0;
    const catTotals: Record<string, number> = {};

    for (const e of data.expenses || []) {
      if (e.date === todayStr) {
        tTotal += e.amount;
      }
      try {
        if (isWithinInterval(parseISO(e.date), { start, end })) {
          mExpenses.push(e);
          mTotal += e.amount;
          catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
        }
      } catch {
        // skip malformed dates
      }
    }

    const breakdown = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    return {
      monthExpenses: mExpenses,
      monthTotal: mTotal,
      todayTotal: tTotal,
      categoryBreakdown: breakdown,
    };
  }, [data.expenses]);

  const monthlyBudget = 10000;
  const budgetPercent = Math.min(1, monthTotal / monthlyBudget);

  // Money Lent & Borrowed Calculations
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
      const isPending = item.status !== 'returned';
      const isGiven = item.type !== 'borrowed';

      if (isPending) {
        if (isGiven) {
          givenSum += item.amount;
          gCount++;
        } else {
          borrowedSum += item.amount;
          bCount++;
        }
      }
    });

    const filtered = items.filter((item) => {
      const matchStatus =
        lentStatusFilter === 'all' || item.status === lentStatusFilter;
      const itemType = item.type || 'given';
      const matchDirection =
        lentDirectionFilter === 'all' || itemType === lentDirectionFilter;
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

  // ── Expense Handlers ──
  const handleAddExpense = async () => {
    const num = parseFloat(expenseAmount);
    if (isNaN(num) || num <= 0) return;
    triggerHaptic('success');

    const newExpense: Expense = {
      id: `exp_${Date.now()}`,
      amount: num,
      category: expenseCategory,
      note: expenseNote.trim() || undefined,
      date: format(new Date(), 'yyyy-MM-dd'),
    };

    const updated = [newExpense, ...(data.expenses || [])];
    await updateData({ expenses: updated });

    setExpenseAmount('');
    setExpenseNote('');
    setIsAddExpenseOpen(false);
  };

  const handleDeleteExpense = async (id: string) => {
    triggerHaptic('error');
    const updated = (data.expenses || []).filter((e) => e.id !== id);
    await updateData({ expenses: updated });
  };

  // ── Money Lent & Borrowed Handlers ──
  const handleAddLentItem = async () => {
    const num = parseFloat(lentAmount);
    const person = lentPerson.trim();
    if (!person || isNaN(num) || num <= 0) return;
    triggerHaptic('success');

    const newItem: MoneyLentItem = {
      id: `lent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      personName: person,
      amount: num,
      date: format(new Date(), 'yyyy-MM-dd'),
      note: lentNote.trim() || undefined,
      type: lentType,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const updated = [newItem, ...(data.moneyLent || [])];
    await updateData({ moneyLent: updated });

    setLentPerson('');
    setLentAmount('');
    setLentNote('');
    setLentType('given');
    setIsAddLentOpen(false);
  };

  const selectedLentItem = useMemo(
    () => (data.moneyLent || []).find((i) => i.id === selectedLentId) || null,
    [data.moneyLent, selectedLentId]
  );

  const openLentEntitySheet = (item: MoneyLentItem) => {
    triggerHaptic('selection');
    setEditPerson(item.personName);
    setEditAmount(String(item.amount));
    setEditNote(item.note || '');
    setEditType(item.type === 'borrowed' ? 'borrowed' : 'given');
    setSelectedLentId(item.id);
  };

  const handleSetLentStatus = async (item: MoneyLentItem, status: 'pending' | 'returned') => {
    if (item.status === status) return;
    triggerHaptic(status === 'returned' ? 'save' : 'selection');
    const updated: MoneyLentItem[] = (data.moneyLent || []).map((i) => {
      if (i.id === item.id) {
        return {
          ...i,
          status,
          returnedDate: status === 'returned' ? format(new Date(), 'yyyy-MM-dd') : undefined,
        };
      }
      return i;
    });
    await updateData({ moneyLent: updated });
  };

  const handleToggleLentStatus = async (item: MoneyLentItem) => {
    await handleSetLentStatus(item, item.status === 'pending' ? 'returned' : 'pending');
  };

  const handleSaveSelectedLentEdits = async () => {
    if (!selectedLentItem) return;
    const num = parseFloat(editAmount);
    const person = editPerson.trim();
    if (!person || isNaN(num) || num <= 0) return;
    triggerHaptic('success');

    const updated: MoneyLentItem[] = (data.moneyLent || []).map((i) => {
      if (i.id === selectedLentItem.id) {
        return {
          ...i,
          personName: person,
          amount: num,
          note: editNote.trim() || undefined,
          type: editType,
        };
      }
      return i;
    });
    await updateData({ moneyLent: updated });
    setSelectedLentId(null);
  };

  const handleDeleteLentItem = async (id: string) => {
    triggerHaptic('error');
    const updated = (data.moneyLent || []).filter((i) => i.id !== id);
    await updateData({ moneyLent: updated });
    if (selectedLentId === id) setSelectedLentId(null);
  };

  return (
    <div className="w-full text-white">
      {/* ── Dynamic Large Title Header for Each Page ── */}
      <LargeTitleHeader
        title={currentTab === 'expenses' ? 'Spending' : 'Lent & Borrowed'}
        subtitle={
          currentTab === 'expenses'
            ? `Rs ${monthTotal} spent · Budget Rs ${monthlyBudget}`
            : `Lent Rs ${totalGivenPending} · Debt Rs ${totalBorrowedPending}`
        }
        actions={
          currentTab === 'expenses' ? (
            <Button
              variant="glass"
              size="sm"
              onClick={() => {
                triggerHaptic('light');
                setIsAddExpenseOpen(true);
              }}
              icon={<Plus size={14} weight="bold" />}
            >
              Add Expense
            </Button>
          ) : (
            <Button
              variant="glass"
              size="sm"
              onClick={() => {
                triggerHaptic('light');
                setIsAddLentOpen(true);
              }}
              icon={<Plus size={14} weight="bold" />}
            >
              Add Record
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 pb-2">
        {/* ── Sub-Page Navigation Segmented Switcher (Zero truncation labels) ── */}
        <Segmented<'expenses' | 'lent'>
          options={[
            { value: 'expenses', label: 'Daily Spend' },
            { value: 'lent', label: 'Lent & Borrowed' },
          ]}
          value={currentTab}
          onChange={setTab}
        />

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* ── SUB-PAGE 1: DAILY EXPENSES & MONEY ENTRY ── */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {currentTab === 'expenses' ? (
          <>
            {/* 1. Hero Monthly Ledger Card */}
            <div className="w-full glass-hero p-4 rounded-[26px] flex flex-col gap-3.5 shadow-xl select-none relative overflow-hidden">

              <div className="flex items-start justify-between relative z-10">
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.65)] tracking-wider uppercase">
                    Total Monthly Spend
                  </span>
                  <div
                    className="text-[26px] leading-tight font-bold tabular-nums tracking-tight mt-1"
                    style={{ color: 'var(--app-accent-text, #D29B7E)' }}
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

              {/* Budget Progress Bar */}
              <div className="flex flex-col gap-1.5 pt-1 relative z-10">
                <div className="flex justify-between text-[11.5px] font-semibold">
                  <span className="text-[rgba(235,235,245,0.60)]">Budget Utilization</span>
                  <span className="text-white">{Math.round(budgetPercent * 100)}%</span>
                </div>
                <ProgressBar progress={budgetPercent} height={5} color="#30D158" />
              </div>
            </div>

            {/* 2. Category Breakdown */}
            {categoryBreakdown.length > 0 && (
              <div className="w-full glass-card rounded-[24px] p-4 flex flex-col gap-2.5 select-none">
                <span className="text-[11px] font-bold text-[rgba(235,235,245,0.65)] uppercase tracking-wider">
                  Category Breakdown
                </span>
                <div className="flex flex-col gap-2.5">
                  {categoryBreakdown.map(([cat, amt]) => (
                    <div key={cat}>
                      <div className="flex justify-between text-[12px] font-medium mb-1">
                        <span className="text-white font-semibold">{cat}</span>
                        <span className="tabular-nums font-semibold" style={{ color: 'var(--app-accent-text, #D29B7E)' }}>
                          Rs {amt} <span className="text-white/55 font-normal">({Math.round((amt / (monthTotal || 1)) * 100)}%)</span>
                        </span>
                      </div>
                      <ProgressBar
                        progress={amt / (monthTotal || 1)}
                        height={4}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Transaction History (Deferred past initial route commit) */}
            {showTransactionLists && ((data.expenses || []).length === 0 ? (
              <EmptyState
                icon={<Wallet weight="bold" />}
                title="No Expenses Logged"
                description="Keep track of your coffee, food, groceries and daily purchases."
                actionLabel="Log First Expense"
                onAction={() => {
                  triggerHaptic('light');
                  setIsAddExpenseOpen(true);
                }}
              />
            ) : (
              <GroupedList header="Recent Transactions">
                {(data.expenses || []).slice(0, 20).map((exp, idx) => (
                  <SwipeActions
                    key={exp.id}
                    actions={[
                      {
                        key: 'delete',
                        label: 'Delete',
                        icon: <Trash size={16} weight="bold" />,
                        color: '#FF453A',
                        onClick: () => handleDeleteExpense(exp.id),
                      },
                    ]}
                  >
                    <ListRow
                      icon={<Wallet size={17} weight="bold" />}
                      title={exp.note || exp.category}
                      subtitle={`${exp.category} · ${exp.date}`}
                      showSeparator={idx < Math.min(20, (data.expenses || []).length) - 1}
                      trailing={
                        <span className="text-white font-bold tabular-nums text-[13px]">
                          Rs {exp.amount}
                        </span>
                      }
                    />
                  </SwipeActions>
                ))}
              </GroupedList>
            ))}
          </>
        ) : (
          /* ══════════════════════════════════════════════════════════════════ */
          /* ── SUB-PAGE 2: MONEY LENT & BORROWED ── */
          /* ══════════════════════════════════════════════════════════════════ */
          <>
            {/* 1. Hero Multi-Metric Summary Deck (Balanced, Symmetric Mobile Layout) */}
            <div className="w-full glass-hero p-4 rounded-[26px] flex flex-col gap-3.5 shadow-xl select-none relative overflow-hidden">

              {/* Top Header Row: Label + Pending Count */}
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.62)] uppercase tracking-wider">
                  Overall Net Position
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/[0.07] text-white/80 tabular-nums">
                  {givenCount + borrowedCount} pending
                </span>
              </div>

              {/* Net Balance + Semantic Status Badge */}
              <div className="flex items-baseline gap-2.5 flex-wrap relative z-10">
                <span
                  className={`text-[26px] leading-tight font-bold tabular-nums tracking-tight ${
                    netPending > 0
                      ? 'text-[#30D158]'
                      : netPending < 0
                        ? 'text-[#FF453A]'
                        : 'text-white'
                  }`}
                >
                  {netPending > 0 ? '+' : netPending < 0 ? '-' : ''}Rs {Math.abs(netPending)}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    netPending > 0
                      ? 'bg-[#30D158]/15 text-[#30D158]'
                      : netPending < 0
                        ? 'bg-[#FF453A]/15 text-[#FF453A]'
                        : 'bg-white/10 text-white/70'
                  }`}
                >
                  {netPending > 0
                    ? 'Net Receivable'
                    : netPending < 0
                      ? 'Net Payable'
                      : 'All Settled'}
                </span>
              </div>

              {/* Flow Split Visual Ratio Bar */}
              <div className="flex flex-col gap-2.5 relative z-10">
                <div
                  className={`h-1.5 w-full rounded-full relative overflow-hidden ${
                    totalGivenPending + totalBorrowedPending > 0 ? 'bg-[#FF453A]' : 'bg-white/10'
                  }`}
                >
                  {totalGivenPending + totalBorrowedPending > 0 && (
                    <div
                      className="h-full w-full bg-[#30D158] transition-transform duration-300 origin-left"
                      style={{
                        transform: `scaleX(${totalGivenPending / (totalGivenPending + totalBorrowedPending)})`,
                      }}
                    />
                  )}
                </div>

                {/* Symmetric Dual Metric Cards: To Receive vs To Pay */}
                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                  {/* To Receive (Lent) */}
                  <div className="p-3 rounded-[18px] glass-tile flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10.5px] font-bold text-[rgba(235,235,245,0.68)] uppercase tracking-wider truncate">
                        To Receive
                      </span>
                      <div className="w-5 h-5 rounded-full bg-[#30D158]/20 text-[#30D158] flex items-center justify-center shrink-0">
                        <ArrowUpRight size={12} weight="bold" />
                      </div>
                    </div>
                    <div className="text-[18px] leading-tight font-bold text-[#30D158] tabular-nums">
                      Rs {totalGivenPending}
                    </div>
                    <span className="text-[10.5px] text-[rgba(235,235,245,0.52)] truncate">
                      Lent · {givenCount} loan{givenCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* To Pay (Borrowed) */}
                  <div className="p-3 rounded-[18px] glass-tile flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10.5px] font-bold text-[rgba(235,235,245,0.68)] uppercase tracking-wider truncate">
                        To Pay
                      </span>
                      <div className="w-5 h-5 rounded-full bg-[#FF453A]/20 text-[#FF453A] flex items-center justify-center shrink-0">
                        <ArrowDownLeft size={12} weight="bold" />
                      </div>
                    </div>
                    <div className="text-[18px] leading-tight font-bold text-[#FF453A] tabular-nums">
                      Rs {totalBorrowedPending}
                    </div>
                    <span className="text-[10.5px] text-[rgba(235,235,245,0.52)] truncate">
                      Borrowed · {borrowedCount} debt{borrowedCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Clean Compact Direction & Status Filters */}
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
                        setLentDirectionFilter(dir);
                      }}
                      className={`py-1.5 px-2 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer touch-manipulation truncate ${
                        active
                          ? 'droplet-active font-bold'
                          : 'text-[rgba(235,235,245,0.64)] hover:text-white'
                      }`}
                      style={active ? { color: 'var(--app-accent-text, #D29B7E)' } : undefined}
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
                        setLentStatusFilter(st);
                      }}
                      className={`py-1.5 px-2 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer touch-manipulation truncate ${
                        active
                          ? 'droplet-active font-bold'
                          : 'text-[rgba(235,235,245,0.64)] hover:text-white'
                      }`}
                      style={active ? { color: 'var(--app-accent-text, #D29B7E)' } : undefined}
                    >
                      {st === 'all' ? 'All Status' : st === 'pending' ? 'Pending' : 'Returned'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Debt & Lending Items Ledger — Tap entity for Return/Edit Sheet OR tap Status Pill directly */}
            {filteredLentItems.length === 0 ? (
              <EmptyState
                icon={<HandCoins weight="duotone" />}
                title="No Records Found"
                description={
                  (data.moneyLent || []).length === 0
                    ? 'Log money given to friends or money borrowed from others to track your debts and receivables.'
                    : 'No entries match your selected direction or status filters.'
                }
                actionLabel="Add Record"
                onAction={() => {
                  triggerHaptic('light');
                  setIsAddLentOpen(true);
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
                          icon: isReturned ? (
                            <Clock size={16} weight="bold" />
                          ) : (
                            <Check size={16} weight="bold" />
                          ),
                          color: isReturned ? '#FF9F0A' : '#30D158',
                          onClick: () => handleToggleLentStatus(item),
                        },
                        {
                          key: 'delete',
                          label: 'Delete',
                          icon: <Trash size={16} weight="bold" />,
                          color: '#FF453A',
                          onClick: () => handleDeleteLentItem(item.id),
                        },
                      ]}
                    >
                      <ListRow
                        icon={
                          isGiven ? (
                            <ArrowUpRight size={16} weight="bold" />
                          ) : (
                            <ArrowDownLeft size={16} weight="bold" />
                          )
                        }
                        iconTint={isReturned ? undefined : isGiven ? '#30D158' : '#FF453A'}
                        title={
                          <span className={isReturned ? 'line-through text-white/55' : 'text-white'}>
                            {item.personName}
                          </span>
                        }
                        subtitle={`${item.note ? `${item.note} · ` : ''}${isGiven ? 'Lent' : 'Borrowed'} · ${item.date}${
                          isReturned && item.returnedDate ? ` (Returned ${item.returnedDate})` : ''
                        }`}
                        onClick={() => openLentEntitySheet(item)}
                        showChevron
                        showSeparator={idx < filteredLentItems.length - 1}
                        trailing={
                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`font-bold tabular-nums text-[13px] ${
                                isReturned
                                  ? 'text-white/45 line-through'
                                  : isGiven
                                    ? 'text-[#30D158]'
                                    : 'text-[#FF453A]'
                              }`}
                            >
                              {isGiven ? '+' : '-'}Rs {item.amount}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleLentStatus(item);
                              }}
                              className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold cursor-pointer active:scale-95 transition-transform touch-manipulation ${
                                isReturned
                                  ? 'bg-[#30D158]/15 text-[#30D158]'
                                  : ''
                              }`}
                              style={
                                isReturned
                                  ? undefined
                                  : {
                                      backgroundColor: 'var(--app-accent-soft, rgba(164, 109, 82, 0.16))',
                                      color: 'var(--app-accent-text, #D29B7E)',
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
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* ── MODAL 1: DEDICATED ADD EXPENSE SHEET (Daily Spends Page) ── */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <Sheet
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        detent="half"
        title="Log Expense"
      >
        <div className="flex flex-col gap-3.5 py-1.5">
          <TextField
            label="Amount (Rs)"
            type="number"
            placeholder="150"
            value={expenseAmount}
            onChange={(e) => setExpenseAmount(e.target.value)}
            autoFocus
          />

          <TextField
            label="Note / Description"
            placeholder="Lunch, Taxi, Groceries..."
            value={expenseNote}
            onChange={(e) => setExpenseNote(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
              Category
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setExpenseCategory(cat);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    expenseCategory === cat
                      ? 'droplet-active font-bold'
                      : 'glass-flat text-[rgba(235,235,245,0.65)] hover:text-white'
                  }`}
                  style={
                    expenseCategory === cat
                      ? { color: 'var(--app-accent-text, #D29B7E)' }
                      : undefined
                  }
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2">
            <Button
              variant="prominent"
              className="w-full"
              disabled={!expenseAmount.trim()}
              onClick={handleAddExpense}
            >
              Save Expense
            </Button>
          </div>
        </div>
      </Sheet>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* ── MODAL 2: DEDICATED ADD MONEY LENT / BORROWED SHEET ── */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <Sheet
        isOpen={isAddLentOpen}
        onClose={() => setIsAddLentOpen(false)}
        detent="half"
        title="Add Lent / Borrowed Record"
      >
        <div className="flex flex-col gap-3.5 py-1.5">
          {/* Flow Direction Selector */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
              Transaction Flow
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setLentType('given');
                }}
                className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                  lentType === 'given'
                    ? 'bg-[#30D158]/20 text-[#30D158] shadow-sm'
                    : 'glass-tile text-[rgba(235,235,245,0.65)]'
                }`}
              >
                <ArrowUpRight size={14} weight="bold" />
                <span>I Gave (Lent)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setLentType('borrowed');
                }}
                className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                  lentType === 'borrowed'
                    ? 'bg-[#FF453A]/20 text-[#FF453A] shadow-sm'
                    : 'glass-tile text-[rgba(235,235,245,0.65)]'
                }`}
              >
                <ArrowDownLeft size={14} weight="bold" />
                <span>I Borrowed</span>
              </button>
            </div>
          </div>

          <TextField
            label="Person / Contact Name"
            placeholder="Shivansh, Rahul, Priya..."
            value={lentPerson}
            onChange={(e) => setLentPerson(e.target.value)}
            autoFocus
          />

          <TextField
            label="Amount (Rs)"
            type="number"
            placeholder="500"
            value={lentAmount}
            onChange={(e) => setLentAmount(e.target.value)}
          />

          <TextField
            label="Note / Purpose (Optional)"
            placeholder="Biryani, Dinner split, Rent..."
            value={lentNote}
            onChange={(e) => setLentNote(e.target.value)}
          />

          <div className="pt-2">
            <Button
              variant="prominent"
              className="w-full"
              disabled={!lentPerson.trim() || !lentAmount.trim()}
              onClick={handleAddLentItem}
            >
              {lentType === 'given' ? 'Save Lent Entry' : 'Save Borrowed Entry'}
            </Button>
          </div>
        </div>
      </Sheet>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* ── MODAL 3: SELECTED ENTITY DETAILS, RETURNED STATUS & EDITOR ── */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <Sheet
        isOpen={Boolean(selectedLentItem)}
        onClose={() => setSelectedLentId(null)}
        detent="full"
        title={selectedLentItem ? `${selectedLentItem.personName}` : 'Record Details'}
      >
        {selectedLentItem && (
          <div className="flex flex-col gap-3.5 pb-6">
            {/* Status Toggle Selector (Pending vs Returned) */}
            <div className="p-3.5 rounded-[20px] glass-tile flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55 block">
                    Settlement Status
                  </span>
                  <span className="text-[12px] text-white/75 mt-0.5 block">
                    {selectedLentItem.status === 'returned'
                      ? `Returned${selectedLentItem.returnedDate ? ` on ${selectedLentItem.returnedDate}` : ''}`
                      : 'Currently pending settlement'}
                  </span>
                </div>
                <span
                  className={`text-[15px] font-bold tabular-nums shrink-0 ${
                    selectedLentItem.type !== 'borrowed' ? 'text-[#30D158]' : 'text-[#FF453A]'
                  }`}
                >
                  {selectedLentItem.type !== 'borrowed' ? '+' : '-'}Rs {selectedLentItem.amount}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSetLentStatus(selectedLentItem, 'pending')}
                  className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer touch-manipulation ${
                    selectedLentItem.status === 'pending'
                      ? 'droplet-active'
                      : 'bg-white/[0.06] text-white/60 hover:text-white'
                  }`}
                  style={
                    selectedLentItem.status === 'pending'
                      ? { color: 'var(--app-accent-text, #D29B7E)' }
                      : undefined
                  }
                >
                  <Clock size={14} weight="bold" />
                  <span>Pending</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSetLentStatus(selectedLentItem, 'returned')}
                  className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                    selectedLentItem.status === 'returned'
                      ? 'bg-[#30D158]/20 text-[#30D158]'
                      : 'bg-white/[0.06] text-white/75 hover:text-[#30D158] hover:bg-[#30D158]/10'
                  }`}
                >
                  <Check size={14} weight="bold" />
                  <span>Returned</span>
                </button>
              </div>
            </div>

            {/* Edit Entity Fields */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[rgba(235,235,245,0.60)] pl-1">
                  Transaction Flow
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setEditType('given');
                    }}
                    className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                      editType === 'given'
                        ? 'bg-[#30D158]/20 text-[#30D158]'
                        : 'glass-tile text-[rgba(235,235,245,0.60)]'
                    }`}
                  >
                    <ArrowUpRight size={14} weight="bold" />
                    <span>I Gave (Lent)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setEditType('borrowed');
                    }}
                    className={`py-2 px-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                      editType === 'borrowed'
                        ? 'bg-[#FF453A]/20 text-[#FF453A]'
                        : 'glass-tile text-[rgba(235,235,245,0.60)]'
                    }`}
                  >
                    <ArrowDownLeft size={14} weight="bold" />
                    <span>I Borrowed</span>
                  </button>
                </div>
              </div>

              <TextField
                label="Person / Contact Name"
                value={editPerson}
                onChange={(e) => setEditPerson(e.target.value)}
              />

              <TextField
                label="Amount (Rs)"
                type="number"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
              />

              <TextField
                label="Note / Purpose"
                placeholder="Biryani, Dinner split, Rent..."
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                variant="destructive"
                size="md"
                onClick={() => handleDeleteLentItem(selectedLentItem.id)}
                icon={<Trash size={14} weight="bold" />}
              >
                Delete
              </Button>
              <Button
                variant="prominent"
                size="md"
                disabled={!editPerson.trim() || !editAmount.trim()}
                onClick={handleSaveSelectedLentEdits}
                icon={<Check size={14} weight="bold" />}
              >
                Save
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
