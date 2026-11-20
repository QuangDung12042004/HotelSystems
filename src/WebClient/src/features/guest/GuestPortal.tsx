import React, { useMemo } from 'react';
import { RoomStatus } from '../rooms/types/room.types';
import { usePublicRoomsQuery } from './api/guestQueries';
import { GuestNavbar } from './components/GuestNavbar';
import { GuestHero } from './components/GuestHero';
import { GuestRoomsSection } from './components/GuestRoomsSection';
import { GuestExperienceSections } from './components/GuestExperienceSections';
import { GuestBookingModal } from './components/GuestBookingModal';
import { GuestRoomPreviewModal } from './components/GuestRoomPreviewModal';
import { GuestMyBookingsDrawer } from './components/GuestMyBookingsDrawer';

interface GuestPortalProps {
  onOpenStaffPortal: () => void;
}

export const GuestPortal: React.FC<GuestPortalProps> = ({ onOpenStaffPortal }) => {
  const { data, isLoading } = usePublicRoomsQuery();

  const rooms = useMemo(() => data?.rooms ?? [], [data]);
  const isLive = data?.isLive ?? false;

  const availableCount = useMemo(
    () => rooms.filter((r) => r.roomStatus === RoomStatus.Available).length,
    [rooms]
  );

  const roomTypeCodes = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rooms) {
      if (!map.has(r.roomTypeCode)) {
        map.set(r.roomTypeCode, r.roomTypeName);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [rooms]);

  return (
    <div className="min-h-screen bg-ivory-100 text-obsidian-900">
      <GuestNavbar onOpenStaffPortal={onOpenStaffPortal} />

      <main>
        <GuestHero
          availableCount={availableCount}
          isLive={isLive}
          roomTypeCodes={roomTypeCodes}
        />

        <GuestRoomsSection rooms={rooms} isLoading={isLoading} isLive={isLive} />

        <GuestExperienceSections onOpenStaffPortal={onOpenStaffPortal} />
      </main>

      {/* Modals & Drawers dành cho Khách hàng */}
      <GuestRoomPreviewModal />
      <GuestBookingModal />
      <GuestMyBookingsDrawer />
    </div>
  );
};
