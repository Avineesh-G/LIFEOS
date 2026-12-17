import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { MonthlyMenu } from '../src/data/messMenu.ts';
import { matchLocalFoodDatabase, extractPortionFromText } from '../src/utils/aiNutrition.ts';
import {
  formatQuantityWithUnit,
  prepareMessSlotItems,
  resolveFoodNutrition,
} from '../src/utils/foodCatalogResolver.ts';
import {
  MEAL_SCHEDULE,
  getAllSlotWindowStatuses,
  getSmartOrderedSlots,
  resolveMenuForDate,
} from '../src/utils/mealSchedule.ts';

console.log('Running Nutrition Serving-Quantity, Food Catalog & Schedule Tests...');

// 1. Serving Units & Fractional Quantities (Butter example + general items)
const butter = resolveFoodNutrition('Butter');
assert.equal(butter.servingUnit, 'scoop');
assert.equal(butter.estCalories, 108);
assert.equal(butter.estCarbs, 0);
assert.equal(butter.estFats, 12);
assert.equal(butter.stepSize, 0.5);
assert.equal(formatQuantityWithUnit(1, butter.servingUnit), '1 scoop');
assert.equal(formatQuantityWithUnit(2, butter.servingUnit), '2 scoops');
assert.equal(formatQuantityWithUnit(0.5, butter.servingUnit), '0.5 scoop');

const extractedButter = extractPortionFromText('2 scoops butter');
assert.equal(extractedButter.portion, 2);
assert.equal(extractedButter.cleanName, 'butter');

const localButter = matchLocalFoodDatabase('2 scoops butter');
assert.ok(localButter, 'Expected 2 scoops butter to resolve locally in 0ms');
assert.equal(localButter.name, 'Butter');
assert.equal(localButter.caloriesPerServing, 108);
assert.equal(localButter.detectedPortion, 2);
assert.equal(localButter.totalCalories, 216);
assert.equal(localButter.macros?.fats, 24);
assert.equal(localButter.macros?.carbs, 0);
console.log('  Passed: Butter & natural unit scaling (0.5x / 1x / 2x scoops)');

// 2. Compound Menu Decomposition & Veg Filtering
const decomposedBreakfast = prepareMessSlotItems([
  { name: 'Brown Bread+Butter+Jam', estCalories: 130 },
  { name: 'Tea/Coffee/Milk', estCalories: 80 },
  { name: 'Omelette', estCalories: 120 },
], 'nonveg');
const namesNonVeg = decomposedBreakfast.map((i) => i.name);
assert.ok(namesNonVeg.includes('Brown Bread'), 'Expected Brown Bread separated');
assert.ok(namesNonVeg.includes('Butter'), 'Expected Butter separated');
assert.ok(namesNonVeg.includes('Fruit Jam'), 'Expected Fruit Jam separated');
assert.ok(namesNonVeg.includes('Tea') && namesNonVeg.includes('Coffee') && namesNonVeg.includes('Milk'));
assert.ok(namesNonVeg.includes('Omelette'));

const vegOnly = prepareMessSlotItems([
  { name: 'Chicken Dum Biryani/Paneer Dum Biryani', estCalories: 390 },
  { name: 'Omelette', estCalories: 120 },
  { name: 'Brown Bread+Butter+Jam', estCalories: 130 },
], 'veg');
assert.ok(vegOnly.some((i) => i.name === 'Paneer Dum Biryani'));
assert.ok(!vegOnly.some((i) => i.name.includes('Chicken')));
assert.ok(!vegOnly.some((i) => i.name.includes('Omelette')));
console.log('  Passed: Compound decomposition & veg/non-veg preference filtering');

// 3. Audit 100% of items across Oct / Nov / Dec JSONs + messMenu.ts
const allRawFiles = [
  'src/data/october_2026_processed.json',
  'src/data/november_2026_processed.json',
  'src/data/december_2026_processed.json',
];
let auditedCount = 0;
for (const file of allRawFiles) {
  const days = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const day of days) {
    for (const meal of day.meals) {
      const prepared = prepareMessSlotItems(meal.items, 'nonveg');
      assert.ok(prepared.length > 0, `Empty prepared slot for ${file} day ${day.date} ${meal.slot}`);
      for (const it of prepared) {
        auditedCount++;
        assert.ok(it.estCalories >= 15 && it.estCalories <= 750, `Implausible kcal for ${it.name}: ${it.estCalories}`);
        assert.ok(it.servingUnit && it.servingUnit.length > 0, `Missing unit for ${it.name}`);
        assert.ok((it.estProtein ?? 0) >= 0 && (it.estCarbs ?? 0) >= 0 && (it.estFats ?? 0) >= 0);
      }
    }
  }
}
const gheeRice = resolveFoodNutrition('Ghee Rice');
assert.ok(gheeRice.estCalories >= 200, `Expected Ghee Rice >= 200 kcal, got ${gheeRice.estCalories}`);
const lemonWaterNoSugar = resolveFoodNutrition('Lemon Water w/o Sugar + Sabja Seeds');
assert.ok(lemonWaterNoSugar.estCalories <= 40, `Expected Lemon Water <= 40 kcal, got ${lemonWaterNoSugar.estCalories}`);
console.log(`  Passed: Audited ${auditedCount} resolved mess items across all months (zero anomalies)`);

// 4. Exact Serving Windows (7:30-9:10 AM, 12:30-2:00 PM, 4:00-6:00 PM, 7:15-9:00 PM, 10:30 PM-12:30 AM)
assert.equal(MEAL_SCHEDULE.find((s) => s.slot === 'breakfast')?.timeLabel, '7:30–9:10 AM');
assert.equal(MEAL_SCHEDULE.find((s) => s.slot === 'lunch')?.timeLabel, '12:30–2:00 PM');
assert.equal(MEAL_SCHEDULE.find((s) => s.slot === 'snacks')?.timeLabel, '4:00–6:00 PM');
assert.equal(MEAL_SCHEDULE.find((s) => s.slot === 'dinner')?.timeLabel, '7:15–9:00 PM');

assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 7, 45)).liveSlot, 'breakfast');
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 9, 15)).liveSlot, null);
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 9, 15)).nextUpcomingSlot, 'lunch');
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 13, 0)).liveSlot, 'lunch');
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 16, 45)).liveSlot, 'snacks');
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 19, 30)).liveSlot, 'dinner');
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 17, 23, 45)).liveSlot, 'nightCanteen');
assert.equal(getAllSlotWindowStatuses(new Date(2026, 11, 18, 0, 15)).liveSlot, 'nightCanteen');

const smartAtDinner = getSmartOrderedSlots(new Date(2026, 11, 17, 19, 45));
assert.equal(smartAtDinner[0].slot, 'dinner', 'Dinner must lead Smart Order during 7:15-9:00 PM');
console.log('  Passed: Exact serving-window & midnight Night Canteen transitions');

// 5. Day & Weekday Resolution Beyond Day 19 & Future Months
const tsRaw = fs.readFileSync('src/data/messMenu.ts', 'utf8');
const marker = 'export const MONTHLY_MESS_MENU: MonthlyMenu[] = ';
const MONTHLY_MESS_MENU: MonthlyMenu[] = JSON.parse(
  tsRaw.slice(tsRaw.indexOf(marker) + marker.length).trim().replace(/;$/, '')
);
const dec17 = resolveMenuForDate(new Date(2026, 11, 17), MONTHLY_MESS_MENU);
assert.equal(dec17?.dayName, 'Thursday');
const dec25 = resolveMenuForDate(new Date(2026, 11, 25), MONTHLY_MESS_MENU); // Dec 25, 2026 is Friday (> day 19!)
assert.equal(dec25?.dayName, 'Friday');
const jan4_2027 = resolveMenuForDate(new Date(2027, 0, 4), MONTHLY_MESS_MENU); // Jan 4, 2027 is Monday
assert.equal(jan4_2027?.dayName, 'Monday');
console.log('  Passed: Exact weekday & multi-month fallback menu resolution');

console.log('\nALL NUTRITION QUANTITY, UNIT & SCHEDULE TESTS PASSED!');

