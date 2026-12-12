import { Capacitor } from '@capacitor/core';
import type { Exercise } from '../types.ts';
import {
  GYM_EXERCISES_CATALOG,
  type GymActivityCategory,
  type GymExerciseCatalogItem,
  type GymExerciseProceedGuide,
} from '../data/gymExercisesCatalog.ts';
import {
  CDN_MP4_BASE,
  getBackendVideoSpec,
} from '../../shared/gym/gymVideoRegistry.ts';

const PRODUCTION_BACKEND_ORIGIN = 'https://lifeos-gujjeti-avineeshs-projects.vercel.app';

export interface ResolvedExerciseGuide {
  matched: boolean;
  hasVerifiedVideo: boolean;
  title: string;
  catalogItem: GymExerciseCatalogItem | null;
  categoryLabel: string;
  videoUrl: string | null;
  cdnFallbackUrl: string | null;
  howToDoIt: string[];
  howToProceed: GymExerciseProceedGuide;
}

function normalizeName(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getBackendGymVideoUrl(videoId: string): string {
  const path = `/api/gym-video?id=${encodeURIComponent(videoId)}`;
  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    return `${PRODUCTION_BACKEND_ORIGIN}${path}`;
  }
  return path;
}

export function getCdnFallbackVideoUrl(videoId: string): string | null {
  const spec = getBackendVideoSpec(videoId);
  if (!spec || spec.source !== 'cdn') return null;
  return `${CDN_MP4_BASE}/${encodeURIComponent(spec.fileName)}`;
}

// Strict index built once over canonical ids, names, and verified 1-to-1 aliases ONLY.
// Zero loose single-word guessing so an unrelated clip is NEVER attached to the wrong activity.
const STRICT_LOOKUP_MAP = new Map<string, GymExerciseCatalogItem>();
for (const item of GYM_EXERCISES_CATALOG) {
  STRICT_LOOKUP_MAP.set(normalizeName(item.id), item);
  STRICT_LOOKUP_MAP.set(normalizeName(item.name), item);
  for (const alias of item.aliases) {
    STRICT_LOOKUP_MAP.set(normalizeName(alias), item);
  }
}

// Common training intensity / warmup / tempo adjectives that never change the actual exercise
const HARMLESS_MODIFIER_WORDS = new Set([
  'dynamic',
  'explosive',
  'warmup',
  'warm',
  'up',
  'cooldown',
  'cool',
  'down',
  'light',
  'heavy',
  'moderate',
  'strict',
  'slow',
  'fast',
  'quick',
  'steady',
  'controlled',
  'paused',
  'tempo',
  'basic',
  'standard',
  'classic',
  'regular',
  'active',
  'cardio',
  'hiit',
  'speed',
  'bodyweight',
  'bw',
  'alternating',
  'alt',
  'weighted',
  'unilateral',
  'bilateral',
  'flat',
  'high',
  'low',
  'intensity',
]);

// Verified 1-to-1 synonymous phrases ordered longest-first for deterministic matching
const SAFE_PHRASE_ENTRIES: Array<{ phrase: string; item: GymExerciseCatalogItem }> = (() => {
  const extraSynonyms: Record<string, string[]> = {
    'barbell-bench-press': ['barbell bench press', 'flat barbell bench press', 'bench press'],
    'dumbbell-bench-press': ['dumbbell bench press', 'dumbbell chest press', 'db bench press', 'db chest press'],
    'incline-bench-press': ['incline dumbbell bench press', 'incline dumbbell press', 'incline barbell press', 'incline bench press', 'incline press'],
    'close-grip-bench-press': ['close grip bench press', 'close grip bench'],
    'military-press': ['overhead dumbbell shoulder press', 'overhead shoulder press', 'overhead press', 'military press', 'shoulder press'],
    'dumbbell-lateral-raise': ['dumbbell lateral raise', 'side lateral raise', 'lateral raise', 'lateral raises', 'side raises'],
    'bent-over-low-pulley-rear-delt-fly': ['rear delt cable fly', 'cable rear delt fly', 'rear delt fly', 'rear delt raises'],
    'standing-barbell-curl': ['standing barbell curl', 'barbell bicep curl', 'barbell bicep curls', 'barbell curl', 'bicep curls', 'bicep curl'],
    'incline-dumbbell-curl': ['incline dumbbell curl', 'incline db curl', 'incline bicep curl'],
    'dumbbell-hammer-preacher-curl': ['hammer preacher curl', 'dumbbell hammer curl', 'hammer curls', 'hammer curl'],
    'ez-bar-skullcrusher': ['ez bar skullcrusher', 'ez bar tricep extension', 'skullcrushers', 'skullcrusher'],
    'weighted-tricep-dips': ['weighted tricep dip', 'weighted tricep dips', 'tricep dips', 'tricep dip'],
    'chest-dip': ['chest dips', 'chest dip', 'parallel bar dips', 'bar dips'],
    'lat-pull-down': ['wide grip lat pulldown', 'cable lat pulldown', 'lat pulldown', 'lat pulldowns', 'lat pull down'],
    'wide-grip-pull-up': ['wide grip pull up', 'wide grip pull ups', 'pull ups', 'pull up', 'pullups', 'pullup'],
    'seated-cable-row': ['seated cable row', 'seated row', 'cable row'],
    'bent-over-row': ['barbell bent over row', 'bent over barbell row', 'bent over row', 'barbell row', 'barbell rows'],
    'machine-t-bar-row': ['chest supported t bar row', 't bar row', 't bar rows'],
    'straight-arm-lat-pull-down': ['straight arm lat pulldown', 'straight arm pulldown'],
    'deadlift': ['conventional barbell deadlift', 'conventional deadlift', 'barbell deadlift', 'deadlifts', 'deadlift'],
    'stiff-leg-deadlift': ['stiff leg deadlift', 'romanian deadlift', 'rdl'],
    'barbell-back-squat': ['barbell back goblet squat', 'barbell back squat', 'barbell squat', 'back squat', 'back squats', 'barbell squats'],
    'bodyweight-squat': ['bodyweight squats hip openers', 'bodyweight squats', 'bodyweight squat', 'goblet squat', 'sumo squat', 'air squat', 'squats'],
    'split-squat': ['bulgarian split squats', 'bulgarian split squat', 'split squats', 'split squat', 'reverse lunges', 'reverse lunge', 'static lunge', 'split squat drops'],
    'glute-bridge': ['bodyweight glute bridge', 'glute bridges', 'glute bridge', 'hip bridge'],
    'kneeling-posterior-hip-capsule-mobilization': ['seated hamstring quad stretch', 'hamstring stretch', 'lower body stretch', 'posterior hip stretch'],
    'leg-press': ['45 degree leg press', 'leg press'],
    'machine-hack-squat': ['hack squat', 'hack squats'],
    'leg-extension': ['seated leg extension', 'leg extensions', 'leg extension', 'quad extension'],
    'seated-leg-curl': ['seated leg curl', 'hamstring curl', 'leg curls', 'leg curl'],
    'barbell-hip-thrust': ['barbell hip thrust', 'hip thrusts', 'hip thrust'],
    'standing-machine-calf-raise': ['standing calf raises', 'standing calf raise', 'calf raises', 'calf raise'],
    'seated-calf-raise': ['seated calf raises', 'seated calf raise'],
    'forward-lunge': ['kettlebell forward lunge', 'walking lunges', 'forward lunges', 'forward lunge', 'lunges', 'lunge'],
    'hanging-crunches': ['hanging knee raises', 'hanging knee raise', 'hanging leg raises', 'hanging leg raise', 'hanging crunches', 'hanging crunch'],
    'lying-floor-leg-raise': ['lying floor leg raise', 'lying leg raises', 'lying leg raise', 'leg raises', 'leg raise'],
    'weighted-crunch': ['weighted plate crunch', 'weighted crunch', 'plate crunch', 'ab crunches', 'crunches', 'crunch'],
    'sit-up': ['sit ups', 'sit up', 'situps', 'situp'],
    'superman': ['superman hold', 'back superman', 'superman'],
    'jumping-jacks': ['jumping jacks', 'jumping jack', 'star jumps', 'star jump', 'side straddle hop'],
    'mountain-climbers': ['mountain climbers', 'mountain climber', 'running plank'],
    'high-knees': ['high knees', 'high knee', 'high knee run', 'high knee sprints'],
    'box-jump': ['box jumps', 'box jump', 'plyo box jump'],
    'speed-skaters': ['speed skaters', 'speed skater', 'skater jumps', 'skater hops', 'lateral skaters'],
    'frog-thrust': ['frog thrust', 'frog thrusts', 'half burpee', 'half burpees', 'squat thrust', 'squat thrusts'],
    'plank': ['forearm plank', 'elbow plank', 'low plank', 'high plank', 'front plank', 'plank hold', 'plank'],
    'side-plank': ['side plank', 'side plank hold', 'oblique plank'],
    'groiners': ['groiners', 'groiner', 'spiderman plank stretch'],
    'burpee-push-up': ['eight count t push up', 'eight count push up', 'burpee push up', 'burpees', 'burpee'],
    'power-jump': ['power squat jump', 'power jump', 'squat jumps', 'squat jump', 'jump squats', 'jump squat'],
    'staggered-squat-jump': ['staggered squat jump', 'split squat jumps', 'split squat jump', 'jumping lunges', 'jumping lunge'],
    'tuck-jump': ['knee tuck jumps', 'tuck jumps', 'tuck jump'],
    'jump-rope': ['jump rope', 'skipping rope', 'skipping'],
    'track-run': ['sprint intervals', 'track run', 'outdoor run', 'treadmill sprint', 'running', 'jogging'],
    'push-up': ['hand release push up', 'hand release push ups', 'push ups', 'push up', 'pushups', 'pushup'],
    'deep-squat-prying': ['deep squat pry', 'mobility squat pry', 'squat pry'],
    'it-band-foam-rolling': ['it band foam rolling', 'foam rolling'],
  };

  const entries: Array<{ phrase: string; item: GymExerciseCatalogItem }> = [];
  const seen = new Set<string>();

  for (const item of GYM_EXERCISES_CATALOG) {
    const candidates = new Set<string>([
      normalizeName(item.name),
      ...item.aliases.map(normalizeName),
      ...(extraSynonyms[item.id] || []),
    ]);
    for (const phrase of candidates) {
      if (!phrase) continue;
      const dedupKey = `${phrase}::${item.id}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      entries.push({ phrase, item });
    }
  }

  // Match longer multi-word exercise phrases first (e.g. "incline bench press" before "bench press")
  return entries.sort((a, b) => b.phrase.length - a.phrase.length);
})();

function lookupWithPlural(key: string): GymExerciseCatalogItem | null {
  if (!key) return null;
  const direct = STRICT_LOOKUP_MAP.get(key);
  if (direct) return direct;
  if (key.endsWith('s')) {
    const singular = STRICT_LOOKUP_MAP.get(key.slice(0, -1));
    if (singular) return singular;
  } else {
    const plural = STRICT_LOOKUP_MAP.get(`${key}s`);
    if (plural) return plural;
  }
  return null;
}

export function findExactCatalogExercise(
  nameOrId: string,
  catalogIdHint?: string
): GymExerciseCatalogItem | null {
  if (catalogIdHint) {
    const byHint = STRICT_LOOKUP_MAP.get(normalizeName(catalogIdHint));
    if (byHint) return byHint;
  }
  const key = normalizeName(nameOrId);
  if (!key) return null;

  // 1. Direct normalized match (+ singular/plural)
  const direct = lookupWithPlural(key);
  if (direct) return direct;

  // 2. Modifier-stripped match ("Dynamic Jumping Jacks" -> "jumping jacks")
  const strippedTokens = key
    .split(/\s+/)
    .filter((tok) => tok && !HARMLESS_MODIFIER_WORDS.has(tok));
  const strippedKey = strippedTokens.join(' ');
  const strippedMatch = lookupWithPlural(strippedKey);
  if (strippedMatch) return strippedMatch;

  // 3. Whole-word boundary contiguous phrase match ("Morning Dynamic Jumping Jacks Routine" -> "jumping jacks")
  const padded = ` ${key} `;
  const strippedPadded = strippedKey ? ` ${strippedKey} ` : padded;
  for (const entry of SAFE_PHRASE_ENTRIES) {
    const tokenPhrase = ` ${entry.phrase} `;
    if (padded.includes(tokenPhrase) || strippedPadded.includes(tokenPhrase)) {
      return entry.item;
    }
  }

  return null;
}

const CATEGORY_TITLES: Record<GymActivityCategory, string> = {
  cardio: 'Cardio & HIIT',
  push: 'Push · Chest',
  pull: 'Pull · Back',
  legs: 'Legs & Glutes',
  shoulders: 'Shoulders & Traps',
  arms: 'Arms & Forearms',
  core: 'Core & Abs',
  mobility: 'Mobility & Recovery',
};

export function resolveGymExerciseGuide(
  exerciseOrName:
    | string
    | {
        name: string;
        catalogId?: string;
        howTo?: string;
        category?: string;
      }
): ResolvedExerciseGuide {
  const name = typeof exerciseOrName === 'string' ? exerciseOrName : exerciseOrName.name;
  const catalogIdHint =
    typeof exerciseOrName === 'string' ? undefined : exerciseOrName.catalogId;
  const customHowTo = typeof exerciseOrName === 'string' ? undefined : exerciseOrName.howTo;

  const catalogItem = findExactCatalogExercise(name, catalogIdHint);

  if (catalogItem) {
    const spec = getBackendVideoSpec(catalogItem.id);
    const hasVerifiedVideo = Boolean(spec);
    return {
      matched: true,
      hasVerifiedVideo,
      title: name || catalogItem.name,
      catalogItem,
      categoryLabel: CATEGORY_TITLES[catalogItem.category] || 'Training',
      videoUrl: hasVerifiedVideo ? getBackendGymVideoUrl(catalogItem.id) : null,
      cdnFallbackUrl: hasVerifiedVideo ? getCdnFallbackVideoUrl(catalogItem.id) : null,
      howToDoIt: catalogItem.howToDoIt,
      howToProceed: catalogItem.howToProceed,
    };
  }

  return {
    matched: false,
    hasVerifiedVideo: false,
    title: name || 'Custom Activity',
    catalogItem: null,
    categoryLabel: 'Custom Activity',
    videoUrl: null,
    cdnFallbackUrl: null,
    howToDoIt: customHowTo
      ? [customHowTo]
      : [
          `Set up safely for ${name || 'this movement'} with neutral spine and braced core.`,
          'Perform every repetition through a full controlled range of motion.',
          'Return under control to starting posture before beginning the next rep.',
        ],
    howToProceed: {
      setup: 'Start with a light warm-up round to dial in joint alignment.',
      tempoOrPace: '2 sec controlled lower · slight pause · smooth drive',
      breathing: 'Inhale to brace before exertion; exhale steadily through effort.',
      progression: 'Log each clean set and progress load or reps gradually week over week.',
      avoidMistakes: [
        'Using body momentum to force incomplete reps',
        'Rushing rest intervals when posture breaks down',
      ],
    },
  };
}

export function catalogItemToExercise(
  item: GymExerciseCatalogItem,
  overrides?: Partial<Exercise>
): Exercise {
  return {
    id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: item.name,
    catalogId: item.id,
    category: item.category,
    trackingMode: item.trackingMode,
    durationSec: item.defaults.durationSec,
    sets: item.defaults.sets,
    reps: item.defaults.reps,
    weight: item.defaults.weight,
    rest: `${item.defaults.restSec}s`,
    howTo: item.howToDoIt[0],
    ...overrides,
  };
}

const SPLIT_TEMPLATE_IDS: Record<string, string[]> = {
  CARDIO: [
    'jumping-jacks',
    'high-knees',
    'mountain-climbers',
    'speed-skaters',
    'jump-rope',
    'track-run',
  ],
  HIIT: [
    'mountain-climbers',
    'burpee-push-up',
    'frog-thrust',
    'box-jump',
    'high-knees',
    'speed-skaters',
  ],
  PUSH: [
    'barbell-bench-press',
    'incline-bench-press',
    'dumbbell-bench-press',
    'military-press',
    'chest-dip',
    'ez-bar-skullcrusher',
  ],
  CHEST: [
    'barbell-bench-press',
    'incline-bench-press',
    'dumbbell-bench-press',
    'exercise-ball-dumbbell-bench-press',
    'chest-dip',
    'push-up',
  ],
  PULL: [
    'deadlift',
    'lat-pull-down',
    'seated-cable-row',
    'bent-over-row',
    'bent-over-low-pulley-rear-delt-fly',
    'standing-barbell-curl',
  ],
  BACK: [
    'deadlift',
    'lat-pull-down',
    'seated-cable-row',
    'bent-over-row',
    'machine-t-bar-row',
    'wide-grip-pull-up',
  ],
  LEGS: [
    'barbell-back-squat',
    'stiff-leg-deadlift',
    'leg-press',
    'leg-extension',
    'seated-leg-curl',
    'standing-machine-calf-raise',
  ],
  UPPER: [
    'barbell-bench-press',
    'lat-pull-down',
    'military-press',
    'seated-cable-row',
    'standing-barbell-curl',
    'close-grip-bench-press',
  ],
  LOWER: [
    'barbell-back-squat',
    'stiff-leg-deadlift',
    'split-squat',
    'leg-extension',
    'seated-leg-curl',
    'glute-bridge',
  ],
  SHOULDERS: [
    'military-press',
    'dumbbell-lateral-raise',
    'bent-over-low-pulley-rear-delt-fly',
    'barbell-upright-row',
    'barbell-shrug',
    'dumbbell-shrug',
  ],
  ARMS: [
    'standing-barbell-curl',
    'ez-bar-skullcrusher',
    'incline-dumbbell-curl',
    'close-grip-bench-press',
    'dumbbell-hammer-preacher-curl',
    'seated-barbell-wrist-curl',
  ],
  CORE: [
    'plank',
    'side-plank',
    'hanging-crunches',
    'weighted-crunch',
    'lying-floor-leg-raise',
    'tall-kneeling-cable-chop',
  ],
  'FULL BODY': [
    'barbell-back-squat',
    'barbell-bench-press',
    'deadlift',
    'lat-pull-down',
    'military-press',
    'plank',
  ],
  MOBILITY: [
    'groiners',
    'deep-squat-prying',
    'cradle-walk',
    'alternating-lateral-lunge-with-overhead-reach',
    'fire-hydrant-circles',
    'it-band-foam-rolling',
  ],
};

const SPLIT_ALLOWED_ID_EXTRAS: Record<string, string[]> = {
  PUSH: ['military-press', 'close-grip-bench-press', 'ez-bar-skullcrusher', 'weighted-tricep-dips'],
  CHEST: ['close-grip-bench-press'],
  PULL: [
    'bent-over-low-pulley-rear-delt-fly',
    'standing-barbell-curl',
    'incline-dumbbell-curl',
    'dumbbell-hammer-preacher-curl',
    'reverse-grip-barbell-curl',
    'barbell-shrug',
    'dumbbell-shrug',
  ],
  BACK: ['bent-over-low-pulley-rear-delt-fly', 'barbell-shrug', 'dumbbell-shrug'],
  HIIT: ['push-up', 'forward-lunge', 'plank'],
  LEGS: ['box-jump'],
};

function resolveCanonicalSplitKey(splitType: string): string {
  const upper = String(splitType || '').trim().toUpperCase();
  if (upper === 'REST' || !upper) return 'REST';
  if (SPLIT_TEMPLATE_IDS[upper]) return upper;
  if (upper.includes('CARDIO')) return 'CARDIO';
  if (upper.includes('HIIT')) return 'HIIT';
  if (upper.includes('CHEST')) return 'CHEST';
  if (upper.includes('PUSH')) return 'PUSH';
  if (upper.includes('BACK')) return 'BACK';
  if (upper.includes('PULL')) return 'PULL';
  if (upper.includes('LEG')) return 'LEGS';
  if (upper.includes('CORE') || upper.includes('ABS')) return 'CORE';
  if (upper.includes('SHOULDER') || upper.includes('DELT')) return 'SHOULDERS';
  if (upper.includes('ARM') || upper.includes('BICEP') || upper.includes('TRICEP')) return 'ARMS';
  if (upper.includes('UPPER')) return 'UPPER';
  if (upper.includes('LOWER')) return 'LOWER';
  if (upper.includes('MOBIL') || upper.includes('STRETCH') || upper.includes('RECOVERY')) return 'MOBILITY';
  return 'FULL BODY';
}

function isInjurySafeId(id: string, injury?: string): boolean {
  const inj = String(injury || 'none').toLowerCase();
  if (inj === 'knee' && (id === 'tuck-jump' || id === 'power-jump' || id === 'staggered-squat-jump' || id === 'box-jump')) {
    return false;
  }
  if (inj === 'back' && (id === 'stiff-leg-deadlift' || id === 'good-mornings' || id === 'bent-over-row')) {
    return false;
  }
  if (inj === 'shoulders' && (id === 'chest-dip' || id === 'barbell-upright-row')) {
    return false;
  }
  return true;
}

export function getAllowedCatalogItemsForSplit(
  splitType: string,
  injury?: string
): GymExerciseCatalogItem[] {
  const key = resolveCanonicalSplitKey(splitType);
  if (key === 'REST') return [];

  const categoryMap: Record<string, GymActivityCategory[]> = {
    PUSH: ['push'],
    CHEST: ['push'],
    PULL: ['pull'],
    BACK: ['pull'],
    LEGS: ['legs'],
    SHOULDERS: ['shoulders'],
    ARMS: ['arms'],
    CORE: ['core'],
    CARDIO: ['cardio'],
    HIIT: ['cardio'],
    UPPER: ['push', 'pull', 'shoulders', 'arms'],
    LOWER: ['legs', 'core'],
    'FULL BODY': ['push', 'pull', 'legs', 'shoulders', 'core'],
    MOBILITY: ['mobility'],
  };

  const allowedCats = new Set<GymActivityCategory>(categoryMap[key] || ['push', 'pull', 'legs', 'core']);
  const extras = new Set<string>(SPLIT_ALLOWED_ID_EXTRAS[key] || []);

  return GYM_EXERCISES_CATALOG.filter(
    (item) => (allowedCats.has(item.category) || extras.has(item.id)) && isInjurySafeId(item.id, injury)
  );
}

export function buildDefaultRoutineForSplit(
  splitType: string,
  options?: {
    bodyWeightKg?: number;
    equipment?: string;
    injury?: string;
    pace?: string;
  }
): Exercise[] {
  const upper = resolveCanonicalSplitKey(splitType);
  if (upper === 'REST' || !upper) return [];

  let ids = SPLIT_TEMPLATE_IDS[upper] || SPLIT_TEMPLATE_IDS['FULL BODY'];

  // Respect equipment & injury safety filters during onboarding seeding
  if (options?.equipment === 'bodyweight') {
    const bwIds = [
      'jumping-jacks',
      'push-up',
      'burpee-push-up',
      'forward-lunge',
      'sit-up',
      'lying-floor-leg-raise',
    ];
    if (upper === 'CORE') {
      ids = ['plank', 'side-plank', 'sit-up', 'lying-floor-leg-raise'];
    } else if (upper === 'CARDIO' || upper === 'HIIT') {
      ids = SPLIT_TEMPLATE_IDS.CARDIO;
    } else if (upper === 'LEGS' || upper === 'LOWER') {
      ids = ['bodyweight-squat', 'split-squat', 'forward-lunge', 'glute-bridge', 'exercise-ball-leg-curl', 'nordic-hamstring-curl'];
    } else if (upper === 'PUSH' || upper === 'CHEST') {
      ids = ['push-up', 'chest-dip'];
    } else {
      ids = bwIds;
    }
  }

  const bodyKg = Math.max(45, Number(options?.bodyWeightKg || 70));

  const filteredIds = ids.filter((id) => isInjurySafeId(id, options?.injury));

  const targetIds = filteredIds.length > 0 ? filteredIds : ['jumping-jacks', 'push-up', 'sit-up'];
  const intensityScale = options?.pace === 'intense' ? 1.1 : options?.pace === 'steady' ? 0.85 : 1.0;

  return targetIds
    .map((id, idx) => {
      const cat = findExactCatalogExercise(id, id);
      if (!cat) return null;
      const baseWeight = cat.defaults.weight;
      const scaledWeight =
        baseWeight > 0
          ? Math.max(2.5, Math.round((baseWeight * (bodyKg / 72) * intensityScale) / 2.5) * 2.5)
          : 0;
      return catalogItemToExercise(cat, {
        id: `ex_seed_${Date.now()}_${idx}_${cat.id}`,
        weight: scaledWeight,
      });
    })
    .filter((ex): ex is Exercise => Boolean(ex));
}
