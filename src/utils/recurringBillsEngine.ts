import { format } from 'date-fns';
import type { Expense, RecurringBill } from '../types.ts';

/**
 * Idempotently determines which active auto-post recurring bills are due for the current
 * month and haven't been posted yet (guarding against both `lastPostedMonth` and existing expense records).
 * Returns null if zero writes are needed.
 */
export function resolveDueRecurringBills(
  bills: readonly RecurringBill[] = [],
  existingExpenses: readonly Expense[] = [],
  referenceDate: Date = new Date()
): { nextExpenses: Expense[]; nextBills: RecurringBill[]; postedCount: number } | null {
  if (!bills || bills.length === 0) return null;

  const monthKey = format(referenceDate, 'yyyy-MM');
  const dayOfMonth = referenceDate.getDate();

  const alreadyPostedBillIds = new Set<string>();
  for (const exp of existingExpenses) {
    if (exp.recurringBillId && (exp.date || '').startsWith(monthKey)) {
      alreadyPostedBillIds.add(exp.recurringBillId);
    }
  }

  const createdExpenses: Expense[] = [];
  let changed = false;

  const nextBills = bills.map((bill) => {
    const safeDay = Math.max(1, Math.min(28, Math.round(bill.billingDay || 1)));
    const isDue =
      bill.active &&
      bill.autoPost &&
      dayOfMonth >= safeDay &&
      bill.lastPostedMonth !== monthKey &&
      !alreadyPostedBillIds.has(bill.id);

    if (!isDue) return bill;

    changed = true;
    const dueDateStr = `${monthKey}-${String(safeDay).padStart(2, '0')}`;
    createdExpenses.push({
      id: `exp_bill_${bill.id}_${monthKey}`,
      amount: Math.max(0, Number(bill.amount) || 0),
      category: bill.category || 'Other',
      note: `${bill.title} (Fixed Bill)`,
      date: dueDateStr,
      billingType: 'fixed',
      recurringBillId: bill.id,
    });

    return {
      ...bill,
      lastPostedMonth: monthKey,
    };
  });

  if (!changed) return null;

  return {
    nextExpenses: [...createdExpenses, ...existingExpenses],
    nextBills,
    postedCount: createdExpenses.length,
  };
}

/**
 * Splits expenses inside a yyyy-MM-dd window into Fixed vs Discretionary totals in one O(N) pass.
 */
export function computeFixedVsDiscretionary(
  expenses: readonly Expense[],
  monthPrefix: string
): { fixedTotal: number; discretionaryTotal: number } {
  let fixedTotal = 0;
  let discretionaryTotal = 0;
  for (const e of expenses) {
    if (!(e.date || '').startsWith(monthPrefix)) continue;
    const amt = Number(e.amount) || 0;
    if (e.billingType === 'fixed' || Boolean(e.recurringBillId)) {
      fixedTotal += amt;
    } else {
      discretionaryTotal += amt;
    }
  }
  return { fixedTotal, discretionaryTotal };
}

