import React from 'react';
import type { AppData } from '../../types';
import { useLifeDomains, useLifeDataActions } from '../../hooks/useLifeDataStore';

// ── Section 1: Active-Route Data Subscription Bridge ────────────────────────
export interface RouteDataProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
  refresh: () => Promise<AppData>;
  resetAllData: () => Promise<void>;
}

/**
 * Connects ONLY the currently active route component to scoped AppData domains so
 * unrelated domain updates never re-render the page or global chrome.
 */
export function DomainRouteAdapter({
  domains,
  render,
}: {
  domains?: readonly (keyof AppData)[];
  render: (props: RouteDataProps) => React.ReactNode;
}) {
  const data = useLifeDomains(domains);
  const actions = useLifeDataActions();
  return <>{render({ data, ...actions })}</>;
}

export default DomainRouteAdapter;

