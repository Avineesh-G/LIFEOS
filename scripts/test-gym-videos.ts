import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { GYM_EXERCISES_CATALOG } from '../src/data/gymExercisesCatalog.ts';
import {
  ALL_BACKEND_VIDEOS,
  BACKEND_LOCAL_VIDEOS,
} from '../shared/gym/gymVideoRegistry.ts';
import {
  buildDefaultRoutineForSplit,
  findExactCatalogExercise,
  getAllowedCatalogItemsForSplit,
  resolveGymExerciseGuide,
} from '../src/utils/exerciseVideoResolver.ts';
import {
  buildWorkoutPrompt,
  generateFallbackWorkoutPlan,
  getAiWorkoutPlan,
} from '../src/utils/geminiCoach.ts';
import { classifyDomain } from '../src/ai/prompts/domains.ts';
import {
  handleGymVideoRequest,
  handleGymVideosManifestRequest,
} from '../shared/gym/gymVideoServerHandler.ts';

async function runTests() {
  console.log('Running Gym Video & Training Guide Verification Suite...');

  // 1. Every catalog item has a 1-to-1 backend 720x900 MP4 registration
  assert.ok(GYM_EXERCISES_CATALOG.length >= 81, 'Expected at least 81 curated MP4 exercises');
  for (const item of GYM_EXERCISES_CATALOG) {
    const spec = ALL_BACKEND_VIDEOS[item.id];
    assert.ok(spec, `Missing backend video registration for catalog item: ${item.id}`);
    assert.equal(spec.mimeType, 'video/mp4', `Expected video/mp4 for ${item.id}`);
    assert.equal(spec.width, 720, `Expected mobile portrait 720w for ${item.id}`);
    assert.equal(spec.height, 900, `Expected mobile portrait 900h for ${item.id}`);
    assert.ok(spec.height > spec.width, `Expected portrait aspect ratio for ${item.id}`);
    assert.ok(item.howToDoIt.length >= 3, `Expected >= 3 step-by-step instructions for ${item.id}`);
    assert.ok(item.howToProceed.tempoOrPace.length > 0, `Expected pace cue for ${item.id}`);
    assert.equal(item.defaults.sets, 3, `Expected default 3 sets for ${item.id}`);
    if (item.trackingMode === 'time') {
      const dur = item.defaults.durationSec || 0;
      assert.ok(dur >= 60 && dur % 60 === 0, `Expected minute-converted seconds (>=60, multiple of 60) for ${item.id}, got ${dur}`);
    } else {
      assert.equal(item.defaults.reps, 30, `Expected default 30 reps for ${item.id}, got ${item.defaults.reps}`);
    }
  }
  console.log(`  Passed: All ${GYM_EXERCISES_CATALOG.length} catalog activities match 720p backend MP4s`);

  // 2. All local backend MP4s exist on disk with valid ISO-BMFF 'ftyp' header and are NOT inside public/
  assert.equal(
    Object.keys(BACKEND_LOCAL_VIDEOS).length,
    81,
    'Expected all 81 curated MP4s stored locally in backend-media/gym'
  );
  for (const spec of Object.values(BACKEND_LOCAL_VIDEOS)) {
    const backendPath = path.resolve(process.cwd(), 'backend-media', 'gym', spec.fileName);
    const publicPath = path.resolve(process.cwd(), 'public', spec.fileName);
    assert.ok(fs.existsSync(backendPath), `Missing backend MP4 on disk: ${backendPath}`);
    assert.ok(!fs.existsSync(publicPath), `MP4 must NOT be in public/ (APK bloat guard): ${publicPath}`);
    const fd = fs.openSync(backendPath, 'r');
    const head = Buffer.alloc(12);
    fs.readSync(fd, head, 0, 12, 0);
    fs.closeSync(fd);
    assert.equal(head.toString('ascii', 4, 8), 'ftyp', `Invalid MP4 header in ${spec.fileName}`);
  }
  console.log(`  Passed: All ${Object.keys(BACKEND_LOCAL_VIDEOS).length} local backend MP4 headers verified & excluded from public/`);

  // 3. Strict resolver matches Jumping Jacks & synonyms, never assigns wrong video to unknown activity
  const jj = resolveGymExerciseGuide('Jumping Jacks');
  assert.equal(jj.matched, true);
  assert.equal(jj.hasVerifiedVideo, true);
  assert.equal(jj.catalogItem?.id, 'jumping-jacks');
  assert.equal(jj.catalogItem?.trackingMode, 'time');
  assert.equal(jj.videoUrl, '/api/gym-video?id=jumping-jacks');

  const jjAlias = resolveGymExerciseGuide('Star Jumps');
  assert.equal(jjAlias.catalogItem?.id, 'jumping-jacks');

  const dynamicJj = resolveGymExerciseGuide('Dynamic Jumping Jacks');
  assert.equal(dynamicJj.catalogItem?.id, 'jumping-jacks');
  assert.equal(dynamicJj.hasVerifiedVideo, true);
  assert.equal(dynamicJj.videoUrl, '/api/gym-video?id=jumping-jacks');

  const inclineDb = resolveGymExerciseGuide('Light Incline Dumbbell Press');
  assert.equal(inclineDb.catalogItem?.id, 'incline-bench-press');
  assert.equal(inclineDb.hasVerifiedVideo, true);

  const bwPushups = resolveGymExerciseGuide('Explosive Push-Ups');
  assert.equal(bwPushups.catalogItem?.id, 'push-up');
  assert.equal(bwPushups.hasVerifiedVideo, true);

  const rdl = resolveGymExerciseGuide('Romanian Deadlift (RDL)');
  assert.equal(rdl.catalogItem?.id, 'stiff-leg-deadlift');
  assert.equal(rdl.hasVerifiedVideo, true);

  const bench = resolveGymExerciseGuide('Bench Press');
  assert.equal(bench.catalogItem?.id, 'barbell-bench-press');
  assert.equal(bench.hasVerifiedVideo, true);

  const deadlift = resolveGymExerciseGuide('Deadlift');
  assert.equal(deadlift.catalogItem?.id, 'deadlift');
  assert.equal(deadlift.hasVerifiedVideo, true);

  const legExt = resolveGymExerciseGuide('Leg Extension');
  assert.equal(legExt.catalogItem?.id, 'leg-extension');
  assert.equal(legExt.hasVerifiedVideo, true);

  for (const [label, expectedId] of [
    ['Mountain Climbers', 'mountain-climbers'],
    ['Plank', 'plank'],
    ['Forearm Plank', 'plank'],
    ['Side Plank', 'side-plank'],
    ['High Knees', 'high-knees'],
    ['Box Jump', 'box-jump'],
    ['Speed Skaters', 'speed-skaters'],
    ['Groiners', 'groiners'],
    ['Frog Thrust', 'frog-thrust'],
    ['Bodyweight Squat', 'bodyweight-squat'],
    ['Goblet Squat', 'bodyweight-squat'],
    ['Bodyweight Squats & Hip Openers', 'bodyweight-squat'],
    ['Split Squat', 'split-squat'],
    ['Bulgarian Split Squat', 'split-squat'],
    ['Reverse Lunge', 'split-squat'],
    ['Glute Bridge', 'glute-bridge'],
    ['Barbell Back / Goblet Squat', 'barbell-back-squat'],
    ['Seated Hamstring & Quad Stretch', 'kneeling-posterior-hip-capsule-mobilization'],
  ] as const) {
    const res = resolveGymExerciseGuide(label);
    assert.equal(res.matched, true, `Expected exact catalog match for ${label}`);
    assert.equal(res.catalogItem?.id, expectedId, `Expected ${label} -> ${expectedId}`);
    assert.equal(res.hasVerifiedVideo, true, `Expected verified MP4 for ${label}`);
    assert.equal(res.videoUrl, `/api/gym-video?id=${expectedId}`);
  }

  const customUnknown = resolveGymExerciseGuide('Ultra Niche Custom Sled Drag XYZ');
  assert.equal(customUnknown.matched, false);
  assert.equal(customUnknown.hasVerifiedVideo, false);
  assert.equal(customUnknown.videoUrl, null);
  console.log('  Passed: Strict resolver guarantees exact activity-to-MP4 matching (zero wrong clips)');

  // 4. Split routine generation covers Cardio, HIIT, Strength & Knee injury filtering
  for (const split of ['CARDIO', 'PUSH', 'PULL', 'CORE', 'SHOULDERS', 'LEGS', 'ARMS', 'UPPER', 'LOWER', 'HIIT']) {
    const routine = buildDefaultRoutineForSplit(split);
    assert.ok(routine.length >= 5, `Expected >=5 exercises for split ${split}`);
    for (const ex of routine) {
      const g = resolveGymExerciseGuide(ex);
      assert.equal(g.hasVerifiedVideo, true, `Expected verified MP4 for ${split} exercise ${ex.name}`);
    }
  }
  const cardioSplit = buildDefaultRoutineForSplit('CARDIO');
  assert.equal(cardioSplit[0].catalogId, 'jumping-jacks');
  assert.equal(cardioSplit[0].trackingMode, 'time');

  const kneeSafeCardio = buildDefaultRoutineForSplit('CARDIO', { injury: 'knee' });
  assert.ok(!kneeSafeCardio.some((ex) => ex.catalogId === 'tuck-jump' || ex.catalogId === 'power-jump'));

  assert.equal(buildDefaultRoutineForSplit('REST').length, 0);

  // Strict split purity checks: Push must not leak Cardio; Core must have only Core; Shoulders must have only Shoulders
  const pushRoutine = buildDefaultRoutineForSplit('PUSH');
  assert.ok(!pushRoutine.some((e) => e.category === 'cardio'), 'PUSH routine must not contain cardio exercises');
  const coreRoutine = buildDefaultRoutineForSplit('CORE');
  assert.ok(coreRoutine.every((e) => e.category === 'core'), 'CORE routine must contain only core exercises');
  const shoulderRoutine = buildDefaultRoutineForSplit('SHOULDERS');
  assert.ok(shoulderRoutine.every((e) => e.category === 'shoulders'), 'SHOULDERS routine must contain only shoulder exercises');

  // AI Coach prompt & fallback plan strictly use allowed exercises per split + domain classifier routes gym split correctly
  assert.equal(classifyDomain('What workout split is scheduled today?', '/gym'), 'workout');
  for (const split of ['PUSH', 'PULL', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO', 'HIIT']) {
    const allowedIds = new Set(getAllowedCatalogItemsForSplit(split).map((c) => c.id));
    const aiPlan = generateFallbackWorkoutPlan(split);
    assert.ok(aiPlan.exercises.length >= 5, `Expected >=5 AI fallback exercises for ${split}`);
    for (const ex of aiPlan.exercises) {
      const cat = findExactCatalogExercise(ex.name);
      assert.ok(cat && allowedIds.has(cat.id), `AI plan exercise "${ex.name}" must belong strictly to split ${split}`);
    }
    const sampleProfile = { fitnessGoal: 'muscle_building', weight: 74, injury: 'none' };
    const deterministic1 = await getAiWorkoutPlan(split, sampleProfile);
    const deterministic2 = await getAiWorkoutPlan(split, sampleProfile);
    assert.deepStrictEqual(
      deterministic1,
      deterministic2,
      `AI Coach must return identical deterministic plans across repeated calls for ${split}`
    );
    const promptText = buildWorkoutPrompt(split);
    assert.ok(promptText.includes(`ALLOWED ${split} EXERCISES`), `Prompt must restrict AI to ${split} catalog`);
  }
  console.log('  Passed: Split purity, AI Coach prompt scoping, fallback exercises & Luna workout routing verified');

  // 5. Backend HTTP handlers serve manifest + HTTP 206 Range video/mp4 bytes for Jumping Jacks
  const mockManifest = await new Promise<{ status: number; body: string }>((resolve) => {
    const chunks: Buffer[] = [];
    const req = Readable.from([]) as unknown as IncomingMessage;
    req.method = 'GET';
    req.url = '/api/gym-videos';
    req.headers = { host: 'localhost' };
    const res = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      setHeader(k: string, v: string) {
        this.headers[k.toLowerCase()] = v;
      },
      end(data?: Buffer | string) {
        if (data) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
        resolve({ status: this.statusCode, body: Buffer.concat(chunks).toString('utf8') });
      },
    } as unknown as ServerResponse;
    handleGymVideosManifestRequest(req, res);
  });
  assert.equal(mockManifest.status, 200);
  const manifestJson = JSON.parse(mockManifest.body);
  assert.equal(manifestJson.count, Object.keys(ALL_BACKEND_VIDEOS).length);
  assert.equal(manifestJson.format, 'video/mp4');

  const mockVideo = await new Promise<{ status: number; headers: Record<string, string>; bytes: number }>((resolve) => {
    const chunks: Buffer[] = [];
    const req = Readable.from([]) as unknown as IncomingMessage;
    req.method = 'GET';
    req.url = '/api/gym-video?id=jumping-jacks';
    req.headers = { host: 'localhost', range: 'bytes=0-1023' };
    const res = {
      statusCode: 200,
      headersSent: false,
      headers: {} as Record<string, string>,
      setHeader(k: string, v: string) {
        this.headers[k.toLowerCase()] = v;
      },
      write(chunk: Buffer | string) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        return true;
      },
      end(data?: Buffer | string) {
        if (data) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
        resolve({
          status: this.statusCode,
          headers: this.headers,
          bytes: Buffer.concat(chunks).length,
        });
      },
      on() {
        return this;
      },
      once() {
        return this;
      },
      emit() {
        return false;
      },
    } as unknown as ServerResponse;
    void handleGymVideoRequest(req, res);
  });
  assert.equal(mockVideo.status, 206);
  assert.equal(mockVideo.headers['content-type'], 'video/mp4');
  assert.equal(mockVideo.headers['accept-ranges'], 'bytes');
  assert.equal(mockVideo.bytes, 1024);
  console.log('  Passed: Backend /api/gym-videos manifest & /api/gym-video HTTP 206 Range MP4 stream verified');

  console.log('\nALL GYM VIDEO & TRAINING GUIDE CHECKS PASSED!');
}

runTests().catch((err) => {
  console.error('Gym video test suite failed:', err);
  process.exit(1);
});

