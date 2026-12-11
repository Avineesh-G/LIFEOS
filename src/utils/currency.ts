import type { AppSettings, CurrencyCode } from '../types';
export type { CurrencyCode };

const NUMBER_FORMATTERS: Record<CurrencyCode, Intl.NumberFormat> = {
  INR: new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }),
  USD: new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }),
};

/** Resolve active currency code (defaults cleanly to INR). */
export function resolveCurrency(settings?: Pick<AppSettings, 'currency'> | null): CurrencyCode {
  return settings?.currency === 'USD' ? 'USD' : 'INR';
}

/** Return currency symbol for display labels and inline inputs. */
export function getCurrencySymbol(currency: CurrencyCode = 'INR'): string {
  return currency === 'USD' ? '$' : '₹';
}

/** Return short code tag (useful for compact labels). */
export function getCurrencyCodeLabel(currency: CurrencyCode = 'INR'): string {
  return currency === 'USD' ? 'USD' : 'INR';
}

/** Format an amount cleanly using locale grouping without creating per-call Intl objects. */
export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { signed?: boolean }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const absFormatted = NUMBER_FORMATTERS[currency].format(Math.abs(safe));
  const sym = getCurrencySymbol(currency);
  if (options?.signed) {
    if (safe > 0) return `+${sym}${absFormatted}`;
    if (safe < 0) return `-${sym}${absFormatted}`;
  }
  return `${safe < 0 ? '-' : ''}${sym}${absFormatted}`;
}

/** Resolve monthly budget fallback appropriate to the active currency. */
export function resolveMonthlyBudget(settings?: Pick<AppSettings, 'currency' | 'monthlyBudget'> | null): number {
  if (typeof settings?.monthlyBudget === 'number' && Number.isFinite(settings.monthlyBudget) && settings.monthlyBudget > 0) {
    return settings.monthlyBudget;
  }
  return resolveCurrency(settings) === 'USD' ? 500 : 10000;
}

