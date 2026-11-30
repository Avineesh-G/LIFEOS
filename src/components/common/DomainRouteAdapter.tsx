import React from 'react';
import type { AppData } from '../../types';
import { useFullLifeData, useLifeDataActions } from '../../hooks/useLifeDataStore';

// ── Section 1: Active-Route Data Subscription Bridge ────────────────────────
export interface RouteDataProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
  refresh: () => Promise<AppData>;
  resetAllData: () => Promise<void>;
}

/**
 * Connects ONLY the currently active route component to AppData snapshots so
 * global chrome (Layout, TabBar, CapsuleHeader) stays zero-render during mutations.
 */
export function DomainRouteAdapter({
  render,
}: {
  render: (props: RouteDataProps) => React.ReactNode;
}) {
  const data = useFullLifeData();
  const actions = useLifeDataActions();
  return <>{render({ data, ...actions })}</>;
}

export default DomainRouteAdapter;

