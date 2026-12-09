import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Quotes, X } from '../../ui/tokens/icons';
import { triggerHaptic } from '../../utils/haptics';
import { registerDismissible } from '../../utils/backNavigation';
import { usePerformanceBudget } from '../../hooks/usePerformanceBudget';
import type { QuoteItem } from '../../data/quotes';

interface HomeStreakQuotesCardProps {}

const FALLBACK_QUOTE: QuoteItem = {
  id: 0,
  quote: 'Small disciplined actions compounded daily build an extraordinary life.',
  author: 'LifeOS',
  category: 'life',
};

const CATEGORY_LABELS: Record<QuoteItem['category'], string> = {
  study: 'Study',
  character: 'Character',
  money: 'Money',
  life: 'Life',
  social: 'Social',
  communication: 'Communication',
};

let cachedQuotesStream: QuoteItem[] | null = null;

if (typeof window !== 'undefined' && !(window as unknown as { __lifeosQuotesEvictBound?: boolean }).__lifeosQuotesEvictBound) {
  (window as unknown as { __lifeosQuotesEvictBound?: boolean }).__lifeosQuotesEvictBound = true;
  const evict = () => {
    cachedQuotesStream = null;
  };
  window.addEventListener('lifeos-trim-caches', evict);
  window.addEventListener('lifeos-memory-pressure', evict);
}

const HomeStreakQuotesCard = React.memo(function HomeStreakQuotesCard(_props: HomeStreakQuotesCardProps = {}) {
  const budget = usePerformanceBudget();
  const [quotes, setQuotes] = useState<QuoteItem[]>(() => cachedQuotesStream || [FALLBACK_QUOTE]);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<QuoteItem | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);

  // Lazy-load the quotes dataset asynchronously after first paint so Home cold-start stays instant
  useEffect(() => {
    if (cachedQuotesStream) return;
    let cancelled = false;
    import('../../data/quotes')
      .then((mod) => {
        const stream = mod.getDailyQuotesStream(new Date(), 10);
        cachedQuotesStream = stream;
        if (!cancelled) {
          React.startTransition(() => {
            setQuotes(stream);
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Pause continuous GPU marquee when modal sheets are open or browser tab is backgrounded
  useEffect(() => {
    const onSubOpen = () => setIsPaused(true);
    const onSubClose = () => setIsPaused(false);
    const onVis = () => setIsPaused(document.hidden);
    window.addEventListener('lifeos-subinterface-open', onSubOpen);
    window.addEventListener('lifeos-subinterface-close', onSubClose);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('lifeos-subinterface-open', onSubOpen);
      window.removeEventListener('lifeos-subinterface-close', onSubClose);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Clear pending long-press timer cleanly on unmount
  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  }, []);

  useEffect(() => {
    return clearLongPressTimer;
  }, [clearLongPressTimer]);

  // Handle Escape / Android back & marquee pause while the quote popup is open
  useEffect(() => {
    if (!selectedQuote) return;
    window.dispatchEvent(new CustomEvent('lifeos-subinterface-open'));

    const unregister = registerDismissible('quote-popup', () => {
      setSelectedQuote(null);
      return true;
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerHaptic('light');
        setSelectedQuote(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      unregister();
      window.removeEventListener('keydown', onKeyDown);
      window.dispatchEvent(new CustomEvent('lifeos-subinterface-close'));
    };
  }, [selectedQuote]);

  const marqueePaused = isPaused || !budget.enableAmbientMarquee;
  const marqueeItems = useMemo(
    () => (budget.enableAmbientMarquee ? [...quotes, ...quotes] : quotes.slice(0, 1)),
    [quotes, budget.enableAmbientMarquee]
  );

  // Resolve the quote item visibly under the press X or occupying the visible marquee window
  const findDisplayedQuote = useCallback(
    (pressX: number): QuoteItem => {
      const viewportEl = viewportRef.current;
      if (!viewportEl) return quotes[0] || FALLBACK_QUOTE;

      const vpRect = viewportEl.getBoundingClientRect();
      const nodes = viewportEl.querySelectorAll<HTMLElement>('[data-quote-index]');
      let bestOverlapQuote: QuoteItem | null = null;
      let bestOverlapWidth = 0;

      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        const rect = el.getBoundingClientRect();
        const idx = Number(el.dataset.quoteIndex);
        const item = marqueeItems[idx];
        if (!item) continue;

        if (pressX >= rect.left && pressX <= rect.right) {
          return item;
        }

        const visibleLeft = Math.max(vpRect.left, rect.left);
        const visibleRight = Math.min(vpRect.right, rect.right);
        const overlapWidth = visibleRight - visibleLeft;
        if (overlapWidth > bestOverlapWidth) {
          bestOverlapWidth = overlapWidth;
          bestOverlapQuote = item;
        }
      }

      return bestOverlapQuote || quotes[0] || FALLBACK_QUOTE;
    },
    [marqueeItems, quotes]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearLongPressTimer();
    const startX = e.clientX;
    const startY = e.clientY;
    pressOriginRef.current = { x: startX, y: startY };

    longPressTimerRef.current = window.setTimeout(() => {
      const picked = findDisplayedQuote(startX);
      longPressTimerRef.current = null;
      pressOriginRef.current = null;
      triggerHaptic('medium');
      setSelectedQuote(picked);
    }, 420);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = pressOriginRef.current;
    if (!origin) return;
    if (Math.abs(e.clientX - origin.x) > 10 || Math.abs(e.clientY - origin.y) > 10) {
      clearLongPressTimer();
    }
  };

  return (
    <>
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={clearLongPressTimer}
        onPointerCancel={clearLongPressTimer}
        onPointerLeave={clearLongPressTimer}
        onContextMenu={(e) => e.preventDefault()}
        className="droplet-card px-4 py-3 sm:py-3.5 flex items-center gap-3 select-none overflow-hidden relative shadow-lg cursor-pointer"
        style={{
          touchAction: 'pan-y',
          boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.75)',
        }}
      >
        {/* ── Left: Single Theme Inspirational Quotes Emblem ── */}
        <div
          className="shrink-0 flex items-center justify-center w-7 h-7 rounded-xl shadow-sm select-none"
          style={{
            background: 'linear-gradient(135deg, color-mix(in srgb, var(--app-accent-text, #93C5FD) 18%, #1D1519) 0%, color-mix(in srgb, var(--app-accent-text, #93C5FD) 8%, #140F12) 100%)',
            color: 'var(--app-accent-text, #93C5FD)',
          }}
        >
          <Quotes size={16} weight="duotone" />
        </div>

        {/* ── Clean Specular Vertical Divider ── */}
        <div className="w-[1px] h-5 bg-gradient-to-b from-white/20 via-white/10 to-transparent shrink-0 select-none" />

        {/* ── Right: Flowing Marquee of Quotes (High-Legibility Single-Hue Theme Finish) ── */}
        <div
          ref={viewportRef}
          className="relative flex-1 overflow-hidden min-w-0 pointer-events-none"
          aria-label="Daily Inspirational Quotes Stream"
        >
          {/* Lightweight hardware-accelerated edge fades */}
          <div className="absolute left-0 top-0 bottom-0 w-3 bg-gradient-to-r from-[#141416] to-transparent pointer-events-none z-10" />
          <div className="absolute right-0 top-0 bottom-0 w-3 bg-gradient-to-l from-[#141416] to-transparent pointer-events-none z-10" />

          <div
            className={budget.enableAmbientMarquee ? 'animate-quote-marquee flex items-center gap-12 whitespace-nowrap' : 'flex items-center gap-3 whitespace-nowrap overflow-hidden'}
            style={marqueePaused && budget.enableAmbientMarquee ? { animationPlayState: 'paused' } : undefined}
          >
            {marqueeItems.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                data-quote-index={idx}
                className="inline-flex items-center gap-2 text-[13px] tracking-normal font-medium leading-none"
              >
                <span
                  className="font-semibold tracking-normal"
                  style={{ color: 'color-mix(in srgb, var(--app-accent-text, #93C5FD) 55%, #FFFFFF)' }}
                >
                  "{item.quote}"
                </span>
                <span className="text-white/40 select-none mx-0.5 font-bold">
                  —
                </span>
                <strong className="font-bold text-white/90 tracking-wide text-[12px] uppercase">
                  {item.author}
                </strong>

                {/* Subtle glowing spacer dot matching theme accent */}
                <span
                  className="w-1.5 h-1.5 rounded-full ml-10 select-none shrink-0"
                  style={{
                    backgroundColor: 'var(--app-accent-text, #93C5FD)',
                    opacity: 0.75,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedQuote && (
              <div
                className="fixed inset-0 z-[99999] flex items-center justify-center p-5"
                role="dialog"
                aria-modal="true"
                aria-label="Quotation details"
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedQuote(null);
                  }}
                  className="absolute inset-0 bg-black/80 cursor-pointer"
                />

                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-sm liquid-sheet rounded-[24px] p-5 flex flex-col gap-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                          color: 'var(--app-accent-text, #93C5FD)',
                        }}
                      >
                        <Quotes size={15} weight="duotone" />
                      </div>
                      <span
                        className="text-[11px] font-semibold tracking-wide uppercase"
                        style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                      >
                        {CATEGORY_LABELS[selectedQuote.category] || 'Daily Quote'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setSelectedQuote(null);
                      }}
                      aria-label="Close quotation popup"
                      className="w-7 h-7 rounded-full bg-white/[0.06] flex items-center justify-center text-white/60 hover:text-white active:scale-90 transition-transform cursor-pointer"
                    >
                      <X size={13} weight="bold" />
                    </button>
                  </div>

                  <p className="text-[16px] leading-relaxed font-semibold text-white">
                    "{selectedQuote.quote}"
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[12.5px] font-semibold text-[rgba(235,235,245,0.72)]">
                      — {selectedQuote.author}
                    </span>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
});

export default HomeStreakQuotesCard;
