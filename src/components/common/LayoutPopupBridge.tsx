import React, { Suspense, lazy } from 'react';
import { useFullLifeData, useLifeDataActions } from '../../hooks/useLifeDataStore';
import CalendarQuickPopup from '../calendar/CalendarQuickPopup';

const AskLifeOSModal = lazy(() => import('../ai/AskLifeOSModal'));

// ── Section 1: Popup Data Bridge ────────────────────────────────────────────
/**
 * Mounts only after data-backed popups (Calendar Quick, Ask Luna) are opened
 * so Layout chrome and MoreHubSheet never subscribe to full AppData while idle.
 */
export function LayoutPopupBridge({
  calendarOpen,
  hasOpenedCalendar,
  onCloseCalendar,
  aiOpen,
  hasOpenedAi,
  onCloseAi,
}: {
  calendarOpen: boolean;
  hasOpenedCalendar: boolean;
  onCloseCalendar: () => void;
  aiOpen: boolean;
  hasOpenedAi: boolean;
  onCloseAi: () => void;
}) {
  const data = useFullLifeData();
  const { updateData } = useLifeDataActions();

  return (
    <>
      {hasOpenedCalendar && (
        <CalendarQuickPopup
          isOpen={calendarOpen}
          onClose={onCloseCalendar}
          data={data}
          updateData={updateData}
        />
      )}

      {hasOpenedAi && (
        <Suspense fallback={null}>
          <AskLifeOSModal
            isOpen={aiOpen}
            onClose={onCloseAi}
            data={data}
            updateData={updateData}
          />
        </Suspense>
      )}
    </>
  );
}

export default LayoutPopupBridge;

