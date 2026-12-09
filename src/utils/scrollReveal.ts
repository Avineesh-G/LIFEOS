/**
 * LifeOS — Bidirectional 120 FPS Scroll Reveal Engine
 * Uses a single shared IntersectionObserver + batched DOM read/write passes to reveal cards
 * symmetrically when scrolling down (bottom-to-up) and back up (top-to-down),
 * strictly animating GPU `transform` and `opacity` with zero MutationObserver overhead.
 */

const REVEAL_SELECTOR = [
  '.glass-hero',
  '.glass-card',
  '.droplet-card',
  '.glass-row',
  '.liquid-glass',
  '.glow-card',
  '.card-tonal',
  '.lifeos-window-row',
  '.glass-tile',
].join(', ');

const SKIP_ANCESTOR_SELECTOR = [
  '[data-no-reveal]',
  'header',
  'nav',
  '[role="dialog"]',
  '.glass-nav',
  '.floating-shell',
  '.horizontal-scroll',
  '.overflow-x-auto',
  '.snap-x',
].join(', ');

const activeScanners = new Set<() => void>();
let rafScheduled = false;

/** Coalesced scan request across routes, lazy Suspense boundaries, tabs, and infinite lists. */
export function refreshScrollReveal(): void {
  if (typeof window === 'undefined' || rafScheduled) return;
  rafScheduled = true;
  window.requestAnimationFrame(() => {
    rafScheduled = false;
    activeScanners.forEach((scan) => {
      try {
        scan();
      } catch {}
    });
  });
}

function isNestedUnderRevealAncestor(
  el: HTMLElement,
  rootContainer: HTMLElement,
  selectedSet: Set<HTMLElement>
): boolean {
  let cur = el.parentElement;
  while (cur && cur !== rootContainer) {
    if (selectedSet.has(cur) || (cur.hasAttribute('data-reveal') && !cur.classList.contains('glass-row'))) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

/**
 * Attach bidirectional scroll reveal observer to an interface container.
 * Pass `scrollRoot` for inner overflow containers (like `/ai` message stream),
 * or omit it for standard `window`-scrolled routes inside `Layout`.
 */
export function attachScrollReveal(
  containerEl: HTMLElement | null,
  scrollRoot?: HTMLElement | null
): () => void {
  if (!containerEl || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return () => {};
  }

  const observedSet = new WeakSet<HTMLElement>();
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const observer = new IntersectionObserver(
    (entries) => {
      const fallbackTop = 0;
      const fallbackBottom = window.innerHeight || 800;

      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          if (el.dataset.reveal !== 'visible') {
            el.dataset.reveal = 'visible';
          }
          continue;
        }

        const rootTop = entry.rootBounds ? entry.rootBounds.top : fallbackTop;
        const rootBottom = entry.rootBounds ? entry.rootBounds.bottom : fallbackBottom;

        // Only arm above/below once the entire card exits viewport boundaries cleanly
        if (entry.boundingClientRect.bottom <= rootTop + 2) {
          el.dataset.reveal = 'above';
        } else if (entry.boundingClientRect.top >= rootBottom - 2) {
          el.dataset.reveal = 'below';
        }
      }
    },
    {
      root: scrollRoot || null,
      threshold: [0, 0.02],
      rootMargin: '0px',
    }
  );

  const scan = () => {
    const rawMatches = Array.from(containerEl.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
    if (rawMatches.length === 0) return;

    // 1. Structural filter phase (no layout reads)
    const preFiltered: HTMLElement[] = [];
    const candidateSet = new Set<HTMLElement>();

    for (const el of rawMatches) {
      if (observedSet.has(el)) {
        candidateSet.add(el);
        continue;
      }
      if (el.closest(SKIP_ANCESTOR_SELECTOR)) continue;
      // Let individual windowed rows inside a GroupedList animate independently
      if (el.classList.contains('glass-row') && el.querySelector('.lifeos-window-row')) {
        continue;
      }
      preFiltered.push(el);
      candidateSet.add(el);
    }

    const leafCandidates = preFiltered.filter(
      (el) => !isNestedUnderRevealAncestor(el, containerEl, candidateSet)
    );
    if (leafCandidates.length === 0) return;

    // 2. Batched geometry read phase (single layout read, zero interleaved writes)
    const rootRect = scrollRoot ? scrollRoot.getBoundingClientRect() : null;
    const vpTop = rootRect ? rootRect.top : 0;
    const vpBottom = rootRect ? rootRect.bottom : window.innerHeight || 800;

    const measured = leafCandidates.map((el) => ({
      el,
      rect: el.getBoundingClientRect(),
      isTile: el.classList.contains('glass-tile') || el.classList.contains('droplet-tile'),
    }));

    // 3. Batched DOM write + observer attach phase
    for (const { el, rect, isTile } of measured) {
      if (rect.width === 0 && rect.height === 0) continue;
      // Skip compact icon buttons styled with glass-tile
      if (isTile && rect.height < 64 && rect.width < 120) continue;

      if (rect.bottom <= vpTop + 2) {
        el.dataset.reveal = 'above';
      } else if (rect.top >= vpBottom - 2) {
        el.dataset.reveal = 'below';
      } else {
        el.dataset.reveal = 'visible';
      }

      observedSet.add(el);
      observer.observe(el);
    }
  };

  const onInteractiveClick = () => {
    if (fallbackTimer) clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(() => {
      refreshScrollReveal();
    }, 55);
  };

  activeScanners.add(scan);
  containerEl.addEventListener('click', onInteractiveClick, { passive: true });
  scan();

  return () => {
    activeScanners.delete(scan);
    containerEl.removeEventListener('click', onInteractiveClick);
    if (fallbackTimer) clearTimeout(fallbackTimer);
    observer.disconnect();
  };
}

