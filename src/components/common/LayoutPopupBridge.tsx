import React, { Suspense, lazy } from 'react';
import { useFullLifeData, useLifeDataActions } from '../../hooks/useLifeDataStore';
import { MoreHubSheet, type HubItem } from '../../ui/navigation/MoreHubSheet';
import CalendarQuickPopup from '../calendar/CalendarQuickPopup';

const AskLifeOSModal = lazy(() => import('../ai/AskLifeOSModal'));

// ── Section 1: Popup Data Bridge ────────────────────────────────────────────
/**
 * Mounts only after a global popup (More Hub, Calendar Quick, Ask Luna) is opened
 * so Layout chrome never subscribes to full AppData while idle.
 */
export function LayoutPopupBridge({
  hubItems,
  moreOpen,
  hasOpenedMore,
  onCloseMore,
  onSelectHubItem,
  onPinSlot,
  calendarOpen,
  hasOpenedCalendar,
  onCloseCalendar,
  aiOpen,
  hasOpenedAi,
  onCloseAi,
}: {
  hubItems: HubItem[];
  moreOpen: boolean;
  hasOpenedMore: boolean;
  onCloseMore: () => void;
  onSelectHubItem: (item: HubItem) => void;
  onPinSlot: (item: HubItem) => void;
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
      {hasOpenedMore && (
        <MoreHubSheet
          isOpen={moreOpen}
          onClose={onCloseMore}
          items={hubItems}
          data={data}
          onSelect={onSelectHubItem}
          onPinSlot={onPinSlot}
        />
      )}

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

