const GYM_VIDEO_CACHE_NAME = 'lifeos-gym-video-cache-v1';
const MAX_CACHED_VIDEOS = 20;

export interface CachedVideoResolution {
  src: string;
  objectUrl: string | null;
  fromCache: boolean;
}

function isCacheApiAvailable(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

export async function isVideoCached(url: string): Promise<boolean> {
  if (!isCacheApiAvailable() || !url) return false;
  try {
    const cache = await caches.open(GYM_VIDEO_CACHE_NAME);
    const hit = await cache.match(url);
    return Boolean(hit);
  } catch {
    return false;
  }
}

export async function resolveCachedOrStreamUrl(url: string): Promise<CachedVideoResolution> {
  if (!url) {
    return { src: '', objectUrl: null, fromCache: false };
  }
  if (!isCacheApiAvailable()) {
    return { src: url, objectUrl: null, fromCache: false };
  }

  try {
    const cache = await caches.open(GYM_VIDEO_CACHE_NAME);
    const hit = await cache.match(url);
    if (hit) {
      const blob = await hit.blob();
      if (blob.size > 0 && (blob.type.startsWith('video/') || blob.type === '')) {
        const objectUrl = URL.createObjectURL(
          blob.type ? blob : new Blob([blob], { type: 'video/mp4' })
        );
        return { src: objectUrl, objectUrl, fromCache: true };
      }
    }
  } catch {
    // Fall back to direct streaming if CacheStorage is blocked or full
  }

  return { src: url, objectUrl: null, fromCache: false };
}

export function warmCacheVideoInBackground(url: string): void {
  if (!isCacheApiAvailable() || !url) return;

  const run = async () => {
    try {
      const cache = await caches.open(GYM_VIDEO_CACHE_NAME);
      const existing = await cache.match(url);
      if (existing) return;

      const res = await fetch(url);
      if (!res.ok || res.status !== 200) return;

      const ctype = res.headers.get('content-type') || '';
      if (!ctype.startsWith('video/')) return;

      const keys = await cache.keys();
      if (keys.length >= MAX_CACHED_VIDEOS) {
        const evictCount = keys.length - MAX_CACHED_VIDEOS + 1;
        for (let i = 0; i < evictCount; i++) {
          await cache.delete(keys[i]);
        }
      }

      await cache.put(url, res);
    } catch {
      // Non-critical offline prewarm; ignore silently
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
      () => {
        void run();
      },
      { timeout: 2500 }
    );
  } else {
    setTimeout(() => {
      void run();
    }, 300);
  }
}

export function releaseVideoElement(
  videoEl: HTMLVideoElement | null,
  objectUrl?: string | null
): void {
  if (videoEl) {
    try {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
    } catch {
      // Ignore cleanup issues on unmounted elements
    }
  }
  if (objectUrl) {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Ignore revoke errors
    }
  }
}

