import assert from 'node:assert/strict';
import { DEFAULT_DATA, sanitizeAppData } from '../src/db.ts';
import {
  computeFixedVsDiscretionary,
  resolveDueRecurringBills,
} from '../src/utils/recurringBillsEngine.ts';
import { getProjectMetrics } from '../src/utils/projectHelpers.ts';
import { computePersonalPatternInsights } from '../src/utils/patternInsightsEngine.ts';
import { retrieveRelevantKnowledge, clearRagChunkCache } from '../src/services/ai/ragRetrieval.ts';
import { buildCommandSearchIndex, queryCommandSearchIndex } from '../src/utils/commandParser.ts';
import { getWidgetSnapshot } from '../src/utils/widgetBridge.ts';
import type { ProjectItem, RecurringBill } from '../src/types.ts';

class MockStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
if (!(globalThis as any).localStorage) {
  (globalThis as any).localStorage = new MockStorage();
}

console.log('Running Sections 2, 3 & 4 Roadmap Tests...');

let passed = 0;
function check(cond: unknown, msg: string) {
  assert.ok(cond, msg);
  passed += 1;
  console.log(`  Passed: ${msg}`);
}

// 1. Recurring Fixed Bills (Idempotent Monthly Auto-Poster + Fixed vs Discretionary Split)
const bills: RecurringBill[] = [
  { id: 'b_gym', title: 'Gym Fee', amount: 1500, category: 'Health / Gym', billingDay: 5, autoPost: true, active: true, createdAt: '' },
  { id: 'b_future', title: 'Internet', amount: 800, category: 'Subscriptions', billingDay: 25, autoPost: true, active: true, createdAt: '' },
  { id: 'b_paused', title: 'Old Sub', amount: 300, category: 'Subscriptions', billingDay: 1, autoPost: true, active: false, createdAt: '' },
];

const dueRun1 = resolveDueRecurringBills(bills, [], new Date(2026, 11, 11));
check(dueRun1 !== null && dueRun1.postedCount === 1 && dueRun1.nextExpenses[0].billingType === 'fixed', 'Auto-posts only due active bill on day 11');
const dueRun2 = resolveDueRecurringBills(dueRun1!.nextBills, dueRun1!.nextExpenses, new Date(2026, 11, 11));
check(dueRun2 === null, 'Idempotent guard prevents duplicate monthly posting');

const splitTotals = computeFixedVsDiscretionary(
  [...dueRun1!.nextExpenses, { id: 'e_cof', amount: 180, category: 'Food', note: 'Coffee', date: '2026-12-11' }],
  '2026-12'
);
check(splitTotals.fixedTotal === 1500 && splitTotals.discretionaryTotal === 180, 'Separates fixed bills (₹1500) from discretionary spend (₹180)');

// 2. Exam / Deadline Countdown Pacing
const proj: ProjectItem = {
  id: 'exam_ml',
  title: 'Machine Learning Midterm',
  category: 'academic',
  status: 'active',
  targetDate: '2099-12-20',
  isPinnedCountdown: true,
  targetFocusHours: 10,
  milestones: [{ id: 'm1', title: 'Backprop notes', completed: false }],
  createdAt: '',
  updatedAt: '',
};
const projMetrics = getProjectMetrics(proj, [
  { id: 's1', subject: 'ML', date: '2026-12-10', startTime: '09:00', duration: 120, linkedProjectId: 'exam_ml' },
]);
check(projMetrics.focusMinutes === 120 && projMetrics.remainingFocusMinutes === 480 && projMetrics.dailySuggestedMinutes > 0, 'Calculates remaining prep hours and daily focus pacing cleanly');

// 3. Personal Pattern Insights (Sample-Gated + Accurate Signals)
const emptyInsights = computePersonalPatternInsights(DEFAULT_DATA, new Date(2026, 11, 11));
check(emptyInsights.length === 0, 'Suppresses noisy pattern insights when data sample size is small');

const denseData = sanitizeAppData({
  ...DEFAULT_DATA,
  settings: { ...DEFAULT_DATA.settings, currency: 'INR', monthlyBudget: 5000 },
  studySessions: [
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `am_${i}`,
      subject: 'OS',
      date: `2026-12-0${i + 1}`,
      startTime: '09:30',
      duration: 90,
      distractionsLogged: 0,
    })),
    ...Array.from({ length: 3 }, (_, i) => ({
      id: `pm_${i}`,
      subject: 'DSA',
      date: `2026-12-0${i + 5}`,
      startTime: '22:00',
      duration: 30,
      distractionsLogged: 2,
    })),
  ],
  expenses: [
    { id: 'e1', amount: 3000, category: 'Food', date: '2026-12-08' },
    { id: 'e2', amount: 1200, category: 'Transport', date: '2026-12-10' },
  ],
});
const insights = computePersonalPatternInsights(denseData, new Date(2026, 11, 11));
check(insights.some((i) => i.id === 'peak-focus-window'), 'Identifies morning peak focus window');
check(insights.some((i) => i.id === 'spend-pace-warning'), 'Projects month-end budget overrun early');

// 4. Hybrid BM25 + 1-Edit Fuzzy Ranking (RAG + Global Command Search)
clearRagChunkCache();
const ragData = sanitizeAppData({
  ...DEFAULT_DATA,
  notes: [
    { id: 'n_alg', title: 'Graph Algorithms', content: 'Dijkstra shortest path and BFS traversal proofs.', pageView: 'white', monthKey: '2026-12', isArchived: false, createdAt: '', updatedAt: '2026-12-10' },
    { id: 'n_sec', title: 'Locked Vault Note', content: 'algoritms secret phrase', pageView: 'white', monthKey: '2026-12', isArchived: false, isLocked: true, createdAt: '', updatedAt: '2026-12-10' },
  ],
});
const ragRes = retrieveRelevantKnowledge('algoritms dijkstra', ragData, 3, 0.2);
check(ragRes.chunks.length === 1 && ragRes.chunks[0].docId === 'n_alg', 'BM25 + 1-typo fuzzy retrieval matches "algoritms" -> "Graph Algorithms" while excluding locked notes');

const cmdIdx = buildCommandSearchIndex(ragData, [{ id: 'home', label: 'Home', route: '/' }]);
const fuzzyCmdRes = queryCommandSearchIndex(cmdIdx, 'algoritms');
check(fuzzyCmdRes.some((r) => r.entityId === 'n_alg'), 'Global Command Search resolves 1-typo fuzzy match safely');

// 5. Widget Interface Colors, Currency, Rhythm & Bento Telemetry Snapshot
const localToday = (() => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
})();
const examFuture = (() => {
  const n = new Date(Date.now() + 4 * 86400000);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
})();
const widgetData = sanitizeAppData({
  ...DEFAULT_DATA,
  settings: {
    ...DEFAULT_DATA.settings,
    currency: 'USD',
    monthlyBudget: 900,
    interfaceColors: { tasks: '#10B981', spending: '#F43F5E', nutrition: '#22C55E', laundry: '#38BDF8' },
  },
  profile: {
    name: 'Test',
    age: 20,
    gender: 'male',
    weightKg: 70,
    heightCm: 175,
    activityLevel: 'moderate',
    dailyCalorieTarget: 2200,
    dailyProteinTarget: 140,
    fitnessGoal: 'maintain',
    currentCalorieTarget: 2200,
    bmr: 1700,
    tdee: 2400,
    dailyFuelBoost: { date: localToday, extraCalories: 260, extraProtein: 24, sourceLabel: 'Push Day' },
  },
  menuMonths: [
    {
      month: localToday.slice(0, 7),
      days: [
        {
          date: localToday,
          meals: [
            {
              slot: 'breakfast',
              items: [
                { name: 'Pickles / Papad / Chutney', estCalories: 35 },
                { name: 'Masala Dosa & Sambar', estCalories: 340, estProtein: 9, isSpecial: true },
              ],
            },
          ],
        },
      ],
    },
  ],
  nutritionLogs: [
    {
      id: 'nut_1',
      date: localToday,
      dailyTotal: 620,
      mealsEaten: [
        {
          slot: 'breakfast',
          items: [{ id: 'ni1', name: 'Eggs', calories: 310, protein: 24, portion: 2, isExtra: false }],
        },
      ],
    },
  ],
  laundryBatches: [
    {
      id: 'lb1',
      submitDate: localToday,
      returnDate: examFuture,
      items: [
        { category: 'Shirts', count: 5 },
        { category: 'Pants', count: 3 },
      ],
      totalClothes: 8,
      status: 'submitted',
      createdAt: `${localToday}T09:00:00Z`,
    },
  ],
  tasks: [
    { id: 'wt1', text: 'Finish OS Lab 4', startTime: '17:00', completed: false, date: localToday },
    { id: 'wt2', text: 'Review Notes', completed: true, date: localToday },
    { id: 'wt3', text: 'Prepare DBMS Slides', startTime: '20:00', completed: false, date: localToday },
  ],
  studySessions: [{ id: 'ws1', subject: 'OS', duration: 90, date: localToday }],
  projects: [
    {
      id: 'wp1',
      title: 'OS Endsem',
      status: 'active',
      targetDate: examFuture,
      targetFocusHours: 10,
      isPinnedCountdown: true,
      milestones: [],
      createdAt: '',
      updatedAt: '',
    },
  ],
  expenses: [{ id: 'wexp', amount: 42, category: 'Food', date: localToday }],
});
const snap = getWidgetSnapshot(widgetData);
const parsedColors = JSON.parse(snap.interfaceColors || '{}');
const parsedMess = JSON.parse(snap.messTodaySlotsJson);
const parsedFuel = JSON.parse(snap.nutritionFuelJson);
const parsedLaundry = JSON.parse(snap.laundryStateJson);
check(snap.spentToday === '$42' && snap.currencySymbol === '$', 'Widget formats spentToday using active USD currency');
check(snap.dailyBudgetTarget === 30 && snap.spentTodayNum === 42 && snap.dailyBudgetRemaining.includes('over'), 'Widget derives dailyBudgetTarget and remaining allowance cleanly');
check(snap.tasksDone === 1 && snap.tasksTotal === 3 && snap.nextTaskTitle === '17:00 · Finish OS Lab 4' && snap.secondTaskTitle === '20:00 · Prepare DBMS Slides', 'Widget surfaces tasks ratio and top 2 time-prefixed pending tasks');
check(snap.streakHistory.length === 7 && snap.streakHistory.endsWith('1') && snap.dayLabelsCsv.split(',').length === 7, 'Widget builds 7-day momentum strip ending today');
check(snap.pinnedExamLabel.includes('D-4') && snap.pinnedExamLabel.includes('OS ENDSEM'), 'Widget formats pinned exam countdown badge');
check(parsedMess.breakfast.items[0].n === 'Masala Dosa & Sambar' && Boolean(parsedMess.dinner.items.length), 'Widget prioritizes main mess dish over condiments per slot');
check(parsedFuel.kcalEaten === 620 && parsedFuel.kcalTarget === 2460 && parsedFuel.proteinEaten === 48 && parsedFuel.boost.includes('260'), 'Widget includes calorie/protein targets with gym boost');
check(parsedLaundry.activeCount === 8 && parsedLaundry.itemsCsv.includes('Shirts ×5') && parsedLaundry.status === 'submitted', 'Widget serializes active laundry clothes and item chips');
check(parsedColors.tasks === '#10B981' && parsedColors.nutrition === '#22C55E' && parsedColors.laundry === '#38BDF8', 'Widget passes user custom interfaceColors cleanly without coloring card surface');

console.log(`\nALL ${passed} ROADMAP 2, 3 & 4 TESTS PASSED!`);

