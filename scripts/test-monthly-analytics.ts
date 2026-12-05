import assert from 'node:assert/strict';
import { computeMonthlyAnalytics } from '../shared/monthlyReport/aggregator.ts';
import {
  buildMonthWindowFromKey,
  getPreviousCompletedMonthWindow,
} from '../shared/monthlyReport/dateWindow.ts';
import {
  renderMonthlyAnalyticsEmail,
  validateEmailDeliverability,
} from '../shared/monthlyReport/emailTemplate.ts';
import { signUnsubscribeToken, verifyUnsubscribeToken } from '../report-worker/unsubscribeToken.ts';
import { DEFAULT_DATA } from '../src/db.ts';
import type { AppData } from '../src/types.ts';

console.log('Running Monthly Analytics, Isolation & Deliverability Tests...');

// 1. Month Window Boundary Tests (IST / Leap Year / Year Rollover)
const jan1Ist = new Date('2027-01-01T03:30:00Z'); // 09:00 AM IST on Jan 1, 2027
const decWin = getPreviousCompletedMonthWindow(jan1Ist, 'Asia/Kolkata');
assert.equal(decWin.monthKey, '2026-12');
assert.equal(decWin.startDate, '2026-12-01');
assert.equal(decWin.endDate, '2026-12-31');
assert.equal(decWin.nextMonthName, 'January');
assert.equal(decWin.nextMonthYear, 2027);

const mar1Leap = new Date('2024-03-01T03:30:00Z');
const febLeapWin = getPreviousCompletedMonthWindow(mar1Leap, 'Asia/Kolkata');
assert.equal(febLeapWin.monthKey, '2024-02');
assert.equal(febLeapWin.totalDays, 29);

const mar1NonLeap = new Date('2026-03-01T03:30:00Z');
const febNonLeapWin = getPreviousCompletedMonthWindow(mar1NonLeap, 'Asia/Kolkata');
assert.equal(febNonLeapWin.monthKey, '2026-02');
assert.equal(febNonLeapWin.totalDays, 28);
console.log('  Passed: Timezone & leap-year calendar month boundary resolution');

// 2. Multi-User Tenant Isolation & Accuracy Tests
const novWin = buildMonthWindowFromKey('2026-11');

const userAData: AppData = {
  ...DEFAULT_DATA,
  profile: {
    age: 20,
    height: 175,
    gender: 'male',
    activityLevel: 'moderate',
    goalWeight: 72,
    weightHistory: [
      { date: '2026-11-02', weight: 75.5 },
      { date: '2026-11-28', weight: 74.2 },
    ],
    currentCalorieTarget: 2200,
    dailyProteinTarget: 140,
  },
  workoutPlans: [
    { day: 'Mon', type: 'PUSH', exercises: [] },
    { day: 'Wed', type: 'PULL', exercises: [] },
    { day: 'Fri', type: 'LEGS', exercises: [] },
    { day: 'Sun', type: 'REST', exercises: [] },
  ],
  workoutLogs: [
    {
      id: 'w1',
      date: '2026-11-02',
      day: 'Mon',
      type: 'PUSH',
      startTime: 1000000,
      endTime: 1000000 + 55 * 60_000,
      exercises: [
        {
          name: 'Bench Press',
          sets: [
            { reps: 8, weight: 60, completed: true },
            { reps: 8, weight: 65, completed: true },
          ],
        },
      ],
    },
    {
      id: 'w2',
      date: '2026-11-25',
      day: 'Wed',
      type: 'PULL',
      exercises: [
        {
          name: 'Bench Press',
          sets: [{ reps: 8, weight: 70, completed: true }],
        },
      ],
    },
    // Prior month log should NOT inflate November sessions
    {
      id: 'w_oct',
      date: '2026-10-15',
      day: 'Thu',
      type: 'PUSH',
      exercises: [{ name: 'Bench Press', sets: [{ reps: 8, weight: 50, completed: true }] }],
    },
  ],
  nutritionLogs: [
    {
      id: 'n1',
      date: '2026-11-02',
      isSaved: true,
      dailyTotal: 2150,
      mealsEaten: [
        { slot: 'breakfast', isSkipped: true, items: [] },
        {
          slot: 'lunch',
          items: [
            { id: 'm1', name: 'Paneer Bowl', calories: 700, protein: 42, carbs: 65, fats: 24, portion: 1, isExtra: false },
          ],
        },
        {
          slot: 'nightCanteen',
          items: [
            { id: 'm2', name: 'Egg Roll', calories: 450, protein: 18, carbs: 42, fats: 20, portion: 1, isExtra: true },
          ],
        },
      ],
    },
  ],
  tasks: [
    {
      id: 't1',
      text: 'Finish Algorithms Sheet',
      completed: true,
      date: '2026-11-03',
      dueDate: '2026-11-04',
      completedAt: '2026-11-03T18:00:00Z',
    },
    {
      id: 't2',
      text: 'Submit Lab Record',
      completed: false,
      date: '2026-11-12',
      dueDate: '2026-11-15',
    },
  ],
  laundryBatches: [
    {
      id: 'l1',
      submitDate: '2026-11-05',
      returnDate: '2026-11-07',
      items: [
        { category: 'T-Shirts', count: 5 },
        { category: 'Trousers', count: 3 },
      ],
      totalClothes: 8,
      status: 'received',
      createdAt: '2026-11-05T10:00:00Z',
    },
  ],
};

const userBData: AppData = {
  ...DEFAULT_DATA,
  tasks: [{ id: 'tb1', text: 'Private User B Secret Task', completed: true, date: '2026-11-10' }],
};

const [summaryA, summaryB] = [
  computeMonthlyAnalytics(
    { uid: 'uid_alpha_111', email: 'alpha@gmail.com', displayName: 'Avineesh', timezone: 'Asia/Kolkata' },
    userAData,
    novWin
  ),
  computeMonthlyAnalytics(
    { uid: 'uid_beta_222', email: 'beta@gmail.com', displayName: 'Rohan', timezone: 'Asia/Kolkata' },
    userBData,
    novWin
  ),
];

assert.equal(summaryA.recipient.attachmentFilename, 'Avineesh (November analytics).pdf');
assert.equal(summaryB.recipient.attachmentFilename, 'Rohan (November analytics).pdf');
assert.equal(summaryA.gym.sessionsCompleted, 2);
assert.equal(summaryA.gym.prevMonthSessions, 1);
assert.equal(summaryA.gym.totalCompletedSets, 3);
assert.equal(summaryA.gym.totalTonnageKg, 8 * 60 + 8 * 65 + 8 * 70);
assert.equal(summaryA.nutrition.daysLogged, 1);
assert.equal(summaryA.nutrition.avgDailyCalories, 1150);
assert.equal(summaryA.diet.extraCalories, 450);
assert.equal(summaryA.tasks.completedCount, 1);
assert.equal(summaryA.tasks.onTimeRatePct, 100);
assert.equal(summaryA.laundry.avgTurnaroundDays, 2);
assert.equal(summaryB.gym.sessionsCompleted, 0);
assert.equal(summaryB.tasks.completedCount, 1);
assert.ok(!JSON.stringify(summaryA).includes('Private User B Secret Task'), 'Data isolation violated');
console.log('  Passed: Per-UID analytics aggregation and strict tenant isolation');

// 3. Deliverability & Zero-Emoji Validation
const emailA = renderMonthlyAnalyticsEmail(summaryA, {
  unsubscribeUrl: 'https://lifeos-gujjeti-avineeshs-projects.vercel.app/api/unsubscribe?token=abc',
});
const check = validateEmailDeliverability(emailA);
assert.equal(check.valid, true, `Deliverability issues: ${check.issues.join(', ')}`);
assert.ok(emailA.html.includes('Google Sans Flex'), 'Email must use Google Sans Flex');
assert.ok(emailA.html.includes('Avineesh (November analytics).pdf'), 'Email must reference PDF filename');
assert.ok(emailA.html.includes('cid:lifeos-logo'), 'Email must embed small app logo');
console.log('  Passed: Email deliverability, Google Sans Flex, logo CID, and zero-emoji guard');

// 4. Signed Unsubscribe HMAC Token Verification
const token = signUnsubscribeToken('uid_alpha_111', 'test-secret-key');
assert.equal(verifyUnsubscribeToken(token, 'test-secret-key'), 'uid_alpha_111');
assert.equal(verifyUnsubscribeToken(token + 'tamper', 'test-secret-key'), null);
assert.equal(verifyUnsubscribeToken(token, 'wrong-secret'), null);
console.log('  Passed: Unsubscribe HMAC token verification & tamper rejection');

console.log('\nALL MONTHLY ANALYTICS & DELIVERABILITY TESTS PASSED!');
