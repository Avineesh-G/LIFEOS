import type { MenuItem, MessType } from '../types';

export interface ResolvedFoodNutrition {
  canonicalName: string;
  estCalories: number;
  estProtein: number;
  estCarbs: number;
  estFats: number;
  servingUnit: string;
  servingWeightG: number;
  stepSize: 0.5 | 1;
  diet: 'veg' | 'non-veg' | null;
}

interface CatalogRule {
  pattern: RegExp;
  canonicalName?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fats: number;
  unit: string;
  grams: number;
  step: 0.5 | 1;
  diet?: 'veg' | 'non-veg' | null;
}

/**
 * Ordered high-precision rule table matching specific composite dish names BEFORE generic ingredients
 * (so "Ghee Rice" and "Ghee Podi Dosa" match full dishes instead of bare "Ghee").
 */
const CATALOG_RULES: CatalogRule[] = [
  // Spreads, Condiments & Fats (explicit scoop/tbsp units)
  { pattern: /\bpeanut\s*butter\b/i, canonicalName: 'Peanut Butter', kcal: 94, protein: 4.0, carbs: 3.0, fats: 8.0, unit: 'scoop', grams: 16, step: 0.5, diet: 'veg' },
  { pattern: /^butter$/i, canonicalName: 'Butter', kcal: 108, protein: 0.1, carbs: 0.0, fats: 12.0, unit: 'scoop', grams: 15, step: 0.5, diet: 'veg' },
  { pattern: /^(?:fruit\s+)?jam$/i, canonicalName: 'Fruit Jam', kcal: 42, protein: 0.0, carbs: 10.5, fats: 0.0, unit: 'scoop', grams: 15, step: 0.5, diet: 'veg' },
  { pattern: /^(?:pure\s+)?ghee$/i, canonicalName: 'Ghee', kcal: 90, protein: 0.0, carbs: 0.0, fats: 10.0, unit: 'scoop', grams: 10, step: 0.5, diet: 'veg' },
  { pattern: /\bhoney\b/i, canonicalName: 'Honey', kcal: 46, protein: 0.0, carbs: 12.0, fats: 0.0, unit: 'tbsp', grams: 15, step: 0.5, diet: 'veg' },
  { pattern: /\b(?:idly|idli)\s*podi\b|\bpodi\b/i, kcal: 40, protein: 1.5, carbs: 4.5, fats: 1.8, unit: 'scoop', grams: 15, step: 0.5, diet: 'veg' },
  { pattern: /\bchutney\b|\bpickle\b/i, kcal: 38, protein: 0.9, carbs: 4.5, fats: 1.8, unit: 'scoop', grams: 30, step: 0.5, diet: 'veg' },

  // Zero/Low-Calorie Drinks & Salads (fixes broken 150 kcal defaults)
  { pattern: /\blemon\s*water.*(?:w\/o|without)\s*sugar/i, kcal: 20, protein: 0.3, carbs: 4.5, fats: 0.2, unit: 'glass', grams: 250, step: 1, diet: 'veg' },
  { pattern: /\blemon\s*water/i, kcal: 55, protein: 0.3, carbs: 13.5, fats: 0.2, unit: 'glass', grams: 250, step: 1, diet: 'veg' },
  { pattern: /\bonion\s*small\s*pieces\b|\bcut\s*onion/i, kcal: 20, protein: 0.6, carbs: 4.5, fats: 0.1, unit: 'bowl', grams: 50, step: 0.5, diet: 'veg' },
  { pattern: /\bcarrot.*cucumber.*salad\b|\bonion.*tomato.*salad\b|\bsalad\b/i, kcal: 35, protein: 1.2, carbs: 7.0, fats: 0.3, unit: 'bowl', grams: 100, step: 0.5, diet: 'veg' },

  // Specific Combined / Ghee Dishes (must appear BEFORE generic dosa/rice/idli/pongal rules)
  { pattern: /\bghee\s*(?:\+\s*)?(?:podi\s*)?(?:masala\s*)?dosa\b/i, canonicalName: 'Ghee Podi Dosa', kcal: 195, protein: 4.0, carbs: 26.0, fats: 8.5, unit: 'pc', grams: 110, step: 1, diet: 'veg' },
  { pattern: /\bghee\s*rice\b/i, canonicalName: 'Ghee Rice', kcal: 235, protein: 3.8, carbs: 39.0, fats: 7.0, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bpongal\b/i, canonicalName: 'Ven Pongal', kcal: 230, protein: 5.5, carbs: 35.0, fats: 7.5, unit: 'bowl', grams: 160, step: 0.5, diet: 'veg' },

  // Breads, Rotis & Parathas (per 1 slice / piece)
  { pattern: /\bbrown\s*bread\b/i, canonicalName: 'Brown Bread', kcal: 72, protein: 2.6, carbs: 13.5, fats: 0.9, unit: 'slice', grams: 30, step: 1, diet: 'veg' },
  { pattern: /\bwhite\s*bread\b|^bread(?:\s*slice)?$/i, canonicalName: 'White Bread', kcal: 75, protein: 2.3, carbs: 14.2, fats: 0.8, unit: 'slice', grams: 30, step: 1, diet: 'veg' },
  { pattern: /\bpaneer\s*paratha\b/i, canonicalName: 'Paneer Paratha', kcal: 220, protein: 8.5, carbs: 25.0, fats: 9.5, unit: 'pc', grams: 90, step: 1, diet: 'veg' },
  { pattern: /\baloo\s*paratha\b|\bmix\s*veg\s*paratha\b/i, kcal: 195, protein: 4.5, carbs: 28.0, fats: 7.5, unit: 'pc', grams: 90, step: 1, diet: 'veg' },
  { pattern: /\btepla\b|\bthepla\b|\bparatha\b|\bparotta\b/i, kcal: 165, protein: 4.2, carbs: 24.0, fats: 5.8, unit: 'pc', grams: 75, step: 1, diet: 'veg' },
  { pattern: /\bbhature\b|\bbhatura\b/i, canonicalName: 'Bhature', kcal: 190, protein: 4.2, carbs: 25.0, fats: 8.0, unit: 'pc', grams: 75, step: 1, diet: 'veg' },
  { pattern: /\bpoori\b|\bpuri\b/i, kcal: 120, protein: 2.2, carbs: 15.0, fats: 5.8, unit: 'pc', grams: 40, step: 1, diet: 'veg' },
  { pattern: /\bnaan\b/i, kcal: 210, protein: 5.8, carbs: 34.0, fats: 5.5, unit: 'pc', grams: 85, step: 1, diet: 'veg' },
  { pattern: /\bchapati\b|\bchapathi\b|\broti\b|\bphulka\b|\bpulka\b/i, kcal: 104, protein: 3.5, carbs: 20.0, fats: 1.2, unit: 'pc', grams: 40, step: 1, diet: 'veg' },

  // South Indian Breakfast (normalized per 1 piece or 1 bowl)
  { pattern: /\bmasala\s*dosa\b/i, canonicalName: 'Masala Dosa', kcal: 185, protein: 4.2, carbs: 29.0, fats: 5.8, unit: 'pc', grams: 120, step: 1, diet: 'veg' },
  { pattern: /\bkaram\s*dosa\b|\bonion\s*dosa\b|\bpesarattu\b|\buttapam\b|\butappam\b/i, kcal: 145, protein: 4.2, carbs: 23.0, fats: 4.0, unit: 'pc', grams: 100, step: 1, diet: 'veg' },
  { pattern: /\bdosa\b/i, canonicalName: 'Plain Dosa', kcal: 130, protein: 3.2, carbs: 22.0, fats: 3.2, unit: 'pc', grams: 85, step: 1, diet: 'veg' },
  { pattern: /\bidli\b|\bidly\b/i, canonicalName: 'Idli', kcal: 65, protein: 2.1, carbs: 13.0, fats: 0.4, unit: 'pc', grams: 45, step: 1, diet: 'veg' },
  { pattern: /\bsambar\s*vada\b/i, kcal: 165, protein: 5.2, carbs: 20.0, fats: 7.0, unit: 'pc', grams: 80, step: 1, diet: 'veg' },
  { pattern: /\bvada\b|\bmindu\b|\bmethivada\b|\bmethi\s*vada\b|\bbonda\b/i, kcal: 135, protein: 3.6, carbs: 14.0, fats: 7.2, unit: 'pc', grams: 55, step: 1, diet: 'veg' },
  { pattern: /\bpoha\b|\buggani\b|\bupma\b|\bsemiya\b|\bsevai\b/i, kcal: 195, protein: 4.2, carbs: 34.0, fats: 4.8, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bchocos\b|\bcornflakes\b|\bmuesli\b/i, kcal: 145, protein: 3.2, carbs: 29.0, fats: 1.5, unit: 'bowl', grams: 35, step: 0.5, diet: 'veg' },
  { pattern: /\bsprouts\b/i, canonicalName: 'Mixed Sprouts', kcal: 55, protein: 4.2, carbs: 9.0, fats: 0.4, unit: 'cup', grams: 60, step: 0.5, diet: 'veg' },

  // Rice & Biryanis (1 bowl / 1 plate)
  { pattern: /\bchicken\s*(?:dum\s*|fry\s*piece\s*)?biryani\b/i, canonicalName: 'Chicken Dum Biryani', kcal: 390, protein: 22.0, carbs: 46.0, fats: 13.0, unit: 'plate', grams: 250, step: 0.5, diet: 'non-veg' },
  { pattern: /\bpaneer\s*(?:dum\s*|fry\s*piece\s*)?biryani\b/i, canonicalName: 'Paneer Dum Biryani', kcal: 360, protein: 14.0, carbs: 46.0, fats: 13.5, unit: 'plate', grams: 250, step: 0.5, diet: 'veg' },
  { pattern: /\bveg\s*biryani\b|\bpulao\b|\bpulav\b|\bbisbele\b|\bbisi\s*bele\b/i, kcal: 235, protein: 5.5, carbs: 41.0, fats: 5.5, unit: 'bowl', grams: 180, step: 0.5, diet: 'veg' },
  { pattern: /\bfried\s*rice\b/i, kcal: 250, protein: 5.5, carbs: 41.0, fats: 7.0, unit: 'bowl', grams: 180, step: 0.5, diet: 'veg' },
  { pattern: /\bjeera\s*rice\b|\bcurd\s*rice\b/i, kcal: 205, protein: 4.0, carbs: 36.0, fats: 4.8, unit: 'bowl', grams: 160, step: 0.5, diet: 'veg' },
  { pattern: /\bwhite\s*rice\b|\bsteamed\s*rice\b|\bbrown\s*rice\b|\brice\b/i, kcal: 175, protein: 3.5, carbs: 38.0, fats: 0.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },

  // Proteins, Eggs, Paneer & Non-Veg Curries
  { pattern: /\bboiled\s*egg\b/i, canonicalName: 'Boiled Egg', kcal: 78, protein: 6.3, carbs: 0.6, fats: 5.3, unit: 'egg', grams: 50, step: 1, diet: 'non-veg' },
  { pattern: /\bomelette\b|\bomlete?\b|\bomelet\b/i, canonicalName: 'Omelette (2 Eggs)', kcal: 195, protein: 12.5, carbs: 2.5, fats: 15.0, unit: 'pc', grams: 110, step: 1, diet: 'non-veg' },
  { pattern: /\begg\s*(?:curry|bhurji|masala)\b/i, kcal: 210, protein: 13.0, carbs: 7.5, fats: 14.0, unit: 'bowl', grams: 150, step: 0.5, diet: 'non-veg' },
  { pattern: /\bchicken\s*(?:65|fry|tikka|kebab|chilli|manchurian)\b|\bchilli\s*chicken\b/i, kcal: 245, protein: 22.0, carbs: 8.0, fats: 14.0, unit: 'bowl', grams: 130, step: 0.5, diet: 'non-veg' },
  { pattern: /\bchicken\b|\bmurgh\b/i, kcal: 260, protein: 24.0, carbs: 7.5, fats: 14.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'non-veg' },
  { pattern: /\bfish\b/i, kcal: 215, protein: 20.0, carbs: 6.5, fats: 12.0, unit: 'bowl', grams: 130, step: 0.5, diet: 'non-veg' },
  { pattern: /\bpaneer\s*(?:butter|makhani|shahi|65|chilli)\b|\bchilli\s*paneer\b/i, kcal: 285, protein: 13.5, carbs: 14.0, fats: 19.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bpaneer\b/i, kcal: 245, protein: 14.0, carbs: 10.0, fats: 16.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },

  // Dals, Soups & Sabzi
  { pattern: /\bdal\s*makhani\b/i, kcal: 230, protein: 8.5, carbs: 24.0, fats: 11.0, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\brajma\b|\bchole\b|\bchana\b/i, kcal: 195, protein: 9.5, carbs: 30.0, fats: 4.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bdal\b/i, kcal: 150, protein: 8.0, carbs: 21.0, fats: 3.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bsambar\b|\bsambhar\b/i, kcal: 95, protein: 4.2, carbs: 15.0, fats: 2.0, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\brasam\b/i, kcal: 45, protein: 1.5, carbs: 8.0, fats: 0.8, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bkadhi\b|\bkadi\b/i, kcal: 165, protein: 5.5, carbs: 17.0, fats: 8.5, unit: 'bowl', grams: 150, step: 0.5, diet: 'veg' },
  { pattern: /\bboil.*peanuts\b|\bpeanuts\b/i, kcal: 165, protein: 7.5, carbs: 6.0, fats: 13.5, unit: 'bowl', grams: 45, step: 0.5, diet: 'veg' },

  // Beverages & Dairy
  { pattern: /\bragi\s*(?:malt|java)\b/i, canonicalName: 'Ragi Malt / Java', kcal: 95, protein: 3.5, carbs: 18.0, fats: 1.0, unit: 'cup', grams: 200, step: 1, diet: 'veg' },
  { pattern: /\bcold\s*badam\s*milk\b|\bbadam\s*milk\b/i, kcal: 155, protein: 5.5, carbs: 20.0, fats: 5.8, unit: 'glass', grams: 220, step: 1, diet: 'veg' },
  { pattern: /\b(?:banana\s*)?milk\s*shake\b|\bcold\s*coffee\b/i, kcal: 210, protein: 6.0, carbs: 32.0, fats: 6.5, unit: 'glass', grams: 250, step: 1, diet: 'veg' },
  { pattern: /\bbutter\s*milk\b|\bchaas\b/i, kcal: 50, protein: 3.0, carbs: 4.8, fats: 1.8, unit: 'glass', grams: 250, step: 1, diet: 'veg' },
  { pattern: /\bcurd\b|\braita\b|\bdahi\b/i, kcal: 90, protein: 5.2, carbs: 6.5, fats: 4.8, unit: 'bowl', grams: 130, step: 0.5, diet: 'veg' },
  { pattern: /\bjuice\b/i, kcal: 95, protein: 1.2, carbs: 22.0, fats: 0.3, unit: 'glass', grams: 220, step: 1, diet: 'veg' },
  { pattern: /\bbournvita\b/i, kcal: 145, protein: 6.5, carbs: 19.0, fats: 5.0, unit: 'glass', grams: 220, step: 1, diet: 'veg' },
  { pattern: /\bcoffee\b/i, kcal: 90, protein: 2.5, carbs: 13.0, fats: 3.0, unit: 'cup', grams: 180, step: 1, diet: 'veg' },
  { pattern: /\btea\b|\bchai\b/i, kcal: 75, protein: 2.2, carbs: 11.0, fats: 2.4, unit: 'cup', grams: 180, step: 1, diet: 'veg' },
  { pattern: /\bmilk\b/i, kcal: 150, protein: 8.0, carbs: 12.0, fats: 8.0, unit: 'glass', grams: 250, step: 0.5, diet: 'veg' },

  // Snacks, Chaats & Sweets
  { pattern: /\bpav\s*bhaji\b/i, kcal: 320, protein: 7.0, carbs: 45.0, fats: 12.5, unit: 'plate', grams: 220, step: 0.5, diet: 'veg' },
  { pattern: /\bvada\s*pav\b/i, kcal: 245, protein: 4.8, carbs: 35.0, fats: 9.5, unit: 'pc', grams: 110, step: 1, diet: 'veg' },
  { pattern: /\bsamosa\b|\bkachori\b/i, kcal: 220, protein: 3.8, carbs: 27.0, fats: 11.0, unit: 'pc', grams: 80, step: 1, diet: 'veg' },
  { pattern: /\bpunugulu\b|\bpakoda\b|\bbajji\b|\bmirchi\b/i, kcal: 175, protein: 4.0, carbs: 22.0, fats: 8.0, unit: 'plate', grams: 100, step: 0.5, diet: 'veg' },
  { pattern: /\bsandwich\b/i, kcal: 210, protein: 5.8, carbs: 30.0, fats: 7.2, unit: 'pc', grams: 120, step: 1, diet: 'veg' },
  { pattern: /\bmaggi\b|\bnoodles\b/i, kcal: 280, protein: 5.5, carbs: 40.0, fats: 11.0, unit: 'pack', grams: 75, step: 0.5, diet: 'veg' },
  { pattern: /\bcup\s*cake\b|\bpastry\b|\bcake\b/i, kcal: 155, protein: 2.5, carbs: 22.0, fats: 6.5, unit: 'pc', grams: 55, step: 1, diet: 'veg' },
  { pattern: /\bgulab\s*jamun\b|\brasgulla\b|\bjalebi\b|\bmilk\s*peda\b/i, kcal: 135, protein: 2.5, carbs: 22.0, fats: 4.5, unit: 'pc', grams: 45, step: 1, diet: 'veg' },
  { pattern: /\bhalwa\b|\bkheer\b|\bpayasam\b|\bcustard\b/i, kcal: 220, protein: 4.2, carbs: 34.0, fats: 7.5, unit: 'bowl', grams: 120, step: 0.5, diet: 'veg' },
  { pattern: /\bwhey\b/i, kcal: 120, protein: 24.0, carbs: 2.5, fats: 1.5, unit: 'scoop', grams: 30, step: 0.5, diet: 'veg' },
];

const RESOLUTION_CACHE = new Map<string, ResolvedFoodNutrition>();

/** Format unit cleanly with pluralization when needed (`0.5 scoop`, `1 scoop`, `2 scoops`). */
export function formatQuantityWithUnit(portion: number, unit: string = 'serving'): string {
  const cleanUnit = unit.trim() || 'serving';
  const rounded = Math.round(portion * 10) / 10;
  if (rounded === 1 || rounded < 1) return `${rounded} ${cleanUnit}`;
  if (cleanUnit === 'pc') return `${rounded} pcs`;
  if (cleanUnit === '100g' || cleanUnit.endsWith('s')) return `${rounded} ${cleanUnit}`;
  return `${rounded} ${cleanUnit}s`;
}

/** O(1) memoized nutritional & unit metadata lookup for any food item name. */
export function resolveFoodNutrition(
  name: string,
  fallbackCalories?: number,
  fallbackProtein?: number
): ResolvedFoodNutrition {
  const trimmed = name.trim();
  const cacheKey = `${trimmed.toLowerCase()}|${fallbackCalories ?? ''}|${fallbackProtein ?? ''}`;
  const cached = RESOLUTION_CACHE.get(cacheKey);
  if (cached) return cached;

  let matched: CatalogRule | null = null;
  for (const rule of CATALOG_RULES) {
    if (rule.pattern.test(trimmed)) {
      matched = rule;
      break;
    }
  }

  let resolved: ResolvedFoodNutrition;
  if (matched) {
    resolved = {
      canonicalName: matched.canonicalName || trimmed,
      estCalories: matched.kcal,
      estProtein: matched.protein,
      estCarbs: matched.carbs,
      estFats: matched.fats,
      servingUnit: matched.unit,
      servingWeightG: matched.grams,
      stepSize: matched.step,
      diet: matched.diet ?? null,
    };
  } else {
    const kcal = Math.max(10, Math.round(fallbackCalories || 140));
    const prot =
      fallbackProtein !== undefined
        ? Math.round(fallbackProtein * 10) / 10
        : Math.round(kcal * 0.045 * 10) / 10;
    const fats = Math.round(((kcal * 0.27) / 9) * 10) / 10;
    const carbs = Math.max(0, Math.round(((kcal - prot * 4 - fats * 9) / 4) * 10) / 10);
    resolved = {
      canonicalName: trimmed,
      estCalories: kcal,
      estProtein: prot,
      estCarbs: carbs,
      estFats: fats,
      servingUnit: /\b(?:rice|dal|curry|sabzi|masala|gravy|fry|kurma)\b/i.test(trimmed) ? 'bowl' : 'serving',
      servingWeightG: 140,
      stepSize: 0.5,
      diet: /\b(?:chicken|egg|fish|mutton|prawn)\b/i.test(trimmed) ? 'non-veg' : 'veg',
    };
  }

  if (RESOLUTION_CACHE.size > 600) {
    RESOLUTION_CACHE.clear();
  }
  RESOLUTION_CACHE.set(cacheKey, resolved);
  return resolved;
}

/**
 * Strips multi-piece suffix notes like `(2 Pcs Std Size)` or `- 3 Pcs Big` so per-1-unit pills stay clean.
 */
function stripPieceBundleNote(rawName: string): string {
  return rawName
    .replace(/\s*\([^)]*(?:pc|pcs|size|cup|glass)[^)]*\)/gi, '')
    .replace(/\s*-\s*\d+\s*pcs?(?:\s+\w+)*/gi, '')
    .replace(/\s+\d+\s*pcs?(?:\s+\w+)*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Decomposes compound mess items into individually selectable, unit-scaled chips:
 *  - "Brown Bread+Butter+Jam" -> [Brown Bread (slice), Butter (scoop), Fruit Jam (scoop)]
 *  - "Tea/Coffee/Milk" -> [Tea (cup), Coffee (cup), Milk (glass)]
 *  - "Ghee + Podi + Idly" -> [Idli (pc), Ghee (scoop), Idly Podi (scoop)]
 *  - "Chicken Dum Biryani/Paneer Dum Biryani" -> [Chicken Dum Biryani (non-veg), Paneer Dum Biryani (veg)]
 */
export function decomposeAndResolveMessItem(item: MenuItem): MenuItem[] {
  const raw = item.name.trim();
  const isSpecial = Boolean(item.isSpecial);

  // 1. Bread + Spread Combos (allow user to take just 1 scoop Butter, 2 slices Bread, etc.)
  if (/\bbread\b.*\+.*\b(?:butter|jam)\b/i.test(raw) || /\bwhite\s*bread\s*\/\s*butter\s*\/\s*jam\b/i.test(raw)) {
    const breadLabel = /brown/i.test(raw) ? 'Brown Bread' : 'White Bread';
    const spreadLabel = /peanut\s*butter/i.test(raw) ? 'Peanut Butter' : 'Butter';
    return [breadLabel, spreadLabel, 'Fruit Jam'].map((partName) => {
      const info = resolveFoodNutrition(partName);
      return {
        name: info.canonicalName,
        estCalories: info.estCalories,
        estProtein: info.estProtein,
        estCarbs: info.estCarbs,
        estFats: info.estFats,
        servingUnit: info.servingUnit,
        servingWeightG: info.servingWeightG,
        stepSize: info.stepSize,
        diet: info.diet,
        isSpecial,
        comboGroup: raw,
      };
    });
  }

  // 2. Beverage multi-choice pills ("Tea/Coffee/Milk", "Masala Tea/Coffee/Milk", "Ginger Tea/Coffee/Milk")
  if (/\btea\s*\/\s*coffee\s*\/\s*milk\b/i.test(raw)) {
    const teaPrefix = /ginger/i.test(raw) ? 'Ginger Tea' : /masala/i.test(raw) ? 'Masala Tea' : 'Tea';
    return [teaPrefix, 'Coffee', 'Milk'].map((bev) => {
      const info = resolveFoodNutrition(bev);
      return {
        name: bev,
        estCalories: info.estCalories,
        estProtein: info.estProtein,
        estCarbs: info.estCarbs,
        estFats: info.estFats,
        servingUnit: info.servingUnit,
        servingWeightG: info.servingWeightG,
        stepSize: info.stepSize,
        diet: 'veg',
        isSpecial,
        comboGroup: raw,
      };
    });
  }

  // 3. Explicit "+" Ghee combos ("Ghee + Podi + Idly", "Ghee + Veg Pongal", "Ghee + Podi")
  if (/^ghee\s*\+/i.test(raw)) {
    const parts = raw
      .split('+')
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.map((part) => {
      const cleaned = stripPieceBundleNote(part);
      const info = resolveFoodNutrition(cleaned, item.estCalories);
      return {
        name: /^ghee$/i.test(cleaned) ? 'Ghee' : /^podi$/i.test(cleaned) ? 'Idly Podi' : info.canonicalName,
        estCalories: info.estCalories,
        estProtein: info.estProtein,
        estCarbs: info.estCarbs,
        estFats: info.estFats,
        servingUnit: info.servingUnit,
        servingWeightG: info.servingWeightG,
        stepSize: info.stepSize,
        diet: info.diet,
        isSpecial,
        comboGroup: raw,
      };
    });
  }

  // 4. Veg vs Non-Veg slash choices ("Chicken X / Paneer Y")
  if (
    raw.includes('/') &&
    /\b(?:chicken|egg|fish|mutton)\b/i.test(raw) &&
    /\b(?:paneer|veg|baby\s*corn|mushroom|chana|aloo|dal)\b/i.test(raw)
  ) {
    return raw
      .split('/')
      .map((s) => stripPieceBundleNote(s))
      .filter(Boolean)
      .map((choice) => {
        const info = resolveFoodNutrition(choice, item.estCalories, item.estProtein);
        return {
          name: choice,
          estCalories: info.estCalories,
          estProtein: info.estProtein,
          estCarbs: info.estCarbs,
          estFats: info.estFats,
          servingUnit: info.servingUnit,
          servingWeightG: info.servingWeightG,
          stepSize: info.stepSize,
          diet: info.diet,
          isSpecial,
        };
      });
  }

  // 5. Standard single mess item (normalized to clean per-1-unit values)
  const cleanDisplay = stripPieceBundleNote(raw) || raw;
  const info = resolveFoodNutrition(raw, item.estCalories, item.estProtein);
  return [
    {
      name: cleanDisplay,
      estCalories: info.estCalories,
      estProtein: info.estProtein,
      estCarbs: info.estCarbs,
      estFats: info.estFats,
      servingUnit: info.servingUnit,
      servingWeightG: info.servingWeightG,
      stepSize: info.stepSize,
      diet: info.diet,
      isSpecial,
    },
  ];
}

/**
 * Expands & deduplicates a slot's menu list cleanly, prioritizing user's `messPreference`
 * (`veg` filters out non-veg options cleanly so users only see compatible options).
 */
export function prepareMessSlotItems(
  rawItems: MenuItem[],
  messPreference: MessType = 'nonveg'
): MenuItem[] {
  const seen = new Map<string, MenuItem>();
  for (const item of rawItems) {
    const expanded = decomposeAndResolveMessItem(item);
    for (const entry of expanded) {
      if (messPreference === 'veg' && entry.diet === 'non-veg') {
        continue;
      }
      const key = entry.name.toLowerCase().trim();
      const existing = seen.get(key);
      if (!existing) {
        seen.set(key, entry);
      } else if (!entry.isSpecial && existing.isSpecial) {
        // Prefer regular mess listing if duplicated in special
        seen.set(key, entry);
      }
    }
  }
  return Array.from(seen.values());
}

