import { useDeviceTier } from './useDeviceTier';
import type { PerformanceBudget } from '../utils/performanceEngine';

/**
 * Subscribe to the hardware-governed runtime performance budget (Prefetch limits,
 * MotionConfig reduction, Chart animations, List windows, and Cache debounce).
 */
export function usePerformanceBudget(): PerformanceBudget {
  const metrics = useDeviceTier();
  return metrics.budget;
}

export default usePerformanceBudget;

