/**
 * Material 3 Expressive State Layer Feedback
 *
 * Interactive press/active states are handled declaratively via GPU-composited CSS
 * (`active:scale-[0.97]`, `.bouncy-tap`, `touch-action: manipulation`) in index.css
 * and component styles, avoiding synchronous getBoundingClientRect() + DOM ripple
 * mutations on every pointerdown across Android WebView.
 */

export function initM3StateLayer(): void {
  // Intentionally no-op: eliminates synchronous tap layout thrashing before route/sheet navigation.
}

export function createM3Ripple(_e: PointerEvent | React.PointerEvent, _container: HTMLElement): void {
  // No-op: handled natively by compositor active transforms.
}
