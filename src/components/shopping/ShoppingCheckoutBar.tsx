import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import type { ShoppingItem, ShoppingList } from '../../types';
import { useLifeDomain, useLifeDataActions } from '../../hooks/useLifeDataStore';
import { useM3Feedback } from '../m3/M3FeedbackContext';
import { buildShoppingCheckoutExpense } from '../../utils/crossDomainCorrelations';
import { formatMoney, getCurrencySymbol, resolveCurrency } from '../../utils/currency';
import { triggerHaptic } from '../../utils/haptics';
import { Button, Wallet } from '../../ui';

interface ShoppingCheckoutBarProps {
  currentList: ShoppingList;
  allLists: ShoppingList[];
}

/**
 * Isolated 1-tap Shopping -> Spending sync bar.
 * Subscribes only to expenses/settings here so main item list never re-renders on unrelated ledger edits.
 */
export function ShoppingCheckoutBar({ currentList, allLists }: ShoppingCheckoutBarProps) {
  const expenses = useLifeDomain('expenses');
  const settings = useLifeDomain('settings');
  const { updateData } = useLifeDataActions();
  const { showSavedFeedback } = useM3Feedback();
  const [customTotal, setCustomTotal] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const currency = resolveCurrency(settings);
  const symbol = getCurrencySymbol(currency);

  const { unloggedCount, itemizedTotal } = useMemo(() => {
    let count = 0;
    let sum = 0;
    for (const it of currentList.items) {
      if (it.checked && !it.loggedExpenseId) {
        count += 1;
        if (typeof it.estimatedPrice === 'number' && it.estimatedPrice > 0) {
          sum += it.estimatedPrice;
        }
      }
    }
    return { unloggedCount: count, itemizedTotal: Math.round(sum * 100) / 100 };
  }, [currentList.items]);

  if (unloggedCount === 0 || currentList.isTemplate) return null;

  const parsedOverride = customTotal.trim() ? Number(customTotal) : undefined;
  const effectiveAmount =
    typeof parsedOverride === 'number' && Number.isFinite(parsedOverride) && parsedOverride > 0
      ? parsedOverride
      : itemizedTotal;

  const handleLogToSpending = async () => {
    if (isSaving || effectiveAmount <= 0) return;
    setIsSaving(true);
    try {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const result = buildShoppingCheckoutExpense(currentList, todayStr, parsedOverride);
      if (!result) return;

      triggerHaptic('success');
      const updatedList: ShoppingList = {
        ...currentList,
        items: result.nextItems,
        updatedAt: new Date().toISOString(),
      };
      const nextLists = allLists.map((l) => (l.id === currentList.id ? updatedList : l));
      await updateData({
        expenses: [result.expense, ...(expenses || [])],
        shoppingLists: nextLists,
      });
      setCustomTotal('');
      showSavedFeedback({
        title: 'Logged to Spending',
        itemName: currentList.name,
        message: `${formatMoney(result.expense.amount, currency)} logged for ${result.loggedCount} checked item${result.loggedCount === 1 ? '' : 's'}`,
        detail: `Category: ${result.expense.category}`,
        section: 'spending',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-3.5 rounded-2xl glass-hero flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-8 h-8 rounded-[10px] bg-[#1B1B20] flex items-center justify-center shrink-0"
          style={{ color: '#38BDF8' }}
        >
          <Wallet size={16} weight="bold" />
        </div>
        <div className="min-w-0">
          <div className="text-[12.5px] font-bold text-white truncate">
            {unloggedCount} checked · ready for Spending
          </div>
          <div className="text-[11px] font-medium text-[rgba(235,235,245,0.60)] tabular-nums">
            {itemizedTotal > 0
              ? `Itemized subtotal: ${formatMoney(itemizedTotal, currency)}`
              : 'Enter total paid to log cleanly'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <input
          type="number"
          min="0"
          step="any"
          value={customTotal}
          onChange={(e) => setCustomTotal(e.target.value)}
          placeholder={itemizedTotal > 0 ? String(itemizedTotal) : `${symbol} Total`}
          aria-label={`Total spent in ${currency}`}
          className="w-24 px-2.5 py-1.5 glass-flat rounded-xl text-xs text-white placeholder:text-[#636366] focus:outline-none tabular-nums text-center"
        />
        <Button
          type="button"
          size="sm"
          variant="prominent"
          disabled={effectiveAmount <= 0 || isSaving}
          onClick={handleLogToSpending}
        >
          {isSaving ? 'Saving...' : 'Log Spend'}
        </Button>
      </div>
    </div>
  );
}

export default ShoppingCheckoutBar;

