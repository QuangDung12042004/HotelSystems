import React, { useMemo } from 'react';
import { useQueryState, parseAsString } from 'nuqs';
import { RoomStatus } from '../rooms/types/room.types';
import { usePublicRoomsQuery } from './api/guestQueries';
import { ScrollProgressRibbon } from '../../components/ScrollReveal';
import { AmbientForestCanvas } from '../../components/ForestCanvasParticles';
import { ChapterPageRail, StoryPage } from '../../components/StoryPageStage';
import { GuestNavbar } from './components/GuestNavbar';
import { GuestHero } from './components/GuestHero';
import { GuestRoomsSection } from './components/GuestRoomsSection';
import { GuestDiningSection } from './components/GuestDiningSection';
import { GuestExperienceSections } from './components/GuestExperienceSections';
import { GuestBookingModal } from './components/GuestBookingModal';
import { GuestRoomPreviewModal } from './components/GuestRoomPreviewModal';
import { GuestMyBookingsDrawer } from './components/GuestMyBookingsDrawer';
import { GuestAuthModal } from './components/GuestAuthModal';

interface GuestPortalProps {
  onOpenStaffPortal: () => void;
}

export const GuestPortal: React.FC<GuestPortalProps> = ({ onOpenStaffPortal }) => {
  const [checkIn] = useQueryState('checkIn', parseAsString);
  const [checkOut] = useQueryState('checkOut', parseAsString);
  const { data, isLoading, isError, refetch } = usePublicRoomsQuery(checkIn, checkOut);

  const rooms = useMemo(() => data?.rooms ?? [], [data]);
  const isLive = data?.isLive ?? false;

  const availableCount = useMemo(
    () =>
      rooms.filter(
        (r) => r.isAvailableForDates ?? (r.roomStatus === RoomStatus.Available)
      ).length,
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
    <div className="min-h-screen bg-forest-950 text-obsidian-900 overflow-x-clip">
      <ScrollProgressRibbon />
      <AmbientForestCanvas />
      <ChapterPageRail />
      <GuestNavbar onOpenStaffPortal={onOpenStaffPortal} />

      <main className="relative">
        {/* Chương I: Cổng Khu Rừng Sanctuary */}
        <GuestHero
          availableCount={availableCount}
          isLive={isLive}
          roomTypeCodes={roomTypeCodes}
        />

        {/* Chương II: Bộ Sưu Tập Biệt Thự & Phòng Giữa Tán Rừng */}
        <StoryPage id="rooms" zIndex={20} bgClass="bg-ivory-100 text-obsidian-900">
          <GuestRoomsSection
            rooms={rooms}
            isLoading={isLoading}
            isLive={isLive}
            isError={isError}
            onRetry={() => {
              void refetch();
            }}
          />
        </StoryPage>

        {/* Chương III: Tinh Hoa Ẩm Thực Rừng Đêm (Nối Live POS) */}
        <StoryPage id="dining" zIndex={30} bgClass="bg-forest-950 text-white">
          <GuestDiningSection />
        </StoryPage>

        {/* Chương IV & V: Hồ Bơi Tầng Tán Lá, Spa & Dấu Ấn Khách Hàng */}
        <GuestExperienceSections onOpenStaffPortal={onOpenStaffPortal} />
      </main>

      {/* Modals & Drawers dành cho Khách hàng */}
      <GuestRoomPreviewModal />
      <GuestBookingModal />
      <GuestMyBookingsDrawer />
      <GuestAuthModal />
    </div>
  );
};
