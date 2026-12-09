import { useState, useEffect, useRef, useMemo } from 'react';
import { usePerformanceBudget } from './usePerformanceBudget';
import { refreshScrollReveal } from '../utils/scrollReveal';

/**
 * Hardware-governed progressive list windowing:
 * Caps initial DOM node mount (30 Tier 1 / 20 Tier 2 / 12 Tier 3) and expands in +15
 * batches via an IntersectionObserver sentinel as the user scrolls.
 */
export function useWindowedList<T>(items: readonly T[], resetKey?: string | number) {
  const { initialListWindow } = usePerformanceBudget();
  const [limit, setLimit] = useState<number>(initialListWindow);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLimit(initialListWindow);
  }, [initialListWindow, resetKey]);

  const totalCount = items.length;
  const effectiveLimit = Math.min(limit, totalCount);
  const hasMore = effectiveLimit < totalCount;

  const visibleItems = useMemo(
    () => (hasMore ? items.slice(0, effectiveLimit) : (items as T[])),
    [items, effectiveLimit, hasMore]
  );

  useEffect(() => {
    refreshScrollReveal();
  }, [effectiveLimit, totalCount]);

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLimit((prev) => Math.min(totalCount, prev + 15));
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, totalCount]);

  return {
    visibleItems,
    hasMore,
    sentinelRef,
    remainingCount: Math.max(0, totalCount - effectiveLimit),
    showMore: () => setLimit((prev) => Math.min(totalCount, prev + 15)),
  };
}

export default useWindowedList;

