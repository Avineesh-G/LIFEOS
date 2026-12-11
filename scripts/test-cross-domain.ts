import assert from 'node:assert/strict';
import { format, subDays } from 'date-fns';
import { DEFAULT_DATA, sanitizeAppData } from '../src/db.ts';
import {
  formatMoney,
  getCurrencySymbol,
  resolveCurrency,
  resolveMonthlyBudget,
} from '../src/utils/currency.ts';
import {
  buildShoppingCheckoutExpense,
  computePostWorkoutFuelBoost,
  computeTimetableFreeGaps,
} from '../src/utils/crossDomainCorrelations.ts';
import {
  buildCommandSearchIndex,
  parseQuickCaptureInput,
  queryCommandSearchIndex,
} from '../src/utils/commandParser.ts';
import { computeWeeklyReviewSummary } from '../src/utils/weeklyReviewEngine.ts';
import type { ShoppingList, TimetableBlock } from '../src/types.ts';

console.log('Running Cross-Domain, Command Parser & Weekly Review Tests...');

let passed = 0;
function check(cond: unknown, msg: string) {
  assert.ok(cond, msg);
  passed += 1;
  console.log(`  Passed: ${msg}`);
}

// 1. Currency Tests (INR default + USD support)
check(resolveCurrency(undefined) === 'INR', 'Defaults currency to INR when unset');
check(resolveCurrency({ currency: 'USD' }) === 'USD', 'Resolves USD when configured');
check(getCurrencySymbol('INR') === '₹' && getCurrencySymbol('USD') === '$', 'Maps INR/USD symbols cleanly');
check(formatMoney(12500, 'INR') === '₹12,500', 'Formats INR with en-IN grouping');
check(formatMoney(1250, 'USD') === '$1,250', 'Formats USD with en-US grouping');
check(resolveMonthlyBudget({ currency: 'INR' }) === 10000, 'Default INR budget is 10000');
check(resolveMonthlyBudget({ currency: 'USD' }) === 500, 'Default USD budget is 500');
check(resolveMonthlyBudget({ currency: 'USD', monthlyBudget: 950 }) === 950, 'Custom monthly budget overrides default');

// 2. Gym -> Nutrition Fuel Boost
const heavyBoost = computePostWorkoutFuelBoost({
  id: 'w1',
  date: '2026-12-10',
  day: 'Thursday',
  type: 'Push Heavy',
  exercises: [
    { name: 'Bench Press', sets: [{ reps: 8, weight: 80, completed: true }, { reps: 8, weight: 80, completed: true }, { reps: 8, weight: 80, completed: true }, { reps: 8, weight: 80, completed: true }] },
    { name: 'Overhead Press', sets: [{ reps: 10, weight: 50, completed: true }, { reps: 10, weight: 50, completed: true }, { reps: 10, weight: 50, completed: true }] },
  ],
});
check(
  heavyBoost.date === '2026-12-10' && heavyBoost.extraCalories >= 200 && heavyBoost.extraProtein >= 20,
  `Post-workout boost scaled cleanly (+${heavyBoost.extraCalories} kcal / +${heavyBoost.extraProtein}g protein)`
);

// 3. Timetable -> Focus Free Gap Detector
const blocks: TimetableBlock[] = [
  { id: 'b2', subject: 'Algorithms', day: 'Monday', startTime: '11:30', endTime: '12:30' },
  { id: 'b1', subject: 'Operating Systems', day: 'Monday', startTime: '09:00', endTime: '10:00' },
  { id: 'b3', subject: 'AI Lab', day: 'Monday', startTime: '12:40', endTime: '14:00' }, // 10m gap -> ignored
];
const gaps = computeTimetableFreeGaps(blocks, { minGapMinutes: 20 });
check(gaps.length === 1, 'Detects 1 free study window >= 20m and skips 10m transition');
check(
  gaps[0].startTime === '10:00' && gaps[0].endTime === '11:30' && gaps[0].gapMinutes === 90 && gaps[0].recommendedFocusMinutes === 60,
  `Gap parsed in sorted chronological order (${gaps[0].startTime}-${gaps[0].endTime}, rec ${gaps[0].recommendedFocusMinutes}m)`
);

// 4. Shopping -> Spending 1-Tap Checkout
const shoppingList: ShoppingList = {
  id: 'shop_1',
  name: 'Weekly Groceries',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  isTemplate: false,
  items: [
    { id: 'i1', name: 'Oats', checked: true, estimatedPrice: 180 },
    { id: 'i2', name: 'Eggs', checked: true, estimatedPrice: 120 },
    { id: 'i3', name: 'Milk', checked: false, estimatedPrice: 60 },
    { id: 'i4', name: 'Old Item', checked: true, estimatedPrice: 50, loggedExpenseId: 'exp_old' },
  ],
};
const checkout = buildShoppingCheckoutExpense(shoppingList, '2026-12-10');
check(Boolean(checkout) && checkout!.expense.amount === 300 && checkout!.loggedCount === 2, 'Logs only unlogged checked items (total ₹300, count 2)');
const recheckout = buildShoppingCheckoutExpense({ ...shoppingList, items: checkout!.nextItems }, '2026-12-10');
check(recheckout === null, 'Prevents double-logging already synced shopping items');

// 5. Quick Capture NLP Parser
const capExp = parseQuickCaptureInput('spent 180 coffee', 'INR');
check(capExp?.kind === 'expense' && capExp.amount === 180 && capExp.category === 'Food', 'Parses INR food expense');
const capUsd = parseQuickCaptureInput('$14.50 uber', 'USD');
check(capUsd?.kind === 'expense' && capUsd.amount === 14.5 && capUsd.category === 'Transport', 'Parses USD transport expense');
const capFocus = parseQuickCaptureInput('focus dsa 45m', 'INR');
check(capFocus?.kind === 'focus' && capFocus.subject === 'dsa' && capFocus.durationMinutes === 45, 'Parses Focus launch with duration');
const capTask = parseQuickCaptureInput('task submit OS assignment tomorrow 18:30', 'INR', new Date(2026, 11, 10));
check(
  capTask?.kind === 'task' && capTask.dueDate === '2026-12-11' && capTask.reminderTime === '18:30',
  'Parses task with tomorrow due date and reminder time'
);
const capBuy = parseQuickCaptureInput('buy whey, bananas, curd', 'INR');
check(capBuy?.kind === 'shopping' && capBuy.items?.length === 3, 'Parses multi-item shopping quick capture');

// 6. Global Search Privacy & Render Cap
const privacyData = sanitizeAppData({
  ...DEFAULT_DATA,
  vaultItems: [{ id: 'v1', title: 'SecretBankPin', category: 'finance', usernameOrEmail: 'me', encryptedPassword: 'abc', iv: 'iv', createdAt: '', updatedAt: '' }],
  notes: [
    { id: 'n1', title: 'Public Study Plan', content: 'Dynamic programming checklist', pageView: 'white', monthKey: '2026-12', isArchived: false, createdAt: '', updatedAt: '' },
    { id: 'n2', title: 'PrivateDiary', content: 'hidden passphrase inside locked note', pageView: 'white', monthKey: '2026-12', isArchived: false, isLocked: true, createdAt: '', updatedAt: '' },
  ],
  tasks: Array.from({ length: 40 }, (_, i) => ({
    id: `t_${i}`,
    text: `SearchMatch Task ${i}`,
    completed: false,
    date: '2026-12-10',
  })),
});
const searchIdx = buildCommandSearchIndex(privacyData, [{ id: 'home', label: 'Home', route: '/' }]);
check(queryCommandSearchIndex(searchIdx, 'SecretBankPin').length === 0, 'Vault items excluded from global search index');
check(queryCommandSearchIndex(searchIdx, 'passphrase').length === 0, 'Locked note contents excluded from global search index');
check(queryCommandSearchIndex(searchIdx, 'SearchMatch', 24).length === 24, 'Search results strictly capped at 24 DOM items');

// 7. Weekly Review & Burnout Radar (Performance & Strain Scoring)
const emptyReview = computeWeeklyReviewSummary(DEFAULT_DATA, new Date(2026, 11, 10));
check(emptyReview.burnoutLevel === 'balanced', 'Handles empty DEFAULT_DATA safely with Balanced status');

const refDate = new Date(2026, 11, 10);
const heavyDates = Array.from({ length: 7 }, (_, i) => format(subDays(refDate, i), 'yyyy-MM-dd'));
const heavyData = sanitizeAppData({
  ...DEFAULT_DATA,
  studySessions: heavyDates.map((d, i) => ({
    id: `s_${i}`,
    subject: 'Algorithms',
    date: d,
    startTime: '09:00',
    duration: 150,
    distractionsLogged: 2,
  })),
  workoutLogs: heavyDates.map((d, i) => ({
    id: `w_${i}`,
    date: d,
    day: 'Mon',
    type: 'Push',
    exercises: [],
  })),
  tasks: Array.from({ length: 6 }, (_, i) => ({
    id: `od_${i}`,
    text: `Overdue ${i}`,
    completed: false,
    date: format(subDays(refDate, 4), 'yyyy-MM-dd'),
  })),
  journalEntries: [
    {
      id: 'j1',
      date: heavyDates[0],
      morningEnergy: 2,
      nightMood: 2,
      createdAt: '',
      updatedAt: '',
    },
  ],
});

const t0 = performance.now();
const heavyReview = computeWeeklyReviewSummary(heavyData, refDate);
const elapsed = performance.now() - t0;
check(
  heavyReview.burnoutLevel === 'recovery_needed' && heavyReview.burnoutScore >= 65 && heavyReview.burnoutDrivers.length >= 2,
  `Detects high burnout strain (${heavyReview.burnoutScore}/100) with explicit drivers`
);
check(elapsed < 15, `Weekly Review O(N) calculation completed in ${elapsed.toFixed(2)}ms (<15ms budget)`);

console.log(`\nALL ${passed} CROSS-DOMAIN, COMMAND & WEEKLY REVIEW TESTS PASSED!`);

