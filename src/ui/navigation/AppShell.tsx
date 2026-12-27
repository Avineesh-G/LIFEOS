import React, { useState, useEffect } from 'react';
import { TabBar, TabItem } from './TabBar';
import { BottomCircle } from './BottomCircle';
import { GlassContainer } from '../glass/GlassContainer';
import '../glass/glassStyles.css';

export interface AppShellProps {
  tabs: TabItem[];
  activeTabKey: string;
  onTabChange: (key: string) => void;
  activeModuleTint?: string;
  onQuickAddClick: () => void;
  onAiClick?: () => void;
  hideNav?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  tabs,
  activeTabKey,
  onTabChange,
  activeModuleTint = 'var(--app-accent-text, #93C5FD)',
  onQuickAddClick,
  onAiClick,
  hideNav = false,
  children,
}: AppShellProps) {
  return (
    <div className="relative min-h-screen bg-black text-white overflow-x-hidden">
      {/* Main Content Area */}
      <main
        className="relative z-10 w-full min-h-screen"
        style={{ paddingBottom: 'var(--dock-clearance)' }}
      >
        {children}
      </main>

      {/* Full-Width Docked Navigation Layer */}
      {!hideNav && (
        <div className="fixed bottom-0 inset-x-0 z-40 pointer-events-none">
          <TabBar
            items={tabs}
            activeKey={activeTabKey}
            onChange={onTabChange}
            onAiClick={onAiClick}
          />
        </div>
      )}

      {!hideNav && onQuickAddClick && (
        <div
          className="fixed z-40"
          style={{
            bottom: 'calc(var(--dock-height) + var(--safe-bottom) + 12px)',
            right: 'max(var(--safe-right), 14px)',
          }}
        >
          <BottomCircle tint={activeModuleTint} onClick={onQuickAddClick} />
        </div>
      )}
    </div>
  );
}
