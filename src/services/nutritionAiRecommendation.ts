import { executeAIRequest } from './ai/aiGateway.ts';
import { sanitizeModelText } from './ai/responseSchema.ts';
import {
  getLetAiReadData,
  getSectionPermissions,
  getGroqApiKey,
  getAiProxyUrl,
} from '../utils/aiSecurity.ts';
import { resolveItemProteinLocal } from '../utils/aiNutrition.ts';
import type { MealSlot, WorkoutLog, WorkoutPlan } from '../types.ts';

export type RecommendationVerdict = 'eat' | 'avoid' | 'neutral';

export interface ItemRecommendation {
  name: string;
  slot?: MealSlot;
  verdict: RecommendationVerdict;
  reason: string;
  calories: number;
  protein: number;
}

export interface GymWorkoutContext {
  splitType: string;
  isRestDay: boolean;
  isCompletedToday: boolean;
  exerciseCount: number;
  completedSets: number;
  intensity: 'high' | 'moderate' | 'recovery';
  summaryLabel: string;
}

export interface NutritionAiRecommendationResult {
  headline: string;
  gymFocusNote: string;
  source: 'ai' | 'smart-local';
  generatedAt: number;
  gymContext: GymWorkoutContext;
  byItemName: Record<string, ItemRecommendation>;
  topEat: ItemRecommendation[];
  topAvoid: ItemRecommendation[];
}

export interface NutritionRecommendationInput {
  todayDateStr: string;
  dayName: string;
  workoutPlans: WorkoutPlan[];
  workoutLogs: WorkoutLog[];
  calorieTarget: number;
  caloriesEaten: number;
  proteinEaten: number;
  proteinTarget?: number;
  messItemsBySlot: Record<MealSlot, { name: string; estCalories: number; estProtein?: number }[]>;
  aiProteinMap: Record<string, number>;
}

const CACHE_PREFIX = 'lifeos_nutri_ai_rec_v1_';

const AVOID_KEYWORDS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\bsamosa\b|\bvada\b|\bbajji\b|\bpakod|\bfryums\b|\bchips\b|\bpapad\b/i, reason: 'Deep-fried oils slow muscle recovery' },
  { pattern: /\bpoori\b|\bbhatur/i, reason: 'Heavy refined oil load — swap for roti/pulka' },
  { pattern: /\bhalwa\b|\bladdu\b|\bpeda\b|\bgulab\b|\bkheer\b|\bpayasam\b|\bjalebi\b|\bbrownie\b|\bcake\b|\bsweet\b/i, reason: 'Refined sugar excess — skips protein goal' },
  { pattern: /\bjam\b|\bsugar\b|\bchocos\b/i, reason: 'Simple sugar spike with low satiety' },
  { pattern: /\bbutter masala\b|\bcream\b|\bmacroni\b|\bpasta\b|\bnoodles\b|\bmanchurian\b/i, reason: 'High oil/refined carb ratio — keep portion small' },
];

const EAT_KEYWORDS: { pattern: RegExp; highIntensityReason: string; recoveryReason: string }[] = [
  {
    pattern: /\begg\b|\bomlete|\bomelette|\bchicken\b|\bfish\b/i,
    highIntensityReason: 'Bioavailable complete protein for post-workout muscle repair',
    recoveryReason: 'Lean complete protein preserves strength on recovery day',
  },
  {
    pattern: /\bpaneer\b|\bsoya\b/i,
    highIntensityReason: 'Dense vegetarian protein fueling hypertrophy recovery',
    recoveryReason: 'Slow-digesting protein keeping recovery macros on target',
  },
  {
    pattern: /\bsprouts\b|\brajma\b|\bchana\b|\bchole\b|\bdal\b|\bmoong\b|\blentil/i,
    highIntensityReason: 'Plant protein + fiber sustains energy across heavy sets',
    recoveryReason: 'Clean fiber-rich protein supports gut & muscle recovery',
  },
  {
    pattern: /\bcurd\b|\byogurt\b|\bbuttermilk\b|\blassi\b|\bmilk\b|\bragi\b/i,
    highIntensityReason: 'Hydrating electrolytes, calcium & dairy protein for recovery',
    recoveryReason: 'Supports hydration & digestive recovery today',
  },
  {
    pattern: /\bbanana\b|\bpoha\b|\bidly\b|\bdosa\b|\bpesarattu\b|\bupma\b|\bmuseli\b|\bcornflakes\b/i,
    highIntensityReason: 'Clean glycogen fuel to power your workout volume',
    recoveryReason: 'Light, easy-to-digest complex fuel',
  },
  {
    pattern: /\bpulka\b|\broti\b|\bchapathi\b|\bsalad\b|\bsoup\b|\bfruit\b/i,
    highIntensityReason: 'Clean complex carbs & micronutrients with zero excess grease',
    recoveryReason: 'Low-oil fiber & micronutrients ideal for active recovery',
  },
];

export function extractGymWorkoutContext(
  dayName: string,
  todayDateStr: string,
  workoutPlans: WorkoutPlan[] = [],
  workoutLogs: WorkoutLog[] = []
): GymWorkoutContext {
  const todayLog = workoutLogs.find((l) => l.date === todayDateStr);
  const matchingPlan = workoutPlans.find(
    (p) => p.day.toLowerCase() === dayName.toLowerCase()
  );

  const rawType = (todayLog?.type || matchingPlan?.type || 'Rest & Recovery').trim();
  const isRestDay =
    rawType.toLowerCase().includes('rest') ||
    (!todayLog && (!matchingPlan || matchingPlan.exercises.length === 0));

  const exercises = todayLog?.exercises || matchingPlan?.exercises || [];
  let completedSets = 0;
  if (todayLog) {
    for (const ex of todayLog.exercises || []) {
      completedSets += (ex.sets || []).filter((s) => s.completed).length;
    }
  }
  const isCompletedToday = Boolean(todayLog?.isSaved || completedSets > 0);

  let intensity: 'high' | 'moderate' | 'recovery' = 'recovery';
  if (!isRestDay) {
    const heavyMatch = /push|pull|leg|chest|back|shoulder|arm|upper|lower|full|hypertrophy|strength/i.test(
      rawType
    );
    intensity = heavyMatch || exercises.length >= 4 ? 'high' : 'moderate';
  }

  const summaryLabel = isRestDay
    ? 'Rest & Recovery Day'
    : isCompletedToday
    ? `${rawType} Completed (${completedSets} sets)`
    : `${rawType} Scheduled (${exercises.length} exercises)`;

  return {
    splitType: rawType,
    isRestDay,
    isCompletedToday,
    exerciseCount: exercises.length,
    completedSets,
    intensity,
    summaryLabel,
  };
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function computeDeterministicRecommendations(
  input: NutritionRecommendationInput
): NutritionAiRecommendationResult {
  const gym = extractGymWorkoutContext(
    input.dayName,
    input.todayDateStr,
    input.workoutPlans,
    input.workoutLogs
  );

  const proteinTarget = input.proteinTarget ?? 140;
  const proteinGap = Math.max(0, proteinTarget - input.proteinEaten);
  const caloriesRemaining = Math.max(0, input.calorieTarget - input.caloriesEaten);
  const tightCalorieBudget = caloriesRemaining < 550;

  const byItemName: Record<string, ItemRecommendation> = {};
  const eatCandidates: (ItemRecommendation & { score: number })[] = [];
  const avoidCandidates: (ItemRecommendation & { score: number })[] = [];

  const slots: MealSlot[] = ['breakfast', 'lunch', 'snacks', 'dinner', 'nightCanteen'];

  for (const slot of slots) {
    const items = input.messItemsBySlot[slot] || [];
    for (const item of items) {
      const estProtein =
        item.estProtein !== undefined
          ? item.estProtein
          : resolveItemProteinLocal(item.name, item.estCalories, input.aiProteinMap);
      const proteinDensity = item.estCalories > 0 ? (estProtein / item.estCalories) * 100 : 0;

      let verdict: RecommendationVerdict = 'neutral';
      let reason = '';
      let score = 0;

      // Avoid matching first (fried, high sugar, greasy snacks)
      const avoidMatch = AVOID_KEYWORDS.find((rule) => rule.pattern.test(item.name));
      if (avoidMatch) {
        verdict = 'avoid';
        reason =
          gym.isRestDay
            ? `${avoidMatch.reason} (especially on ${gym.splitType})`
            : gym.isCompletedToday
            ? `${avoidMatch.reason} after ${gym.splitType}`
            : avoidMatch.reason;
        score = 80 + Math.round(item.estCalories / 25);
      } else if (
        (gym.isRestDay || tightCalorieBudget) &&
        /biryani|paratha|fried rice/i.test(item.name) &&
        item.estCalories >= 280
      ) {
        verdict = 'avoid';
        reason = tightCalorieBudget
          ? `Calorie-heavy (${item.estCalories} kcal) with ${caloriesRemaining} kcal remaining`
          : `Heavy carb-fat combo for Rest Day — opt for pulka/dal`;
        score = 72;
      } else {
        const eatMatch = EAT_KEYWORDS.find((rule) => rule.pattern.test(item.name));
        if (proteinDensity >= 5 || estProtein >= 12) {
          verdict = 'eat';
          score = Math.round(estProtein * 4 + proteinDensity * 3);
          reason = eatMatch
            ? gym.intensity === 'recovery'
              ? `${Math.round(estProtein)}g protein · ${eatMatch.recoveryReason}`
              : `${Math.round(estProtein)}g protein · ${eatMatch.highIntensityReason}`
            : `${Math.round(estProtein)}g protein boosts ${gym.isRestDay ? 'recovery' : gym.splitType}`;
        } else if (eatMatch && (!tightCalorieBudget || item.estCalories <= 240)) {
          verdict = 'eat';
          score = Math.round(estProtein * 2.5 + (item.estCalories <= 220 ? 18 : 8));
          reason =
            gym.intensity === 'recovery'
              ? eatMatch.recoveryReason
              : eatMatch.highIntensityReason;
        }
      }

      const rec: ItemRecommendation = {
        name: item.name,
        slot,
        verdict,
        reason,
        calories: item.estCalories,
        protein: Math.round(estProtein * 10) / 10,
      };
      byItemName[normalizeName(item.name)] = rec;

      if (verdict === 'eat') {
        eatCandidates.push({ ...rec, score });
      } else if (verdict === 'avoid') {
        avoidCandidates.push({ ...rec, score });
      }
    }
  }

  eatCandidates.sort((a, b) => b.score - a.score);
  avoidCandidates.sort((a, b) => b.score - a.score);

  const dedupeByNorm = <T extends ItemRecommendation>(list: T[], limit: number): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of list) {
      const k = normalizeName(item.name);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
      if (out.length >= limit) break;
    }
    return out;
  };

  const headline = gym.isRestDay
    ? 'Recovery Fueling Plan'
    : gym.isCompletedToday
    ? `Post-${gym.splitType} Recovery Picks`
    : `${gym.splitType} Performance Fuel`;

  const gymFocusNote =
    proteinGap > 0
      ? `${gym.summaryLabel} · Need ~${proteinGap}g more protein within ${caloriesRemaining} kcal left.`
      : `${gym.summaryLabel} · Protein target hit (${input.proteinEaten}g), keep carbs clean.`;

  return {
    headline,
    gymFocusNote,
    source: 'smart-local',
    generatedAt: Date.now(),
    gymContext: gym,
    byItemName,
    topEat: dedupeByNorm(eatCandidates, 6),
    topAvoid: dedupeByNorm(avoidCandidates, 4),
  };
}

function extractJsonObject(raw: string): any {
  const clean = sanitizeModelText(raw);
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(clean.slice(start, end + 1));
  } catch {
    return null;
  }
}

const inFlightRecommendationRequests = new Map<string, Promise<NutritionAiRecommendationResult>>();

export function canRunAiMealRecommendations(): boolean {
  const permissions = getSectionPermissions();
  const hasCredentials = Boolean(getGroqApiKey() || getAiProxyUrl());
  return Boolean(getLetAiReadData() && permissions.nutrition && permissions.gym && hasCredentials);
}

export async function generateAiMealRecommendations(
  input: NutritionRecommendationInput,
  options?: { forceRefresh?: boolean }
): Promise<NutritionAiRecommendationResult> {
  if (!canRunAiMealRecommendations()) {
    return computeDeterministicRecommendations(input);
  }

  const gym = extractGymWorkoutContext(
    input.dayName,
    input.todayDateStr,
    input.workoutPlans,
    input.workoutLogs
  );

  const proteinBucket = Math.floor(input.proteinEaten / 35);
  const calBucket = Math.floor(input.caloriesEaten / 400);
  const cacheKey = `${CACHE_PREFIX}${input.todayDateStr}_${normalizeName(gym.splitType)}_${gym.isCompletedToday ? 1 : 0}_${proteinBucket}_${calBucket}`;

  if (!options?.forceRefresh && typeof window !== 'undefined') {
    try {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as NutritionAiRecommendationResult;
        if (parsed && parsed.byItemName && Date.now() - parsed.generatedAt < 6 * 60 * 60 * 1000) {
          return parsed;
        }
      }
    } catch {}
  }

  const existingInFlight = inFlightRecommendationRequests.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runPromise = (async (): Promise<NutritionAiRecommendationResult> => {
    const localBaseline = computeDeterministicRecommendations(input);

    // Build compact prompt from non-canteen core mess meals so AI output is crisp & grounded
    const coreSlots: MealSlot[] = ['breakfast', 'lunch', 'snacks', 'dinner'];
    const menuLines: string[] = [];
    for (const s of coreSlots) {
      const items = (input.messItemsBySlot[s] || []).slice(0, 14);
      if (items.length === 0) continue;
      menuLines.push(
        `${s.toUpperCase()}: ${items
          .map((i) => `${i.name} (${i.estCalories}cal/${Math.round(i.estProtein ?? resolveItemProteinLocal(i.name, i.estCalories, input.aiProteinMap))}gP)`)
          .join(', ')}`
      );
    }

    if (menuLines.length === 0) return localBaseline;

    const proteinTarget = input.proteinTarget ?? 140;
    const caloriesRemaining = Math.max(0, input.calorieTarget - input.caloriesEaten);

    try {
      const response = await executeAIRequest({
        messages: [
          {
            role: 'system',
            content:
              'You are LifeOS Sports Nutrition AI. Analyze the user’s gym workout status and today’s mess menu items, then return ONLY valid JSON selecting exact menu item names to EAT and AVOID/LIMIT.',
          },
          {
            role: 'user',
            content: `Workout Today: ${gym.summaryLabel} (intensity: ${gym.intensity})
Nutrition Status: ${input.caloriesEaten}/${input.calorieTarget} kcal eaten (${caloriesRemaining} kcal left), Protein: ${input.proteinEaten}/${proteinTarget}g

Today's Mess Menu:
${menuLines.join('\n')}

Return strict JSON:
{
  "headline": "max 6 words tailored to workout",
  "gymFocusNote": "1 concise sentence connecting today's workout + macro targets",
  "eat": [{"name": "EXACT_MENU_ITEM_NAME", "reason": "short <=8 word reason"}],
  "avoid": [{"name": "EXACT_MENU_ITEM_NAME", "reason": "short <=8 word reason"}]
}
Pick up to 6 best EAT items and up to 4 AVOID items strictly from the menu list above.`,
          },
        ],
        temperature: 0.2,
        maxTokens: 650,
      });

      const parsed = extractJsonObject(response.text);
      if (!parsed || typeof parsed !== 'object') return localBaseline;

      const mergedByName = { ...localBaseline.byItemName };
      const findKnownItem = (rawName: string): ItemRecommendation | undefined => {
        const norm = normalizeName(String(rawName || ''));
        if (!norm) return undefined;
        if (mergedByName[norm]) return mergedByName[norm];
        const key = Object.keys(mergedByName).find(
          (k) => k.includes(norm) || norm.includes(k)
        );
        return key ? mergedByName[key] : undefined;
      };

      const nextTopEat: ItemRecommendation[] = [];
      if (Array.isArray(parsed.eat)) {
        for (const entry of parsed.eat) {
          const match = findKnownItem(entry?.name);
          if (!match) continue;
          const updated: ItemRecommendation = {
            ...match,
            verdict: 'eat',
            reason: String(entry?.reason || match.reason || 'High-value workout fuel').slice(0, 90),
          };
          mergedByName[normalizeName(match.name)] = updated;
          nextTopEat.push(updated);
        }
      }

      const nextTopAvoid: ItemRecommendation[] = [];
      if (Array.isArray(parsed.avoid)) {
        for (const entry of parsed.avoid) {
          const match = findKnownItem(entry?.name);
          if (!match) continue;
          const updated: ItemRecommendation = {
            ...match,
            verdict: 'avoid',
            reason: String(entry?.reason || match.reason || 'Less optimal for today’s goal').slice(0, 90),
          };
          mergedByName[normalizeName(match.name)] = updated;
          nextTopAvoid.push(updated);
        }
      }

      const aiResult: NutritionAiRecommendationResult = {
        headline: String(parsed.headline || localBaseline.headline).slice(0, 64),
        gymFocusNote: String(parsed.gymFocusNote || localBaseline.gymFocusNote).slice(0, 140),
        source: 'ai',
        generatedAt: Date.now(),
        gymContext: gym,
        byItemName: mergedByName,
        topEat: nextTopEat.length > 0 ? nextTopEat.slice(0, 6) : localBaseline.topEat,
        topAvoid: nextTopAvoid.length > 0 ? nextTopAvoid.slice(0, 4) : localBaseline.topAvoid,
      };

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(aiResult));
        } catch {}
      }

      return aiResult;
    } catch {
      return localBaseline;
    }
  })();

  inFlightRecommendationRequests.set(cacheKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightRecommendationRequests.delete(cacheKey);
  }
}

export function lookupMenuItemVerdict(
  result: NutritionAiRecommendationResult | null | undefined,
  itemName: string
): ItemRecommendation | undefined {
  if (!result) return undefined;
  return result.byItemName[normalizeName(itemName)];
}

