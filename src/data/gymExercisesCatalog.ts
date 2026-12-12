export type GymActivityCategory =
  | 'cardio'
  | 'push'
  | 'pull'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'mobility';

export type ExerciseTrackingMode = 'time' | 'bodyweight_reps' | 'weighted';

export interface GymExerciseProceedGuide {
  setup: string;
  tempoOrPace: string;
  breathing: string;
  progression: string;
  avoidMistakes: string[];
}

export interface GymExerciseCatalogItem {
  id: string;
  name: string;
  aliases: string[];
  category: GymActivityCategory;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  trackingMode: ExerciseTrackingMode;
  defaults: {
    sets: number;
    reps: number;
    durationSec?: number;
    weight: number;
    restSec: number;
  };
  howToDoIt: string[];
  howToProceed: GymExerciseProceedGuide;
}

export const GYM_CATEGORY_TABS: Array<{ id: 'all' | GymActivityCategory; label: string }> = [
  { id: 'cardio', label: 'Cardio & HIIT' },
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'legs', label: 'Legs' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'core', label: 'Core' },
  { id: 'mobility', label: 'Mobility' },
  { id: 'all', label: 'All' },
];

type RawTuple = [
  id: string,
  name: string,
  category: GymActivityCategory,
  primaryMuscle: string,
  secondaryMuscles: string[],
  equipment: string[],
  difficulty: 'beginner' | 'intermediate' | 'advanced',
  trackingMode: ExerciseTrackingMode,
  defaults: { sets: number; reps: number; durationSec?: number; weight: number; restSec: number },
  howToDoIt: string[],
  aliases?: string[],
  customProceed?: Partial<GymExerciseProceedGuide>,
];

const CARDIO_PROCEED = (pace: string, mistake: string): GymExerciseProceedGuide => ({
  setup: 'Clear a flat space around your mat and start with a tall, braced posture.',
  tempoOrPace: pace,
  breathing: 'Breathe rhythmically through nose and mouth—avoid holding your breath.',
  progression: 'Complete all rounds cleanly before adding +10s per set or tightening rest.',
  avoidMistakes: [mistake, 'Rushing form as fatigue builds toward the end of the interval'],
});

const LIFT_PROCEED = (
  muscles: string,
  mistake: string,
  compound = true
): GymExerciseProceedGuide => ({
  setup: `Perform 1 light warm-up set at 50% working weight before loading ${muscles}.`,
  tempoOrPace: compound
    ? '2 sec controlled lower · slight pause · 1 sec crisp drive'
    : '2 sec controlled eccentric · 1 sec peak squeeze · smooth return',
  breathing: 'Inhale deeply to brace before lowering; exhale steadily as you drive through the rep.',
  progression: compound
    ? 'When you hit the top rep cleanly on all sets, add +2.5 kg next session.'
    : 'Hold strict isolation without momentum; add +1-2 reps before raising weight.',
  avoidMistakes: [mistake, 'Using body momentum or shortening range of motion'],
});

const CORE_PROCEED = (mistake: string): GymExerciseProceedGuide => ({
  setup: 'Brace your ribcage toward your pelvis before starting the first repetition.',
  tempoOrPace: '2 sec lift · 1 sec peak contraction · 2 sec slow lower',
  breathing: 'Exhale forcefully at the peak of contraction; inhale while returning under control.',
  progression: 'Slow the lowering phase or add +2-3 reps per set before adding resistance.',
  avoidMistakes: [mistake, 'Pulling on your neck or arching your lower back off the mat'],
});

const MOBILITY_PROCEED = (mistake: string): GymExerciseProceedGuide => ({
  setup: 'Move smoothly within a pain-free range—never force cold joints into end ranges.',
  tempoOrPace: 'Slow, deliberate controlled flow · pause 2–3 seconds at end range',
  breathing: 'Long 4-second nasal inhale followed by a slow exhale to relax tight tissue.',
  progression: 'Pair before heavy lifts as a primer or hold tight zones slightly longer post-workout.',
  avoidMistakes: [mistake, 'Bouncing aggressively through tight muscles'],
});

const RAW_EXERCISES: RawTuple[] = [
  // ── 9 Backend-Hosted Cardio & Bodyweight HD MP4s ────────────────────────────
  [
    'jumping-jacks',
    'Jumping Jacks',
    'cardio',
    'Full Body Cardio',
    ['Shoulders', 'Calves', 'Core'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 3, reps: 40, durationSec: 45, weight: 0, restSec: 20 },
    [
      'Stand upright with your feet together, core lightly braced, and arms relaxed at your sides.',
      'Push softly through the balls of your feet to jump wide while sweeping both arms overhead in a full arc.',
      'Land with knees soft and spring smoothly back to center as your arms return to your sides.',
    ],
    ['Jumping Jack', 'Star Jumps', 'Side Straddle Hop', 'Jumping Jacks Warmup'],
    CARDIO_PROCEED('Steady athletic rhythm · 45s work / 20s rest', 'Landing stiff-legged on flat heels instead of soft toes'),
  ],
  [
    'power-jump',
    'Power Squat Jump',
    'cardio',
    'Quads & Power',
    ['Glutes', 'Calves', 'Cardio'],
    ['Bodyweight'],
    'intermediate',
    'time',
    { sets: 3, reps: 15, durationSec: 30, weight: 0, restSec: 30 },
    [
      'Set feet shoulder-width apart and hinge into an athletic quarter-to-half squat with hands reaching down.',
      'Explode vertically through triple extension, driving both arms straight overhead.',
      'Absorb each landing through soft knees directly into the next controlled squat.',
    ],
    ['Power Jump', 'Squat Jumps', 'Jump Squats'],
    CARDIO_PROCEED('Explosive upward drive · 30s work / 30s rest', 'Allowing knees to cave inward during takeoff or landing'),
  ],
  [
    'staggered-squat-jump',
    'Staggered Squat Jump',
    'cardio',
    'Legs & Conditioning',
    ['Glutes', 'Quads', 'Calves'],
    ['Bodyweight'],
    'intermediate',
    'time',
    { sets: 3, reps: 16, durationSec: 35, weight: 0, restSec: 30 },
    [
      'Drop into a staggered athletic stance with one foot slightly forward and touch the floor lightly with balance.',
      'Spring upward cleanly, switching front and back feet mid-air.',
      'Land softly with torso tall and immediately lower into the alternate stance.',
    ],
    ['Alternate Staggered Squat Jump', 'Split Squat Jumps', 'Jumping Lunges'],
    CARDIO_PROCEED('Crisp alternating foot switches · 35s work / 30s rest', 'Rounding the upper spine to reach the floor instead of bending the hips'),
  ],
  [
    'tuck-jump',
    'Tuck Jump',
    'cardio',
    'HIIT Plyometrics',
    ['Quads', 'Core', 'Hip Flexors'],
    ['Bodyweight'],
    'advanced',
    'time',
    { sets: 3, reps: 12, durationSec: 30, weight: 0, restSec: 35 },
    [
      'Start in an athletic stance with knees bent and arms ready to swing up.',
      'Jump upward powerfully and drive both knees high toward your chest at the apex.',
      'Extend legs smoothly before ground contact and absorb softly into the ankles and knees.',
    ],
    ['Tuck Jumps', 'Knee Tuck Jumps'],
    CARDIO_PROCEED('Max height per jump · 30s work / 35s rest', 'Pulling shoulders down to meet knees instead of lifting knees up'),
  ],
  [
    'burpee-push-up',
    'Burpee Push-Up',
    'cardio',
    'Full Body HIIT',
    ['Chest', 'Core', 'Quads'],
    ['Bodyweight'],
    'intermediate',
    'bodyweight_reps',
    { sets: 3, reps: 12, weight: 0, restSec: 45 },
    [
      'Squat down cleanly and plant both hands flat inside shoulder width.',
      'Kick feet back to a solid high plank, perform a crisp push-up, and snap feet outside your hands.',
      'Stand tall and finish with a vertical hop overhead before repeating smoothly.',
    ],
    ['Burpees', 'Burpee', 'Eight Count T Push-Up', 'Eight-Count Push-Up'],
    CARDIO_PROCEED('Consistent rep cadence without sagging hips · 45s rest', 'Letting lower back sag when jumping back into plank'),
  ],
  [
    'jump-rope',
    'Jump Rope (Skipping)',
    'cardio',
    'Cardio Endurance',
    ['Calves', 'Shoulders', 'Core'],
    ['Jump Rope'],
    'beginner',
    'time',
    { sets: 4, reps: 100, durationSec: 60, weight: 0, restSec: 25 },
    [
      'Hold handles lightly at hip height with elbows tucked close to your ribs.',
      'Turn the rope using small wrist circles—not wide shoulder swings.',
      'Bounce 2–3 cm off the balls of your feet in a light rhythm with minimal knee bend.',
    ],
    ['Skipping', 'Jump Rope', 'Skipping Rope'],
    CARDIO_PROCEED('Light ankle bounce · 60s work / 25s rest', 'Jumping too high or swinging entire arms wide'),
  ],
  [
    'track-run',
    'Running / Cardio Sprint',
    'cardio',
    'Aerobic Stamina',
    ['Quads', 'Hamstrings', 'Calves'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 4, reps: 1, durationSec: 90, weight: 0, restSec: 45 },
    [
      'Maintain a tall forward lean from the ankles with relaxed shoulders and bent 90-degree arms.',
      'Drive elbows straight back without crossing hands past chest midline.',
      'Strike smoothly beneath your center of mass with quick, light turnover.',
    ],
    ['Running', 'Sprint Intervals', 'Track Run', 'Outdoor Run', 'Jogging'],
    CARDIO_PROCEED('Controlled aerobic pace or fast 90s intervals · 45s walk recovery', 'Overstriding heavy onto locked heels ahead of your hips'),
  ],
  [
    'push-up',
    'Hand-Release Push-Up',
    'push',
    'Chest',
    ['Triceps', 'Shoulders', 'Core'],
    ['Bodyweight'],
    'beginner',
    'bodyweight_reps',
    { sets: 3, reps: 15, weight: 0, restSec: 60 },
    [
      'Set hands just outside shoulder width in a straight head-to-heel plank.',
      'Lower your entire torso smoothly as one rigid unit until chest meets the mat.',
      'Briefly lift palms clear of the floor, replant firmly, and press back to full lockout.',
    ],
    ['Push-Ups', 'Push Ups', 'Pushup', 'Push-Up'],
    LIFT_PROCEED('chest and triceps', 'Flaring elbows to 90 degrees or letting hips droop first', true),
  ],
  [
    'forward-lunge',
    'Forward Lunge',
    'legs',
    'Quads & Glutes',
    ['Hamstrings', 'Calves', 'Core'],
    ['Bodyweight', 'Kettlebell'],
    'beginner',
    'weighted',
    { sets: 3, reps: 12, weight: 12, restSec: 60 },
    [
      'Stand tall holding weights at your sides or hands on hips with chest lifted.',
      'Step forward comfortably and bend both knees toward 90 degrees until the back knee hovers above the floor.',
      'Push powerfully through your front heel to return upright and alternate legs.',
    ],
    ['Walking Lunges', 'Forward Lunges', 'Lunges', 'Kettlebell Forward Lunge'],
    LIFT_PROCEED('quads and glutes', 'Stepping too narrow like a tightrope, causing balance wobble', true),
  ],
  [
    'barbell-bench-press',
    'Barbell Bench Press',
    'push',
    'Chest',
    ['Triceps', 'Shoulders'],
    ['Barbell', 'Bench'],
    'intermediate',
    'weighted',
    { sets: 4, reps: 8, weight: 50, restSec: 120 },
    [
      'Plant feet flat, pinch shoulder blades firmly into the bench, and grip bar slightly wider than shoulder width.',
      'Unrack over shoulders, then lower barbell slowly to mid-chest with elbows tucked at ~45 degrees.',
      'Drive upward cleanly through the chest to full arm extension without lifting your hips off the bench.',
    ],
    ['Bench Press', 'Flat Bench Press', 'Flat Barbell Bench Press'],
    LIFT_PROCEED('chest and triceps', 'Bouncing barbell off sternum or flaring elbows outward at 90 degrees', true),
  ],
  [
    'deadlift',
    'Barbell Deadlift',
    'pull',
    'Posterior Chain',
    ['Glutes', 'Hamstrings', 'Upper Back', 'Core'],
    ['Barbell'],
    'intermediate',
    'weighted',
    { sets: 4, reps: 6, weight: 70, restSec: 120 },
    [
      'Stand with midfoot beneath the barbell, hinge hips back, and grip just outside your knees.',
      'Flatten your back, lift chest slightly, and take slack out of the bar before breaking the floor.',
      'Push the floor away with legs and drive hips cleanly forward into tall standing lockout, then hinge bar down along thighs.',
    ],
    ['Conventional Deadlift', 'Deadlifts', 'Barbell Deadlift'],
    LIFT_PROCEED('back, glutes, and hamstrings', 'Rounding lumbar spine off the floor or yanking bar before bracing lats', true),
  ],
  [
    'hanging-crunches',
    'Hanging Knee Raises',
    'core',
    'Lower Abs',
    ['Abs', 'Hip Flexors', 'Grip'],
    ['Pull-Up Bar'],
    'intermediate',
    'bodyweight_reps',
    { sets: 3, reps: 12, weight: 0, restSec: 60 },
    [
      'Hang smoothly from an overhead pull-up bar with shoulders gently engaged (not slumped toward ears).',
      'Curl knees up smoothly past hip height while rolling the pelvis upward toward your ribs.',
      'Lower legs back under control without swinging torso backward for momentum.',
    ],
    ['Hanging Crunches', 'Hanging Leg Raises', 'Hanging Knee Raise'],
    CORE_PROCEED('Swinging like a pendulum and relying on hip momentum instead of curling pelvis'),
  ],
  [
    'leg-extension',
    'Leg Extension',
    'legs',
    'Quads',
    [],
    ['Leg Extension Machine'],
    'beginner',
    'weighted',
    { sets: 3, reps: 12, weight: 40, restSec: 60 },
    [
      'Adjust backrest so knee joints align directly with the machine pivot axle and anchor ankles above bottom pad.',
      'Extend smoothly upward through quads to a clean 1-second full contraction squeeze at top.',
      'Lower weight stack steadily over two seconds stopping just before plates touch.',
    ],
    ['Seated Leg Extension', 'Leg Extensions', 'Quad Extension'],
    LIFT_PROCEED('quadriceps', 'Slamming stack rapidly upward using hip lift', false),
  ],

  // ── 8 Public-Domain 720x900 Cardio / Core / Plyo MP4s ──────────────────────
  [
    'mountain-climbers',
    'Mountain Climbers',
    'cardio',
    'Core & Conditioning',
    ['Abs', 'Shoulders', 'Hip Flexors'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 3, reps: 30, durationSec: 40, weight: 0, restSec: 25 },
    [
      'Set a strong high-plank position with wrists stacked directly beneath shoulders and glutes braced.',
      'Drive one knee rapidly toward your chest while keeping the opposite leg extended straight behind you.',
      'Switch legs cleanly on the balls of your feet without letting hips bounce upward.',
    ],
    ['Mountain Climber', 'Running Plank'],
    CARDIO_PROCEED('Crisp alternating knee drives · 40s work / 25s rest', 'Letting hips hike upward or shoulders drift behind wrists'),
  ],
  [
    'plank',
    'Forearm Plank',
    'core',
    'Deep Core & Transversus',
    ['Abs', 'Lower Back', 'Shoulders'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 3, reps: 45, durationSec: 45, weight: 0, restSec: 30 },
    [
      'Place forearms parallel on the mat with elbows directly beneath your shoulders.',
      'Extend both legs behind you on toes and tuck pelvis slightly so ribs and hips stay aligned.',
      'Brace abs and squeeze glutes steadily without letting the lower back sag.',
    ],
    ['Plank', 'Plank Hold', 'Elbow Plank', 'High Plank', 'Low Plank', 'Front Plank'],
    CORE_PROCEED('Sagging lower back toward the floor or holding your breath'),
  ],
  [
    'side-plank',
    'Side Plank',
    'core',
    'Obliques & Lateral Core',
    ['Abs', 'Glute Medius', 'Shoulders'],
    ['Bodyweight'],
    'intermediate',
    'time',
    { sets: 3, reps: 30, durationSec: 35, weight: 0, restSec: 30 },
    [
      'Anchor one forearm perpendicular under your shoulder with feet stacked cleanly on top of each other.',
      'Drive hips off the floor until ankles, knees, hips, and crown form one straight diagonal line.',
      'Reach top arm vertically and keep top hip from rotating forward or sagging down.',
    ],
    ['Side Plank Hold', 'Oblique Plank'],
    CORE_PROCEED('Letting hips drop toward the mat or top shoulder roll forward'),
  ],
  [
    'high-knees',
    'High Knees',
    'cardio',
    'Cardio & Hip Flexors',
    ['Quads', 'Calves', 'Core'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 3, reps: 40, durationSec: 35, weight: 0, restSec: 25 },
    [
      'Stand tall with core engaged and elbows bent close to 90 degrees at your sides.',
      'Spring off the balls of your feet to drive alternating knees above hip height.',
      'Pump opposite arm cleanly with each step while keeping chest proud.',
    ],
    ['High Knee', 'High Knee Run', 'High Knee Sprints'],
    CARDIO_PROCEED('Quick midfoot bounce · 35s work / 25s rest', 'Leaning torso backward just to pull knees higher'),
  ],
  [
    'box-jump',
    'Box Jump',
    'cardio',
    'Explosive Legs & Power',
    ['Quads', 'Glutes', 'Calves'],
    ['Plyo Box'],
    'intermediate',
    'bodyweight_reps',
    { sets: 3, reps: 10, weight: 0, restSec: 60 },
    [
      'Stand arm-length back from a sturdy plyo box with feet shoulder-width apart.',
      'Load hips back smoothly while swinging arms behind you, then explode onto top of box with both feet.',
      'Land softly with knees bent, stand fully tall to lock hips out, and step down one foot at a time.',
    ],
    ['Box Jumps', 'Plyo Box Jump'],
    CARDIO_PROCEED('Reset each jump clean · 10 crisp reps', 'Jumping backward off the box instead of stepping down smoothly'),
  ],
  [
    'speed-skaters',
    'Speed Skaters',
    'cardio',
    'Glutes & Agility',
    ['Quads', 'Calves', 'Core'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 3, reps: 24, durationSec: 40, weight: 0, restSec: 25 },
    [
      'Hinge slightly into an athletic quarter squat balanced over your outside foot.',
      'Push laterally off that leg to bound cleanly sideways, landing softly on the opposite foot.',
      'Sweep trail foot behind without twisting your knee inward and repeat rhythmically.',
    ],
    ['Speed Skater', 'Skater Jumps', 'Skater Hops', 'Lateral Skaters'],
    CARDIO_PROCEED('Lateral athletic bounds · 40s work / 25s rest', 'Letting landing knee cave inward toward midline'),
  ],
  [
    'groiners',
    'Groiners',
    'mobility',
    'Hips & Thoracic Spine',
    ['Hip Flexors', 'Adductors', 'Core'],
    ['Bodyweight'],
    'beginner',
    'time',
    { sets: 2, reps: 12, durationSec: 40, weight: 0, restSec: 20 },
    [
      'Begin in a firm high plank with hands planted directly beneath shoulders.',
      'Step one foot smoothly outside the same-side hand while keeping the back leg long.',
      'Sink hips briefly into the stretch, return foot cleanly to plank, and alternate sides.',
    ],
    ['Groiner', 'Spiderman Plank Stretch'],
    MOBILITY_PROCEED('Rounding upper back excessively to bring foot forward'),
  ],
  [
    'frog-thrust',
    'Frog Thrust',
    'cardio',
    'Full Body Conditioning',
    ['Core', 'Quads', 'Shoulders'],
    ['Bodyweight'],
    'intermediate',
    'time',
    { sets: 3, reps: 15, durationSec: 35, weight: 0, restSec: 30 },
    [
      'Start standing tall with feet hip-width apart and drop hands cleanly to the floor.',
      'Kick both feet back cleanly into a tight rigid plank without sagging hips.',
      'Hop feet forward outside hands into a flat-footed deep frog squat and stand tall.',
    ],
    ['Frog Thrusts', 'Half Burpee', 'Half Burpees', 'Squat Thrust', 'Squat Thrusts'],
    CARDIO_PROCEED('Smooth plank-to-squat rhythm · 35s work / 30s rest', 'Snapping lower back inward when hopping back into plank'),
  ],
  [
    'bodyweight-squat',
    'Bodyweight Squat',
    'legs',
    'Quads & Glutes',
    ['Hamstrings', 'Calves', 'Core'],
    ['Bodyweight'],
    'beginner',
    'bodyweight_reps',
    { sets: 3, reps: 15, weight: 0, restSec: 60 },
    [
      'Stand tall with feet shoulder-width apart and toes angled slightly outward.',
      'Push hips back and bend knees to lower smoothly until thighs reach at least parallel.',
      'Keep chest upright and heels planted flat, then drive evenly back up to standing.',
    ],
    ['Bodyweight Squats', 'Air Squat', 'Goblet Squat', 'Sumo Squat', 'Squats', 'Bodyweight Squats & Hip Openers'],
    LIFT_PROCEED('quads and glutes', 'Letting knees collapse inward or heels lift off the floor', true),
  ],
  [
    'split-squat',
    'Split Squat',
    'legs',
    'Quads & Glutes',
    ['Hamstrings', 'Calves', 'Core'],
    ['Bodyweight'],
    'intermediate',
    'bodyweight_reps',
    { sets: 3, reps: 12, weight: 0, restSec: 60 },
    [
      'Set a staggered athletic stance with front foot flat and back heel elevated.',
      'Lower straight down between your feet until the front thigh reaches parallel and rear knee hovers above floor.',
      'Drive through your front midfoot cleanly back up before switching legs evenly.',
    ],
    ['Split Squats', 'Bulgarian Split Squat', 'Reverse Lunge', 'Static Lunge', 'Split Squat Drops'],
    LIFT_PROCEED('unilateral quads and glutes', 'Leaning torso sharply forward or letting front knee buckle inward', true),
  ],
  [
    'glute-bridge',
    'Glute Bridge',
    'legs',
    'Glutes',
    ['Hamstrings', 'Core'],
    ['Bodyweight'],
    'beginner',
    'bodyweight_reps',
    { sets: 3, reps: 15, weight: 0, restSec: 45 },
    [
      'Lie face-up on a mat with knees bent at 90 degrees and feet planted hip-width flat.',
      'Drive cleanly through your heels to lift hips upward until knees, hips, and shoulders form a straight line.',
      'Squeeze glutes hard for 1 full second at top, then lower smoothly without arching lower back.',
    ],
    ['Glute Bridges', 'Hip Bridge', 'Bodyweight Glute Bridge'],
    LIFT_PROCEED('glutes', 'Hyperextending the lower back instead of tucking ribs and squeezing glutes', false),
  ],

  // ── 57 Backend-Proxied 720x900 CC0 Studio MP4s ─────────────────────────────
  ['dumbbell-bench-press', 'Dumbbell Bench Press', 'push', 'Chest', ['Triceps', 'Shoulders'], ['Dumbbell', 'Bench'], 'beginner', 'weighted', { sets: 4, reps: 10, weight: 20, restSec: 90 }, ['Press from mid-chest with wrists stacked over elbows.', 'Keep shoulder blades pinned firmly into the bench.', 'Lower for two seconds and press smoothly without bouncing.'], ['Flat Dumbbell Press', 'DB Bench Press'], LIFT_PROCEED('chest', 'Flaring elbows straight out at shoulder level', true)],
  ['incline-bench-press', 'Incline Bench Press', 'push', 'Upper Chest', ['Shoulders', 'Triceps'], ['Barbell', 'Bench'], 'intermediate', 'weighted', { sets: 3, reps: 10, weight: 40, restSec: 90 }, ['Set the incline bench to a 30–45 degree angle.', 'Lower the bar smoothly to touch the upper chest.', 'Drive the bar up and slightly back toward shoulder line.'], ['Incline Barbell Press', 'Incline Press'], LIFT_PROCEED('upper chest', 'Bouncing the bar off the collarbone or arching excessively', true)],
  ['exercise-ball-dumbbell-bench-press', 'Stability Ball Dumbbell Press', 'push', 'Chest', ['Abs', 'Triceps'], ['Dumbbell', 'Stability Ball'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 16, restSec: 75 }, ['Rest head and upper back cleanly on the ball with hips level.', 'Squeeze glutes throughout to hold a flat tabletop bridge.', 'Press dumbbells cleanly over mid-chest without swaying.'], [], LIFT_PROCEED('chest and core stability', 'Letting hips sag below knee level', true)],
  ['chest-dip', 'Chest Dip', 'push', 'Lower Chest', ['Triceps', 'Shoulders'], ['Dip Bars'], 'intermediate', 'bodyweight_reps', { sets: 3, reps: 10, weight: 0, restSec: 90 }, ['Grip parallel bars and lean the torso slightly forward.', 'Lower smoothly until shoulders drop just below elbow level.', 'Press upward cleanly without slamming elbows into lockout.'], ['Dips', 'Parallel Bar Dips'], LIFT_PROCEED('chest and triceps', 'Rolling shoulders forward toward the ears at the bottom', true)],
  ['military-press', 'Overhead Press', 'shoulders', 'Front Deltoids', ['Triceps', 'Traps'], ['Barbell'], 'intermediate', 'weighted', { sets: 4, reps: 8, weight: 35, restSec: 90 }, ['Brace abs and squeeze glutes before pressing each rep.', 'Press straight upward past the face by tucking the chin slightly.', 'Finish locked out overhead with biceps aligned beside the ears.'], ['Overhead Military Press', 'OHP', 'Barbell Shoulder Press', 'Shoulder Press'], LIFT_PROCEED('shoulders', 'Over-arching the lower back to heave heavy weight', true)],
  ['dumbbell-lateral-raise', 'Dumbbell Lateral Raise', 'shoulders', 'Side Deltoids', ['Traps'], ['Dumbbell'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 8, restSec: 60 }, ['Hold a soft bend in both elbows at your sides.', 'Raise arms out to shoulder height, leading slightly with the elbows.', 'Lower over two full seconds with zero torso swing.'], ['Lateral Raise', 'Side Raises', 'Dumbbell Side Lateral Raise'], LIFT_PROCEED('side delts', 'Shrugging traps upward or swinging dumbbells with hips', false)],
  ['bent-over-low-pulley-rear-delt-fly', 'Cable Rear Delt Fly', 'shoulders', 'Rear Deltoids', ['Upper Back'], ['Cable'], 'intermediate', 'weighted', { sets: 3, reps: 15, weight: 10, restSec: 60 }, ['Hinge forward from the hips with a long, flat spine.', 'Sweep arms wide in a smooth reverse arc.', 'Pause briefly when hands reach shoulder line before returning slowly.'], ['Rear Delt Fly', 'Reverse Cable Fly'], LIFT_PROCEED('rear delts', 'Rounding the thoracic spine or rowing with arms bent tightly', false)],
  ['close-grip-bench-press', 'Close-Grip Bench Press', 'arms', 'Triceps', ['Chest'], ['Barbell', 'Bench'], 'intermediate', 'weighted', { sets: 3, reps: 10, weight: 40, restSec: 90 }, ['Grip the bar roughly shoulder-width apart.', 'Keep elbows tucked close beside your ribcage as you lower.', 'Touch lower chest lightly and drive back to lockout.'], ['Close Grip Bench'], LIFT_PROCEED('triceps', 'Setting hands too narrow and straining wrists', true)],
  ['ez-bar-skullcrusher', 'EZ Bar Skullcrusher', 'arms', 'Triceps', [], ['EZ Bar', 'Bench'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 20, restSec: 75 }, ['Angle upper arms slightly back from vertical to maintain tension.', 'Lower the EZ bar smoothly toward the forehead or crown.', 'Extend strictly through the elbows back to top lockout.'], ['Skullcrushers', 'EZ Bar Tricep Extension'], LIFT_PROCEED('triceps', 'Dropping elbows outward or swinging upper arms', false)],
  ['weighted-tricep-dips', 'Weighted Tricep Dip', 'arms', 'Triceps', ['Chest'], ['Dip Bars'], 'advanced', 'weighted', { sets: 3, reps: 10, weight: 10, restSec: 90 }, ['Keep torso upright between the bars with shoulders packed down.', 'Lower cleanly until elbows reach roughly 90 degrees.', 'Press back up focusing effort through the triceps.'], ['Tricep Dips'], LIFT_PROCEED('triceps', 'Dropping into the bottom too fast and irritating shoulders', true)],
  ['standing-barbell-curl', 'Standing Barbell Curl', 'arms', 'Biceps', ['Forearms'], ['Barbell'], 'beginner', 'weighted', { sets: 3, reps: 12, weight: 20, restSec: 60 }, ['Pin elbows lightly against your sides with tall posture.', 'Curl upward cleanly without leaning back from your hips.', 'Lower all the way down to a controlled full stretch.'], ['Barbell Curl', 'Barbell Bicep Curls'], LIFT_PROCEED('biceps', 'Swinging lower back to initiate the curl', false)],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl', 'arms', 'Biceps', [], ['Dumbbell', 'Bench'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 10, restSec: 60 }, ['Set bench to 45–60 degrees and let arms hang straight back.', 'Curl dumbbells upward without drifting elbows forward.', 'Squeeze peak biceps at top, then lower along the full stretch.'], ['Incline DB Curl'], LIFT_PROCEED('long-head biceps', 'Bringing elbows forward to turn the curl into a shoulder raise', false)],
  ['dumbbell-hammer-preacher-curl', 'Hammer Preacher Curl', 'arms', 'Biceps & Brachialis', ['Forearms'], ['Dumbbell', 'Preacher Bench'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 12, restSec: 60 }, ['Use a neutral palms-facing grip with thumbs pointing up.', 'Anchor armpits snugly against the top pad.', 'Curl to just shy of vertical and lower slowly without hyperextending.'], ['Hammer Curl', 'Preacher Hammer Curl'], LIFT_PROCEED('biceps and brachialis', 'Lifting elbows off the pad on heavy reps', false)],
  ['seated-barbell-wrist-curl', 'Seated Wrist Curl', 'arms', 'Forearms', [], ['Barbell', 'Bench'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 15, restSec: 45 }, ['Rest forearms along thighs with palms facing upward.', 'Let the bar roll gently toward fingertips for full range.', 'Curl wrists firmly upward and pause at top.'], ['Wrist Curls'], LIFT_PROCEED('forearm flexors', 'Lifting forearms off thighs during curls', false)],
  ['reverse-grip-barbell-curl', 'Reverse-Grip EZ Curl', 'arms', 'Forearms', ['Biceps'], ['EZ Bar'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 15, restSec: 60 }, ['Take an overhand grip on the angled section of the EZ bar.', 'Keep wrists flat and aligned with forearms as you curl.', 'Lower over two seconds under tension.'], ['Reverse Curl'], LIFT_PROCEED('brachioradialis', 'Cocking wrists backward on top of the movement', false)],
  ['plate-pinch-carry', 'Plate Pinch Carry', 'arms', 'Grip & Forearms', ['Traps'], ['Weight Plate'], 'beginner', 'time', { sets: 3, reps: 30, durationSec: 30, weight: 10, restSec: 60 }, ['Pinch two smooth plates tightly together with fingers and thumb.', 'Walk tall with packed shoulders and short controlled steps.', 'Set plates down smoothly before grip gives out.'], ['Farmer Pinch Carry'], CARDIO_PROCEED('Tall posture · 30s carries per hand', 'Letting torso lean heavily toward the carried side')],
  ['barbell-shrug', 'Barbell Shrug', 'shoulders', 'Traps', [], ['Barbell'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 50, restSec: 60 }, ['Stand tall holding barbell cleanly in front of thighs with straight arms.', 'Elevate shoulders straight up toward the ears—no rolling.', 'Hold peak contraction for one full second before lowering.'], ['Barbell Shrugs'], LIFT_PROCEED('upper traps', 'Rolling shoulders in circles instead of pulling straight vertically', false)],
  ['dumbbell-shrug', 'Dumbbell Shrug', 'shoulders', 'Traps', [], ['Dumbbell'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 22, restSec: 60 }, ['Hold dumbbells at your sides with palms facing inward.', 'Pull shoulders straight up without bending your elbows.', 'Lower completely into a relaxed trap stretch.'], ['Dumbbell Shrugs'], LIFT_PROCEED('traps', 'Pushing chin forward toward chest during reps', false)],
  ['barbell-upright-row', 'Barbell Upright Row', 'shoulders', 'Traps & Side Delts', ['Shoulders'], ['Barbell'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 25, restSec: 60 }, ['Grip barbell just outside shoulder width for joint-friendly leverage.', 'Drive elbows upward and slightly out to guide the bar close to torso.', 'Pause at lower-chest height rather than jamming wrists upward.'], ['Upright Row'], LIFT_PROCEED('traps and delts', 'Using too narrow a grip and pulling above shoulder height', true)],
  ['seated-cable-row', 'Seated Cable Row', 'pull', 'Mid-Back', ['Lats', 'Biceps'], ['Cable'], 'beginner', 'weighted', { sets: 4, reps: 10, weight: 45, restSec: 90 }, ['Sit upright with soft knee bend and chest proud.', 'Pull handle smoothly toward the lower ribs while driving elbows back.', 'Allow shoulder blades to glide forward for full stretch without rounding lower back.'], ['Cable Row', 'Seated Row'], LIFT_PROCEED('mid-back and lats', 'Rocking torso backward to sling heavy weight', true)],
  ['machine-t-bar-row', 'Chest-Supported T-Bar Row', 'pull', 'Upper Back', ['Lats', 'Biceps'], ['T-Bar Machine'], 'beginner', 'weighted', { sets: 3, reps: 10, weight: 35, restSec: 90 }, ['Keep chest firmly planted against the support pad.', 'Drive elbows back past your torso and squeeze shoulder blades together.', 'Lower smoothly to full arm extension before next rep.'], ['T-Bar Row'], LIFT_PROCEED('upper back', 'Lifting chest off pad during hard reps', true)],
  ['bent-over-row', 'Barbell Bent-Over Row', 'pull', 'Upper Back', ['Lats', 'Lower Back'], ['Barbell'], 'intermediate', 'weighted', { sets: 4, reps: 8, weight: 50, restSec: 90 }, ['Hinge hips to ~45 degrees with flat back and tight core brace.', 'Row barbell cleanly toward your naval while squeezing shoulder blades.', 'Control lowering back to hang without losing hip hinge angle.'], ['Barbell Row', 'Bent Over Barbell Row'], LIFT_PROCEED('back thickness', 'Standing upright progressively across reps', true)],
  ['lat-pull-down', 'Lat Pulldown', 'pull', 'Lats', ['Biceps', 'Upper Back'], ['Cable'], 'beginner', 'weighted', { sets: 4, reps: 10, weight: 45, restSec: 90 }, ['Set hands just outside shoulder width and lock thighs under pad.', 'Pull bar smoothly toward upper collarbone with chest proud.', 'Control bar fully overhead for a deep lat stretch on each rep.'], ['Lat Pulldowns', 'Cable Lat Pulldown'], LIFT_PROCEED('lats', 'Swinging back far behind vertical or pulling bar behind neck', true)],
  ['wide-grip-pull-up', 'Wide-Grip Pull-Up', 'pull', 'Lats', ['Biceps', 'Upper Back'], ['Pull-Up Bar'], 'intermediate', 'bodyweight_reps', { sets: 3, reps: 8, weight: 0, restSec: 90 }, ['Hang cleanly from full straight-arm dead hang.', 'Depress shoulder blades first, then drive elbows down to bring chest near bar.', 'Lower under complete control back to dead hang every rep.'], ['Pull-Ups', 'Pull Ups', 'Wide Grip Pull Up'], LIFT_PROCEED('lats and upper back', 'Half-repping or kicking legs upward to kip', true)],
  ['straight-arm-lat-pull-down', 'Straight-Arm Pulldown', 'pull', 'Lats', [], ['Cable'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 20, restSec: 60 }, ['Step back slightly with hinged hips and near-straight arms.', 'Sweep the bar smoothly downward in an arc to front thighs.', 'Raise back above eye level keeping tension on lats, not triceps.'], ['Straight Arm Pulldown'], LIFT_PROCEED('lats', 'Bending elbows during the pull and turning it into a pushdown', false)],
  ['superman', 'Superman Hold', 'core', 'Lower Back', ['Glutes'], ['Bodyweight'], 'beginner', 'bodyweight_reps', { sets: 3, reps: 12, weight: 0, restSec: 45 }, ['Lie face down with arms extended smoothly ahead and neck neutral.', 'Lift chest, arms, and legs evenly off the mat using glutes and spinal erectors.', 'Pause two solid seconds at peak before lowering softly.'], ['Superman', 'Back Superman'], CORE_PROCEED('Cranking the neck upward instead of keeping gaze down')],
  ['sit-up', 'Sit-Up', 'core', 'Abs', [], ['Bodyweight'], 'beginner', 'bodyweight_reps', { sets: 3, reps: 15, weight: 0, restSec: 45 }, ['Bend knees comfortably with feet anchored cleanly on the floor.', 'Curl spine upward smoothly through abs until torso meets upright.', 'Unroll gradually back toward the mat under abdominal tension.'], ['Sit-Ups', 'Sit Up'], CORE_PROCEED('Jerking upright using hands yanking behind the head')],
  ['lying-floor-leg-raise', 'Lying Leg Raise', 'core', 'Lower Abs', ['Hip Flexors'], ['Bodyweight'], 'beginner', 'bodyweight_reps', { sets: 3, reps: 12, weight: 0, restSec: 45 }, ['Press lower back flat against the floor—no gap under lumbar spine.', 'Raise straight legs steadily until perpendicular to the floor.', 'Lower smoothly to just above the floor while keeping ribs pinned.'], ['Leg Raises', 'Lying Floor Leg Raise'], CORE_PROCEED('Letting lower back arch off the mat near the bottom')],
  ['weighted-crunch', 'Weighted Plate Crunch', 'core', 'Abs', [], ['Weight Plate'], 'intermediate', 'weighted', { sets: 3, reps: 15, weight: 5, restSec: 45 }, ['Hold weight plate steadily against upper chest.', 'Curl ribs inward toward pelvis rather than swinging upward fast.', 'Exhale fully at peak squeeze and control the return.'], ['Weighted Crunch', 'Plate Crunch'], CORE_PROCEED('Pulling straight upward with hip flexors instead of spinal flexion')],
  ['tall-kneeling-cable-lift', 'Kneeling Cable Lift', 'core', 'Obliques', ['Abs'], ['Cable'], 'beginner', 'weighted', { sets: 3, reps: 12, weight: 12, restSec: 60 }, ['Kneel upright on both knees with hips locked square forward.', 'Pull rope diagonally across body from low pulley to high.', 'Resist twisting knees or hips back as handle returns.'], ['Cable Woodchopper Lift'], CORE_PROCEED('Shifting hips side to side instead of stabilizing core')],
  ['tall-kneeling-cable-chop', 'Kneeling Cable Chop', 'core', 'Obliques', ['Abs'], ['Cable'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 15, restSec: 60 }, ['Start arms high on the cable side with tall braced posture.', 'Chop diagonally across ribs toward the opposite hip cleanly.', 'Keep pelvis quiet throughout the eccentric return.'], ['Cable Chop', 'Woodchopper'], CORE_PROCEED('Bending lower back forward instead of rotating smoothly')],
  ['split-stance-cable-lift', 'Split-Stance Cable Lift', 'core', 'Obliques & Anti-Rotation', ['Glutes'], ['Cable'], 'intermediate', 'weighted', { sets: 3, reps: 12, weight: 12, restSec: 60 }, ['Set into a narrow split lunge stance balancing evenly.', 'Press and lift handle diagonally across torso cleanly.', 'Control balance through front foot during return.'], [], CORE_PROCEED('Leaning back heavily when lifting across body')],
  ['barbell-hip-thrust', 'Barbell Hip Thrust', 'legs', 'Glutes', ['Hamstrings'], ['Barbell', 'Bench'], 'intermediate', 'weighted', { sets: 4, reps: 10, weight: 60, restSec: 90 }, ['Brace upper back across bench edge with bar padded over hip crease.', 'Drive cleanly through heels until shins are vertical and hips lock flat.', 'Keep chin tucked and ribs braced—pause 1s at peak glute squeeze.'], ['Hip Thrust'], LIFT_PROCEED('glutes', 'Hyperextending lower back instead of tucking pelvis at lockout', true)],
  ['hyperextension', 'Back Extension', 'pull', 'Posterior Chain', ['Glutes', 'Hamstrings', 'Lower Back'], ['Extension Bench'], 'beginner', 'bodyweight_reps', { sets: 3, reps: 12, weight: 0, restSec: 60 }, ['Adjust thigh pad just below your hip crease so hips hinge freely.', 'Lower torso slowly with a neutral flat spine.', 'Drive glutes and hamstrings to rise smoothly in line with legs.'], ['45 Degree Back Extension'], LIFT_PROCEED('glutes and hamstrings', 'Over-arching upward past a neutral straight line', true)],
  ['good-mornings', 'Good Morning', 'legs', 'Hamstrings & Glutes', ['Lower Back'], ['Barbell'], 'advanced', 'weighted', { sets: 3, reps: 10, weight: 30, restSec: 90 }, ['Rest barbell comfortably across upper traps with soft knee bend.', 'Push hips straight backward keeping spine rigid until hamstring stretch loads.', 'Snap hips forward smoothly by squeezing glutes to stand tall.'], ['Barbell Good Morning'], LIFT_PROCEED('posterior chain', 'Rounding thoracic spine under load', true)],
  ['barbell-back-squat', 'Barbell Back Squat', 'legs', 'Quads', ['Glutes', 'Adductors'], ['Barbell'], 'intermediate', 'weighted', { sets: 4, reps: 8, weight: 60, restSec: 120 }, ['Take a deep belly breath to brace core before unlocking hips.', 'Descend smoothly letting knees track cleanly over midfoot/toes.', 'Drive evenly through the whole foot back to upright lockout.'], ['Back Squat', 'Barbell Squat', 'Squat'], LIFT_PROCEED('quads and glutes', 'Letting knees collapse inward or heels lift off the floor', true)],
  ['leg-press', 'Leg Press', 'legs', 'Quads', ['Glutes'], ['Leg Press Machine'], 'beginner', 'weighted', { sets: 4, reps: 12, weight: 80, restSec: 90 }, ['Set feet shoulder-width around mid-platform with lower back pinned.', 'Lower sled until knees reach 90+ degrees without hips curling up.', 'Press smoothly back up stopping just short of hard knee lockout.'], ['45-Degree Leg Press'], LIFT_PROCEED('quads', 'Lifting tailbone off the pad at deep flexion', true)],
  ['machine-hack-squat', 'Hack Squat', 'legs', 'Quads', ['Glutes'], ['Hack Squat Machine'], 'intermediate', 'weighted', { sets: 3, reps: 10, weight: 60, restSec: 90 }, ['Press spine and shoulders flat against the carriage cushions.', 'Descend deep smoothly until quads fully cover calves.', 'Drive straight through midfoot up without bouncing.'], ['Hack Squats'], LIFT_PROCEED('quads', 'Heels lifting up at the bottom of the sled path', true)],
  ['exercise-ball-wall-squat', 'Stability Ball Wall Squat', 'legs', 'Quads', ['Glutes'], ['Stability Ball'], 'beginner', 'bodyweight_reps', { sets: 3, reps: 15, weight: 0, restSec: 60 }, ['Pin stability ball between lower back and a solid wall.', 'Walk feet slightly forward and squat cleanly as the ball rolls.', 'Press smoothly back to standing squeezing glutes at top.'], ['Wall Squat'], LIFT_PROCEED('quads cleanly with low spine load', 'Placing feet too close to wall', false)],
  ['stiff-leg-deadlift', 'Stiff-Leg Deadlift', 'legs', 'Hamstrings', ['Glutes', 'Lower Back'], ['Barbell'], 'intermediate', 'weighted', { sets: 3, reps: 10, weight: 50, restSec: 90 }, ['Stand tall with slight knee softness and keep bar shaving legs.', 'Push hips back cleanly until strong tension builds across hamstrings.', 'Drive hips smoothly forward to stand tall with flat spine.'], ['Romanian Deadlift', 'Romanian Deadlift (RDL)', 'RDL'], LIFT_PROCEED('hamstrings', 'Dropping barbell away from shins or rounding lower back', true)],
  ['seated-leg-curl', 'Seated Leg Curl', 'legs', 'Hamstrings', [], ['Leg Curl Machine'], 'beginner', 'weighted', { sets: 3, reps: 12, weight: 35, restSec: 60 }, ['Align knee joints directly with the machine pivot axis.', 'Curl pad briskly under seat and pause for 1s contraction.', 'Release slowly over 2 seconds keeping hamstring tension.'], ['Leg Curl'], LIFT_PROCEED('hamstrings', 'Lifting hips out of the seat on bottom phase', false)],
  ['exercise-ball-leg-curl', 'Stability Ball Leg Curl', 'legs', 'Hamstrings', ['Glutes'], ['Stability Ball'], 'beginner', 'bodyweight_reps', { sets: 3, reps: 12, weight: 0, restSec: 60 }, ['Lie supine with heels centered atop ball and hips lifted into bridge.', 'Curl ball steadily toward glutes keeping hips high throughout.', 'Extend legs back smoothly without dropping pelvis to floor.'], ['Swiss Ball Hamstring Curl'], CORE_PROCEED('Letting hips fall toward floor when curling ball in')],
  ['nordic-hamstring-curl', 'Nordic Hamstring Curl', 'legs', 'Hamstrings', [], ['Bodyweight'], 'advanced', 'bodyweight_reps', { sets: 3, reps: 6, weight: 0, restSec: 90 }, ['Kneel upright with heels securely anchored under pad or partner.', 'Keep hips straight and lower torso forward as slowly as possible.', 'Catch softly with hands at bottom and assist back cleanly.'], ['Nordic Curls'], LIFT_PROCEED('eccentric hamstrings', 'Bending sharply at hips instead of staying straight knee-to-shoulder', false)],
  ['standing-machine-calf-raise', 'Standing Calf Raise', 'legs', 'Calves', [], ['Calf Machine'], 'beginner', 'weighted', { sets: 4, reps: 15, weight: 40, restSec: 45 }, ['Place balls of feet squarely on edge with knees straight, not locked.', 'Drive high onto big toe joint and pause 1 full second at peak.', 'Lower heels deep into full stretch without bouncing at bottom.'], ['Standing Calf Raises'], LIFT_PROCEED('gastrocnemius calves', 'Bouncing rapidly through bottom range with zero pause', false)],
  ['seated-calf-raise', 'Seated Calf Raise', 'legs', 'Calves (Soleus)', [], ['Calf Machine'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 30, restSec: 45 }, ['Position knee pad snug above distal quads.', 'Press cleanly through forefoot to maximum heel elevation.', 'Lower gradually for a full 2-second deep ankle stretch.'], ['Seated Calf Raises'], LIFT_PROCEED('soleus calves', 'Cutting heel drop short above parallel', false)],
  ['45-degree-leg-press-calf-raise', 'Leg Press Calf Raise', 'legs', 'Calves', [], ['Leg Press Machine'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 60, restSec: 45 }, ['Position only forefoot balls near bottom edge of platform cleanly.', 'Lock safety stops if possible, maintain soft knee lock.', 'Press full ankle extension and stretch smoothly each rep.'], ['Calf Press'], LIFT_PROCEED('calves', 'Allowing toes to slip off bottom edge of platform', false)],
  ['hip-adduction-machine', 'Hip Adduction Machine', 'legs', 'Adductors', [], ['Adduction Machine'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 35, restSec: 60 }, ['Sit upright cleanly against back pad with knees inside cushions.', 'Squeeze thighs together deliberately and hold brief peak tension.', 'Open outward slowly under smooth control.'], ['Inner Thigh Adduction'], LIFT_PROCEED('inner thigh adductors', 'Letting weights slam closed between sets', false)],
  ['cable-hip-abduction', 'Cable Hip Abduction', 'legs', 'Abductors', ['Glutes'], ['Cable'], 'beginner', 'weighted', { sets: 3, reps: 15, weight: 10, restSec: 45 }, ['Strap cuff comfortably around outer ankle standing tall.', 'Sweep leg smoothly outward without tilting torso sideways.', 'Return over two seconds against cable pull.'], ['Standing Cable Abduction'], LIFT_PROCEED('glute medius', 'Hiking the hip or swinging torso sideways', false)],
  ['alternating-lateral-lunge-with-overhead-reach', 'Lateral Lunge with Reach', 'mobility', 'Adductors & Hips', ['Glutes', 'Quads'], ['Bodyweight'], 'beginner', 'time', { sets: 2, reps: 12, durationSec: 40, weight: 0, restSec: 25 }, ['Step wide sideways sitting smoothly back into one hip.', 'Reach both arms overhead cleanly to open thoracic posture.', 'Push evenly back to tall center and alternate sides.'], ['Lateral Lunge Warmup'], MOBILITY_PROCEED('Letting trail foot roll upward onto inner edge forcefully')],
  ['deep-squat-prying', 'Deep Squat Pry', 'mobility', 'Hips & Ankles', ['Adductors', 'Hip Flexors'], ['Bodyweight'], 'beginner', 'time', { sets: 2, reps: 10, durationSec: 45, weight: 0, restSec: 20 }, ['Sink comfortably into a deep squat keeping heels planted.', 'Use triceps/elbows inside knees to gently press hips open.', 'Shift subtly side to side loosening ankle and hip mobility.'], ['Squat Stretch', 'Mobility Squat Pry'], MOBILITY_PROCEED('Holding breath while relaxing into deep end range')],
  ['cradle-walk', 'Cradle Walk Warmup', 'mobility', 'Hip Flexors & Glutes', ['Glutes'], ['Bodyweight'], 'beginner', 'time', { sets: 2, reps: 12, durationSec: 40, weight: 0, restSec: 20 }, ['Lift one bent knee and cup shin gently hugging toward chest.', 'Rise slightly onto standing ball of foot for balance & hip stretch.', 'Step smoothly forward alternating legs across mat.'], ['Walking Cradle Stretch'], MOBILITY_PROCEED('Rounding mid-back down toward knee rather than pulling shin up')],
  ['fire-hydrant-circles', 'Fire Hydrant Circles', 'mobility', 'Hip Mobility', ['Hip Flexors', 'Abductors'], ['Bodyweight'], 'beginner', 'time', { sets: 2, reps: 10, durationSec: 40, weight: 0, restSec: 20 }, ['Set hands directly under shoulders and knees beneath hips.', 'Draw wide smooth circles with one knee maintaining still torso.', 'Complete even rotations forward and reverse per hip.'], ['Hip Circles'], MOBILITY_PROCEED('Twisting lower spine wildly when sweeping knee backward')],
  ['kneeling-posterior-hip-capsule-mobilization', 'Kneeling Hip Capsule Stretch', 'mobility', 'Hip Flexors & Glutes', ['Glutes'], ['Bodyweight'], 'beginner', 'time', { sets: 2, reps: 10, durationSec: 45, weight: 0, restSec: 20 }, ['Kneel smoothly with one shin angled slightly across behind opposite knee.', 'Sit hips slowly backward and slightly toward working glute.', 'Breathe deeply into posterior hip tension for smooth release.'], ['Posterior Hip Stretch'], MOBILITY_PROCEED('Forcing knee rotation if sharp pinching occurs')],
  ['it-band-foam-rolling', 'IT Band Foam Rolling', 'mobility', 'IT Band & Outer Quad', ['Quads'], ['Foam Roller'], 'beginner', 'time', { sets: 2, reps: 1, durationSec: 45, weight: 0, restSec: 15 }, ['Lie sideways over foam roller positioned under outer thigh.', 'Roll slowly from below hip bone down to just above knee.', 'Pause on tender spots for two calm breaths before moving.'], ['Foam Rolling'], MOBILITY_PROCEED('Rolling rapidly right over bony hip or knee joints')],
  ['plantar-fascia-lacrosse-ball', 'Plantar Fascia Release', 'mobility', 'Foot Arch', [], ['Lacrosse Ball'], 'beginner', 'time', { sets: 2, reps: 1, durationSec: 40, weight: 0, restSec: 15 }, ['Stand supported and roll lacrosse ball cleanly beneath foot arch.', 'Glide heel to forefoot with gentle tolerable pressure.', 'Dwell gently over tight central arch spots 10 seconds per foot.'], ['Foot Arch Release'], MOBILITY_PROCEED('Pressing sharply straight into bruised heel bone')],
  ['palmar-fascia-lacrosse-ball', 'Palm Fascia Release', 'mobility', 'Hands & Forearms', ['Forearms'], ['Lacrosse Ball'], 'beginner', 'time', { sets: 2, reps: 1, durationSec: 35, weight: 0, restSec: 15 }, ['Pin lacrosse ball between open palm and bench/table.', 'Roll in tiny slow circles across base of thumb and palm.', 'Open and flex fingers slowly to relieve deadlift/barbell grip fatigue.'], ['Palm Release'], MOBILITY_PROCEED('Using excessive elbow pressure over wrist carpal tunnel')],
  ['neck-tiger-tail', 'Neck Tension Release', 'mobility', 'Neck & Upper Traps', ['Traps'], ['Massage Roller'], 'beginner', 'time', { sets: 2, reps: 1, durationSec: 35, weight: 0, restSec: 15 }, ['Hold massage stick gently along upper trap and side neck border.', 'Use very light rolling strokes never pressing straight into front throat.', 'Rotate chin slowly side to side while easing upper trap stiffness.'], ['Neck Release'], MOBILITY_PROCEED('Applying heavy pressure straight over cervical vertebrae')],
];

export const GYM_EXERCISES_CATALOG: GymExerciseCatalogItem[] = RAW_EXERCISES.map(
  ([
    id,
    name,
    category,
    primaryMuscle,
    secondaryMuscles,
    equipment,
    difficulty,
    trackingMode,
    defaults,
    howToDoIt,
    aliases = [],
    customProceed,
  ]) => {
    const normalizedDefaults =
      trackingMode === 'time'
        ? (() => {
            const rawSec = defaults.durationSec || 60;
            // Convert cardio/time intervals cleanly from whole minutes into seconds (e.g. 1m = 60s, 2m = 120s)
            const durationMins = Math.max(1, Math.round(rawSec / 60));
            const durationSec = durationMins * 60;
            return {
              ...defaults,
              sets: 3,
              reps: durationSec,
              durationSec,
            };
          })()
        : {
            ...defaults,
            sets: 3,
            reps: 30,
          };

    return {
      id,
      name,
      aliases,
      category,
      primaryMuscle,
      secondaryMuscles,
      equipment,
      difficulty,
      trackingMode,
      defaults: normalizedDefaults,
      howToDoIt,
      howToProceed:
        customProceed &&
        customProceed.setup &&
        customProceed.tempoOrPace &&
        customProceed.breathing &&
        customProceed.progression &&
        customProceed.avoidMistakes
          ? (customProceed as GymExerciseProceedGuide)
          : LIFT_PROCEED(primaryMuscle.toLowerCase(), 'Breaking posture under fatigue', true),
    };
  }
);

