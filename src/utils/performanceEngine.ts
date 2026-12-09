/**
 * LifeOS Adaptive Performance Engine
 * Queries native Android Build/ActivityManager hardware details on APK (exact phone model, RAM, CPU cores, StatFs storage),
 * with accurate Web Client-Hints & WebGL fallback on browsers.
 */

import { useState, useEffect } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';

interface DeviceHardwareInfo {
  model: string;
  manufacturer: string;
  deviceName: string;
  androidVersion: string;
  totalRamBytes: number;
  totalRamGb: number;
  cores: number;
  storageFreeBytes: number;
  storageTotalBytes: number;
  availRamBytes?: number;
  availRamMb?: number;
  isLowRamDevice?: boolean;
  lowMemory?: boolean;
  memoryClassMb?: number;
  socModel?: string;
  refreshRateHz?: number;
}

interface LiveMemoryState {
  availRamBytes: number;
  availRamMb: number;
  lowMemory: boolean;
  isLowRamDevice: boolean;
}

const DeviceHardware = registerPlugin<{
  getHardwareInfo(): Promise<DeviceHardwareInfo>;
  getLiveMemoryState(): Promise<LiveMemoryState>;
}>('DeviceHardware');

export type DeviceTier = 1 | 2 | 3;

export interface PerformanceBudget {
  enableIdlePrefetch: boolean;
  idlePrefetchRouteLimit: number;
  motionMode: 'user' | 'always';
  enableChartAnimation: boolean;
  enableAmbientMarquee: boolean;
  initialListWindow: number;
  localCacheDebounceMs: number;
  allowRichShadows: boolean;
  progressiveHydration: boolean;
}

export function computeBudget(tier: DeviceTier, lowMemoryPressure = false): PerformanceBudget {
  const effectiveTier: DeviceTier = lowMemoryPressure ? 3 : tier;
  if (effectiveTier === 3) {
    return {
      enableIdlePrefetch: false,
      idlePrefetchRouteLimit: 0,
      motionMode: 'always',
      enableChartAnimation: false,
      enableAmbientMarquee: false,
      initialListWindow: 12,
      localCacheDebounceMs: 1500,
      allowRichShadows: false,
      progressiveHydration: true,
    };
  }
  if (effectiveTier === 2) {
    return {
      enableIdlePrefetch: true,
      idlePrefetchRouteLimit: 2,
      motionMode: 'user',
      enableChartAnimation: false,
      enableAmbientMarquee: true,
      initialListWindow: 20,
      localCacheDebounceMs: 1000,
      allowRichShadows: false,
      progressiveHydration: true,
    };
  }
  return {
    enableIdlePrefetch: true,
    idlePrefetchRouteLimit: 5,
    motionMode: 'user',
    enableChartAnimation: true,
    enableAmbientMarquee: true,
    initialListWindow: 30,
    localCacheDebounceMs: 650,
    allowRichShadows: true,
    progressiveHydration: false,
  };
}

export interface PerformanceMetrics {
  tier: DeviceTier;
  deviceModel: string;
  modelNumber: string;
  isExactHardware: boolean;
  ramGb: number;
  ramDisplay: string;
  availRamMb: number | null;
  isLowRamDevice: boolean;
  lowMemoryPressure: boolean;
  cores: number;
  gpuRenderer: string;
  cleanGpu: string;
  socModel: string;
  refreshRateHz: number;
  storageQuotaMb: number | null;
  storageUsedMb: number | null;
  storageFreeMb: number | null;
  storageFreeDisplay: string;
  isLowStorage: boolean;
  userOverride: DeviceTier | 'auto';
  isLowPower: boolean;
  canBlur: boolean;
  isLowEnd: boolean;
  budget: PerformanceBudget;
}

let cachedMetrics: PerformanceMetrics | null = null;
const listeners = new Set<(metrics: PerformanceMetrics) => void>();

export function cleanGpuName(raw: string): string {
  if (!raw || raw === 'unknown' || raw === 'generic webgl') return 'Integrated GPU';

  // Mobile Adreno / Mali / Immortalis / Apple dedicated fast-paths
  const adrenoMatch = raw.match(/adreno(?:\s*\(tm\))?\s*(\d{3,4}[a-z]*)/i);
  if (adrenoMatch) return `Adreno ${adrenoMatch[1].toUpperCase()}`;

  const immortalisMatch = raw.match(/immortalis[- ]?g?\d+[a-z0-9]*/i);
  if (immortalisMatch) return immortalisMatch[0].replace(/\s+/g, '-').replace(/^immortalis/i, 'Immortalis');

  const maliMatch = raw.match(/mali[- ]?([gt]?\d+[a-z0-9]*)/i);
  if (maliMatch) return `Mali-${maliMatch[1].toUpperCase()}`;

  if (/apple/i.test(raw)) return 'Apple GPU';

  // Clean ANGLE wrappers safely (preserving inner parentheses like "Intel(R)")
  let clean = raw.trim();
  const angleWrapper = clean.match(/^\s*ANGLE\s*\((.+)\)\s*$/i);
  if (angleWrapper && angleWrapper[1]) {
    const commaParts = angleWrapper[1].split(',');
    if (commaParts.length >= 2) {
      clean = commaParts.slice(1).join(' ').trim();
    }
  }

  clean = clean
    .replace(/\(\s*r\s*\)|\(\s*tm\s*\)|\(\s*c\s*\)/gi, '')
    .replace(/\(0x[0-9a-f]+\)/gi, '')
    .replace(/\b(?:direct3d\d*|d3d\d+|opengl(?:\s*es)?[\s\d.]*|vulkan[\s\d.]*|vs_\d+_\d+|ps_\d+_\d+)\b.*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return clean.length > 2 ? clean : 'Standard GPU';
}

function getInitialDeviceModelFallback(): { deviceModel: string; modelNumber: string } {
  if (typeof navigator === 'undefined') {
    return { deviceModel: 'Mobile Device', modelNumber: '' };
  }
  const ua = navigator.userAgent || '';

  // Parse explicit Android Build model token if exposed in UA (ignore Chrome UA-reduction generic "K")
  const androidMatch = ua.match(/Android\s+[^;)]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
  if (androidMatch && androidMatch[1]) {
    const token = androidMatch[1].trim();
    if (token && token.toUpperCase() !== 'K' && token.toLowerCase() !== 'wv') {
      return { deviceModel: token, modelNumber: token };
    }
    return { deviceModel: 'Android Device', modelNumber: '' };
  }

  if (/iphone/i.test(ua)) return { deviceModel: 'Apple iPhone', modelNumber: 'iPhone' };
  if (/ipad/i.test(ua)) return { deviceModel: 'Apple iPad', modelNumber: 'iPad' };
  if (/windows/i.test(ua)) return { deviceModel: 'Windows Desktop', modelNumber: '' };
  if (/macintosh|mac os/i.test(ua)) return { deviceModel: 'macOS', modelNumber: '' };
  if (/linux/i.test(ua)) return { deviceModel: 'Linux Device', modelNumber: '' };

  return { deviceModel: 'Web Device', modelNumber: '' };
}

function computeTierFromSpecs(
  ramGb: number,
  cores: number,
  gpuLower: string,
  userOverride: DeviceTier | 'auto'
): DeviceTier {
  if (userOverride !== 'auto') return userOverride;

  const isBudgetGpu =
    gpuLower.includes('mali-4') ||
    gpuLower.includes('mali-t') ||
    gpuLower.includes('mali-g51') ||
    gpuLower.includes('mali-g52') ||
    gpuLower.includes('mali-g57') ||
    gpuLower.includes('adreno 5') ||
    gpuLower.includes('adreno 610') ||
    gpuLower.includes('adreno 612') ||
    gpuLower.includes('adreno 613') ||
    gpuLower.includes('adreno 616') ||
    gpuLower.includes('adreno 618') ||
    gpuLower.includes('adreno 619');

  const isFlagshipGpu =
    gpuLower.includes('apple') ||
    gpuLower.includes('adreno 7') ||
    gpuLower.includes('adreno 8') ||
    gpuLower.includes('mali-g710') ||
    gpuLower.includes('mali-g715') ||
    gpuLower.includes('mali-g720') ||
    gpuLower.includes('immortalis') ||
    gpuLower.includes('nvidia') ||
    gpuLower.includes('radeon') ||
    gpuLower.includes('geforce') ||
    gpuLower.includes('rtx');

  if (ramGb <= 3 || cores <= 4 || (isBudgetGpu && ramGb <= 4)) {
    return 3;
  }
  if ((ramGb >= 8 && cores >= 8) || (isFlagshipGpu && ramGb >= 6)) {
    return 1;
  }
  return 2;
}

function readCachedGpuRenderer(): string {
  try {
    return localStorage.getItem('lifeos_cached_gpu') || 'GPU Pending';
  } catch {
    return 'GPU Pending';
  }
}

function getGpuRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return 'Unknown';
    const debugInfo = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return 'Generic WebGL';
    const name = (gl as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'Generic WebGL';
    try {
      localStorage.setItem('lifeos_cached_gpu', name);
    } catch {}
    return name;
  } catch {
    return 'Unknown';
  }
}

export function getDeviceTierOverride(): DeviceTier | 'auto' {
  // System-managed: clear any stale manual override so tier always matches real device capability
  try {
    if (localStorage.getItem('lifeos_perf_tier') !== null) {
      localStorage.removeItem('lifeos_perf_tier');
    }
    const benchTier = sessionStorage.getItem('__lifeos_bench_tier');
    if (benchTier === '1' || benchTier === '2' || benchTier === '3') {
      return Number(benchTier) as DeviceTier;
    }
  } catch {}
  return 'auto';
}

export function detectDeviceTier(): PerformanceMetrics {
  if (cachedMetrics) return cachedMetrics;

  const isNative = Capacitor.isNativePlatform();
  const deviceMem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const rawRam = typeof deviceMem === 'number' && deviceMem > 0 ? deviceMem : 4;
  const cores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0
    ? navigator.hardwareConcurrency
    : 4;
  // Use cached GPU identifier synchronously; defer expensive WebGL context probe to idle
  const rawGpu = readCachedGpuRenderer();
  const gpuLower = rawGpu.toLowerCase();
  const cleanGpu = rawGpu === 'GPU Pending' ? 'Hardware GPU' : cleanGpuName(rawGpu);
  const fallbackModel = getInitialDeviceModelFallback();

  const userOverride = getDeviceTierOverride();
  const tier = computeTierFromSpecs(rawRam, cores, gpuLower, userOverride);

  // Browsers cap navigator.deviceMemory at 8GB by privacy spec; avoid fabricating "(16GB)" on web
  const ramDisplay = !isNative && rawRam >= 8 ? '8+ GB RAM' : `${rawRam} GB RAM`;

  const isMemoryConstrainedInit = Boolean(
    typeof window !== 'undefined' &&
      (window as unknown as { __lifeosLowMemPressure?: boolean }).__lifeosLowMemPressure
  );
  const initialTier: DeviceTier = isMemoryConstrainedInit ? 3 : tier;

  const metrics: PerformanceMetrics = {
    tier: initialTier,
    deviceModel: fallbackModel.deviceModel,
    modelNumber: fallbackModel.modelNumber,
    isExactHardware: false,
    ramGb: rawRam,
    ramDisplay,
    availRamMb: null,
    isLowRamDevice: rawRam <= 3,
    lowMemoryPressure: isMemoryConstrainedInit,
    cores,
    gpuRenderer: rawGpu,
    cleanGpu,
    socModel: '',
    refreshRateHz: 60,
    storageQuotaMb: null,
    storageUsedMb: null,
    storageFreeMb: null,
    storageFreeDisplay: 'Checking...',
    isLowStorage: false,
    userOverride,
    isLowPower: false,
    canBlur: false,
    isLowEnd: initialTier === 3,
    budget: computeBudget(initialTier, isMemoryConstrainedInit),
  };

  cachedMetrics = metrics;
  applyTierToDom(metrics);

  if (typeof window !== 'undefined' && !(window as unknown as { __lifeosMemListenerBound?: boolean }).__lifeosMemListenerBound) {
    (window as unknown as { __lifeosMemListenerBound?: boolean }).__lifeosMemListenerBound = true;
    window.addEventListener('lifeos-memory-pressure', (ev: Event) => {
      const detail = (ev as CustomEvent<{ low?: boolean; level?: number }>).detail;
      const isLow = Boolean(detail?.low ?? true);
      if (!isLow) return;
      (window as unknown as { __lifeosLowMemPressure?: boolean }).__lifeosLowMemPressure = true;
      const active = cachedMetrics ?? metrics;
      active.lowMemoryPressure = true;
      active.tier = 3;
      active.isLowEnd = true;
      active.budget = computeBudget(3, true);
      applyTierToDom(active);
      listeners.forEach((cb) => cb({ ...active }));
      window.dispatchEvent(new CustomEvent('lifeos-trim-caches', { detail: { reason: 'os-memory-pressure' } }));
    });
  }

  const scheduleDeferredProbes = () => {
    monitorBattery(metrics);
    probeNativeHardwareAndModel(metrics);
    if (!isNative && rawGpu === 'GPU Pending' && typeof window !== 'undefined') {
      let lastInteractionAt = 0;
      const markActive = () => {
        lastInteractionAt = Date.now();
      };
      window.addEventListener('scroll', markActive, { passive: true, capture: true });
      window.addEventListener('pointerdown', markActive, { passive: true, capture: true });
      window.addEventListener('touchmove', markActive, { passive: true, capture: true });

      const cleanupActivityListeners = () => {
        window.removeEventListener('scroll', markActive, true);
        window.removeEventListener('pointerdown', markActive, true);
        window.removeEventListener('touchmove', markActive, true);
      };

      const attemptGpuProbe = () => {
        const idleSinceInteraction = Date.now() - lastInteractionAt;
        if (lastInteractionAt > 0 && idleSinceInteraction < 1400) {
          setTimeout(() => scheduleIdleGpuProbe(), 1400 - idleSinceInteraction + 100);
          return;
        }
        cleanupActivityListeners();
        const detectedGpu = getGpuRenderer();
        metrics.gpuRenderer = detectedGpu;
        metrics.cleanGpu = cleanGpuName(detectedGpu);
        const nextTier = computeTierFromSpecs(metrics.ramGb, metrics.cores, detectedGpu.toLowerCase(), metrics.userOverride);
        metrics.tier = metrics.lowMemoryPressure ? 3 : nextTier;
        metrics.isLowEnd = metrics.tier === 3;
        metrics.budget = computeBudget(metrics.tier, metrics.lowMemoryPressure);
        applyTierToDom(metrics);
        listeners.forEach((cb) => cb({ ...metrics }));
      };

      const scheduleIdleGpuProbe = () => {
        if ('requestIdleCallback' in window) {
          (window as any).requestIdleCallback(attemptGpuProbe, { timeout: 3000 });
        } else {
          setTimeout(attemptGpuProbe, 120);
        }
      };

      // Defer WebGL context probe slightly more on devices where GPU cannot change CPU/RAM tier
      const initialDelay = rawRam >= 8 && cores >= 8 ? 5500 : 3200;
      setTimeout(scheduleIdleGpuProbe, initialDelay);
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (window as any).requestIdleCallback(scheduleDeferredProbes, { timeout: 2200 });
  } else {
    setTimeout(scheduleDeferredProbes, 1200);
  }

  return metrics;
}

function applyTierToDom(metrics: PerformanceMetrics) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const cl = root.classList;
  const desired = new Set<string>([`tier-${metrics.tier}`]);
  if (metrics.tier === 3) desired.add('perf-lite');
  if (metrics.isLowPower) desired.add('perf-low-power');
  if (metrics.isLowStorage) desired.add('perf-low-storage');

  const managed = ['tier-1', 'tier-2', 'tier-3', 'perf-low-power', 'perf-low-storage', 'perf-lite'];
  for (const cls of managed) {
    const shouldHave = desired.has(cls);
    const has = cl.contains(cls);
    if (shouldHave && !has) cl.add(cls);
    else if (!shouldHave && has) cl.remove(cls);
  }
}

async function probeNativeHardwareAndModel(currentMetrics: PerformanceMetrics) {
  // 1. On Capacitor Android APK, read exact physical hardware specs from native Build + ActivityManager + StatFs
  if (Capacitor.isNativePlatform()) {
    try {
      const hw = await DeviceHardware.getHardwareInfo();
      if (hw) {
        if (hw.deviceName) currentMetrics.deviceModel = hw.deviceName;
        if (hw.model) currentMetrics.modelNumber = hw.model;
        if (hw.totalRamGb > 0) {
          currentMetrics.ramGb = hw.totalRamGb;
          currentMetrics.ramDisplay = `${hw.totalRamGb} GB RAM`;
        }
        if (hw.cores > 0) {
          currentMetrics.cores = hw.cores;
        }
        if (hw.storageFreeBytes > 0) {
          const freeMb = Math.round(hw.storageFreeBytes / (1024 * 1024));
          currentMetrics.storageFreeMb = freeMb;
          currentMetrics.storageFreeDisplay =
            freeMb >= 1024 ? `${(freeMb / 1024).toFixed(1)} GB free` : `${freeMb} MB free`;
          currentMetrics.isLowStorage = freeMb < 500;
        }
        if (hw.availRamMb && hw.availRamMb > 0) {
          currentMetrics.availRamMb = hw.availRamMb;
        }
        if (typeof hw.isLowRamDevice === 'boolean') {
          currentMetrics.isLowRamDevice = hw.isLowRamDevice;
        }
        if (hw.socModel && hw.socModel.trim()) {
          currentMetrics.socModel = hw.socModel.trim();
          currentMetrics.gpuRenderer = hw.socModel.trim();
          currentMetrics.cleanGpu = cleanGpuName(hw.socModel.trim());
        }
        if (hw.refreshRateHz && hw.refreshRateHz > 0) {
          currentMetrics.refreshRateHz = hw.refreshRateHz;
        }
        const liveMemLow = Boolean(
          hw.lowMemory ||
            hw.isLowRamDevice ||
            (hw.availRamMb !== undefined && hw.availRamMb > 0 && hw.availRamMb < 450)
        );
        if (liveMemLow) {
          currentMetrics.lowMemoryPressure = true;
        }
        currentMetrics.isExactHardware = true;

        const nextTier = computeTierFromSpecs(
          currentMetrics.ramGb,
          currentMetrics.cores,
          currentMetrics.gpuRenderer.toLowerCase(),
          currentMetrics.userOverride
        );
        currentMetrics.tier = currentMetrics.lowMemoryPressure
          ? 3
          : currentMetrics.isLowStorage && currentMetrics.userOverride === 'auto' && nextTier === 1
          ? 2
          : nextTier;
        currentMetrics.isLowEnd = currentMetrics.tier === 3;
        currentMetrics.budget = computeBudget(currentMetrics.tier, currentMetrics.lowMemoryPressure);

        applyTierToDom(currentMetrics);
        listeners.forEach((cb) => cb({ ...currentMetrics }));
        if (liveMemLow && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('lifeos-trim-caches', { detail: { reason: 'native-low-ram' } }));
        }
        return;
      }
    } catch {
      // Fall through cleanly to browser storage & Client Hints
    }
  }

  // 2. Web / Browser Client Hints for accurate Android/Chrome model (when UA is frozen/reduced)
  try {
    const uaData = (navigator as unknown as {
      userAgentData?: {
        getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string; platform?: string }>;
      };
    }).userAgentData;
    if (uaData?.getHighEntropyValues) {
      const hv = await uaData.getHighEntropyValues(['model', 'platform']);
      if (hv?.model && hv.model.trim()) {
        currentMetrics.deviceModel = hv.model.trim();
        currentMetrics.modelNumber = hv.model.trim();
        currentMetrics.isExactHardware = true;
        listeners.forEach((cb) => cb({ ...currentMetrics }));
      }
    }
  } catch {}

  await probeDeviceStorage(currentMetrics);
}

async function probeDeviceStorage(currentMetrics: PerformanceMetrics) {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
      const estimate = await navigator.storage.estimate();
      const quotaBytes = estimate.quota || 0;
      const usageBytes = estimate.usage || 0;
      if (quotaBytes > 0) {
        const quotaMb = Math.round(quotaBytes / (1024 * 1024));
        const usedMb = Math.round(usageBytes / (1024 * 1024));
        const freeMb = Math.max(0, quotaMb - usedMb);
        const freeDisplay = freeMb >= 1024 ? `${(freeMb / 1024).toFixed(1)} GB free` : `${freeMb} MB free`;
        const usageRatio = usageBytes / quotaBytes;
        const lowStorage = freeMb < 250 || usageRatio > 0.88;

        currentMetrics.storageQuotaMb = quotaMb;
        currentMetrics.storageUsedMb = usedMb;
        currentMetrics.storageFreeMb = freeMb;
        currentMetrics.storageFreeDisplay = freeDisplay;
        currentMetrics.isLowStorage = lowStorage;

        // If device is under storage pressure in auto mode, step down Tier 1 -> Tier 2 to prevent disk I/O stalls
        if (lowStorage && currentMetrics.userOverride === 'auto' && currentMetrics.tier === 1) {
          currentMetrics.tier = 2;
          currentMetrics.canBlur = false;
        }

        applyTierToDom(currentMetrics);
        listeners.forEach((cb) => cb({ ...currentMetrics }));
        return;
      }
    }
  } catch {}
  currentMetrics.storageFreeDisplay = 'Standard Storage';
}

export function shouldTrimCaches(): boolean {
  const m = cachedMetrics ?? detectDeviceTier();
  return m.isLowStorage || m.tier === 3 || m.isLowPower;
}

async function monitorBattery(currentMetrics: PerformanceMetrics) {
  try {
    if ('getBattery' in navigator) {
      const battery = await (navigator as unknown as { getBattery: () => Promise<{ level: number; charging: boolean; addEventListener: (type: string, fn: () => void) => void }> }).getBattery();
      const updateBattery = () => {
        const isLow = !battery.charging && battery.level <= 0.20;
        if (currentMetrics.isLowPower !== isLow) {
          currentMetrics.isLowPower = isLow;
          if (isLow && currentMetrics.tier < 3) {
            // Drop down one tier when battery is under 20% to preserve smoothness
            currentMetrics.tier = Math.min(3, currentMetrics.tier + 1) as DeviceTier;
          }
          applyTierToDom(currentMetrics);
          listeners.forEach((cb) => cb(currentMetrics));
        }
      };

      battery.addEventListener('levelchange', updateBattery);
      battery.addEventListener('chargingchange', updateBattery);
      updateBattery();
    }
  } catch {}
}

export function subscribeToPerformanceMetrics(callback: (metrics: PerformanceMetrics) => void): () => void {
  listeners.add(callback);
  if (cachedMetrics) callback(cachedMetrics);
  return () => listeners.delete(callback);
}

export function setDeviceTierOverride(_tier: DeviceTier | 'auto') {
  // Manual overrides are disabled: tier is strictly auto-selected from device capability.
  try {
    localStorage.removeItem('lifeos_perf_tier');
    cachedMetrics = null;
    detectDeviceTier();
  } catch {}
}

/**
 * Returns true if the device is currently operating at Tier 1 (Flagship).
 * Used to gate intense visual effects, specular shaders, and complex blur layers.
 */
export function getPerformanceBudget(): PerformanceBudget {
  return (cachedMetrics ?? detectDeviceTier()).budget;
}

export function isTopTier(): boolean {
  return (cachedMetrics ?? detectDeviceTier()).tier === 1;
}

/**
 * React hook to reactively consume hardware performance tier in components.
 */
export function useDeviceTier(): PerformanceMetrics {
  const [metrics, setMetrics] = useState<PerformanceMetrics>(() => cachedMetrics ?? detectDeviceTier());

  useEffect(() => {
    return subscribeToPerformanceMetrics(setMetrics);
  }, []);

  return metrics;
}
