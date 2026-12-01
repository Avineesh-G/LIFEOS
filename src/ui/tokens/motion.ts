/**
 * LifeOS Motion Presets (Framer Motion Spring Physics)
 * Liquid Glass Specification Section 4.5
 * Transforms and Opacity ONLY.
 */

import type { Transition } from 'framer-motion';

export const MOTION_SPRINGS = {
  default: {
    type: 'spring',
    stiffness: 460,
    damping: 36,
    mass: 0.9,
  } as Transition,
  snappy: {
    type: 'spring',
    stiffness: 560,
    damping: 40,
    mass: 0.85,
  } as Transition,
  bouncy: {
    type: 'spring',
    stiffness: 340,
    damping: 24,
    mass: 0.9,
  } as Transition,
  sheet: {
    type: 'spring',
    stiffness: 420,
    damping: 36,
    mass: 0.9,
  } as Transition,
  reduced: {
    type: 'tween',
    duration: 0.12,
    ease: 'easeOut',
  } as Transition,
} as const;

export const TAP_SCALE = {
  card: 0.97,
  button: 0.96,
  glassPill: 1.04,
  lift: 1.03,
};
