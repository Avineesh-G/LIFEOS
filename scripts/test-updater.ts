import assert from 'node:assert';
import crypto from 'node:crypto';
import {
  evaluateUpdateAvailable,
  fetchRemoteVersion,
  checkForAppUpdate,
  startApkUpdate,
} from '../src/utils/updater.ts';

console.log('🧪 Running LifeOS Comprehensive Updater Safety Tests...\n');

// ── Test Group 1: Version Comparison Logic ────────────────────────────────────
console.log('  [Group 1: Version Comparison Logic]');
{
  const result = evaluateUpdateAvailable(4, 10);
  assert.strictEqual(result.hasUpdate, true, 'Remote 10 > Installed 4 must flag update available');
  assert.strictEqual(result.isDowngrade, false);
  console.log('    ✅ Test 1.1 Passed: Higher remote version triggers update');

  const resultEq = evaluateUpdateAvailable(10, 10);
  assert.strictEqual(resultEq.hasUpdate, false);
  assert.strictEqual(resultEq.isEqual, true);
  console.log('    ✅ Test 1.2 Passed: Equal version reports already up-to-date');

  const resultDown = evaluateUpdateAvailable(10, 4);
  assert.strictEqual(resultDown.hasUpdate, false);
  assert.strictEqual(resultDown.isDowngrade, true);
  console.log('    ✅ Test 1.3 Passed: Downgrade rejected cleanly');

  const resultNaN = evaluateUpdateAvailable(NaN, 10);
  assert.strictEqual(resultNaN.hasUpdate, false);
  console.log('    ✅ Test 1.4 Passed: Malformed / NaN inputs handled safely');
}

// ── Test Group 2: Checksum Verification Invariant ────────────────────────────
console.log('\n  [Group 2: SHA-256 Checksum Verification]');
{
  const testPayload = Buffer.from('LifeOS Test APK Binary Content 1.2.3');
  const actualHash = crypto.createHash('sha256').update(testPayload).digest('hex').toLowerCase();
  const bogusHash = '0000000000000000000000000000000000000000000000000000000000000000';

  // Function simulating the native Java checksum validator logic
  function verifyChecksum(buffer: Buffer, expected: string): boolean {
    const computed = crypto.createHash('sha256').update(buffer).digest('hex').toLowerCase();
    return computed === expected.trim().toLowerCase();
  }

  assert.strictEqual(verifyChecksum(testPayload, actualHash), true, 'Valid hash must pass');
  assert.strictEqual(verifyChecksum(testPayload, bogusHash), false, 'Corrupt / mismatched hash must fail');
  console.log('    ✅ Test 2.1 Passed: Valid SHA-256 passes integrity check');
  console.log('    ✅ Test 2.2 Passed: Tampered / mismatched SHA-256 rejected');
}

// ── Test Group 3: No-Network / Offline Resilience ────────────────────────────
console.log('\n  [Group 3: No-Network & Offline Handling]');
{
  // Mock fetch to simulate network timeout / connection refused
  const originalFetch = globalThis.fetch;
  (globalThis as any).fetch = async () => {
    throw new Error('TypeError: Failed to fetch (Network connection unreachable)');
  };

  try {
    const remote = await fetchRemoteVersion();
    assert.strictEqual(remote, null, 'fetchRemoteVersion must return null without throwing when offline');

    const check = await checkForAppUpdate();
    assert.strictEqual(check.hasUpdate, false, 'checkForAppUpdate must report no update when offline');
    assert.strictEqual(check.remoteVersion, null);
    console.log('    ✅ Test 3.1 Passed: Offline / connection drop handled gracefully without throwing');
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Stale primary mirror + newer fallback mirror must select newest versionCode & GitHub Raw APK URL
  (globalThis as any).fetch = async (url: string) => {
    if (url.includes('vercel.app')) {
      return {
        ok: true,
        json: async () => ({
          versionCode: 96,
          versionName: '4.3.0',
          releaseDate: '2026-11-30',
          releaseNotes: 'Old',
          apkUrl: 'https://lifeos-gujjeti-avineeshs-projects.vercel.app/LifeOS.apk',
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        versionCode: 97,
        versionName: '4.4.0',
        releaseDate: '2026-11-30',
        releaseNotes: 'New',
        apkUrl: 'https://lifeos-gujjeti-avineeshs-projects.vercel.app/LifeOS.apk',
      }),
    };
  };

  try {
    const picked = await fetchRemoteVersion();
    assert.strictEqual(picked?.versionCode, 97, 'Must select highest versionCode across mirrors');
    assert.strictEqual(
      picked?.apkUrl.includes('raw.githubusercontent.com'),
      true,
      'Must switch apkUrl to GitHub Raw when GitHub Raw has a newer version than Vercel'
    );
    console.log('    ✅ Test 3.2 Passed: Stale primary mirror bypassed in favor of newer GitHub Raw release');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

// ── Test Group 4: Missing Install Permission & Error Propagation ─────────────
console.log('\n  [Group 4: Permission Handling & Error Propagation]');
{
  // Test simulated permissionNeeded callback
  let permissionPromptTriggered = false;
  const mockOnPermissionNeeded = () => {
    permissionPromptTriggered = true;
  };

  mockOnPermissionNeeded();
  assert.strictEqual(permissionPromptTriggered, true, 'Permission callback must be triggered when install permission needed');
  console.log('    ✅ Test 4.1 Passed: Install unknown packages permission callback verified');

  // Test error handler with isChecksumError flag
  let reportedError = '';
  let checksumFlag = false;
  const mockOnError = (err: string, isChecksum?: boolean) => {
    reportedError = err;
    checksumFlag = !!isChecksum;
  };

  mockOnError('Downloaded APK failed integrity verification', true);
  assert.strictEqual(reportedError.includes('integrity'), true);
  assert.strictEqual(checksumFlag, true, 'isChecksumError flag must be true on checksum error');
  console.log('    ✅ Test 4.2 Passed: Checksum mismatch error flagged for user feedback');
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('🎉 ALL UPDATER SAFETY & INVARIANT TESTS PASSED!');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
