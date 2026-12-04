/**
 * LifeOS — Outing Expenses Constants & Palette
 */

import {
  Utensils,
  Car,
  Ticket,
  ShoppingBag,
  Hotel,
  Compass,
  LucideIcon,
} from 'lucide-react';
import { OutingCategory } from './types';

export const OUTING_THEME = {
  seed: '#B54B6B',
  lightText: '#9E3E5B',
  darkStrong: '#C96180',
  darkTint: '#E28BA4',
  pillContainer: {
    light: '#FDF4F7',
    dark: '#22141A',
  },
};

export interface CategoryMeta {
  label: OutingCategory;
  icon: LucideIcon;
  color: string;
  badgeClass: string;
}

export const OUTING_CATEGORIES: CategoryMeta[] = [
  {
    label: 'Food',
    icon: Utensils,
    color: 'var(--app-accent-text, #E28BA4)',
    badgeClass: 'bg-[var(--app-accent-soft)] text-[var(--app-accent-text)]',
  },
  {
    label: 'Transport',
    icon: Car,
    color: 'var(--app-accent-text, #E28BA4)',
    badgeClass: 'bg-[var(--app-accent-soft)] text-[var(--app-accent-text)]',
  },
  {
    label: 'Tickets & fun',
    icon: Ticket,
    color: 'var(--app-accent-text, #E28BA4)',
    badgeClass: 'bg-[var(--app-accent-soft)] text-[var(--app-accent-text)]',
  },
  {
    label: 'Shopping',
    icon: ShoppingBag,
    color: 'var(--app-accent-text, #E28BA4)',
    badgeClass: 'bg-[var(--app-accent-soft)] text-[var(--app-accent-text)]',
  },
  {
    label: 'Stay',
    icon: Hotel,
    color: 'var(--app-accent-text, #E28BA4)',
    badgeClass: 'bg-[var(--app-accent-soft)] text-[var(--app-accent-text)]',
  },
  {
    label: 'Other',
    icon: Compass,
    color: 'var(--app-accent-text, #E28BA4)',
    badgeClass: 'bg-[var(--app-accent-soft)] text-[var(--app-accent-text)]',
  },
];

export const DEFAULT_ME_PERSON = {
  id: 'me',
  name: 'Me (You)',
  isMe: true,
};

export const MAX_RECEIPTS_PER_EXPENSE = 10;
export const MAX_IMAGE_LONG_EDGE = 1600;
export const THUMB_IMAGE_SIZE = 320;
export const JPEG_COMPRESSION_QUALITY = 0.72;
