import React, { useMemo } from 'react';
import { useQueryState, parseAsString } from 'nuqs';
import { RoomStatus } from '../rooms/types/room.types';
import { usePublicRoomsQuery } from './api/guestQueries';
import { curateBoutiqueRooms } from './types/guest.types';
import { ScrollProgressRibbon } from '../../components/ScrollReveal';
import { ChapterPageRail, StoryPage } from '../../components/StoryPageStage';
import { RoyalIntroCurtain } from '../../components/RoyalIntroCurtain';
import { ForestAmbientAudio } from '../../components/ForestAmbientAudio';
import { GuestNavbar } from './components/GuestNavbar';
import { GuestHero } from './components/GuestHero';
import { GuestRoomsSection } from './components/GuestRoomsSection';
import { GuestDiningSection } from './components/GuestDiningSection';
import { GuestExperienceSections } from './components/GuestExperienceSections';
import { GuestBookingModal } from './components/GuestBookingModal';
import { GuestRoomPreviewModal } from './components/GuestRoomPreviewModal';
import { GuestMyBookingsDrawer } from './components/GuestMyBookingsDrawer';
import { GuestAuthModal } from './components/GuestAuthModal';
import { RoomCompareModal } from './components/RoomCompareModal';
import { ConciergeServiceModal } from './components/ConciergeServiceModal';
import { MobileQuickDock } from './components/MobileQuickDock';
import { ForestMistVeil } from '../../components/ParallaxFrame';

interface GuestPortalProps {
  onOpenStaffPortal: () => void;
}

export const GuestPortal: React.FC<GuestPortalProps> = ({ onOpenStaffPortal }) => {
  const [checkIn] = useQueryState('checkIn', parseAsString);
  const [checkOut] = useQueryState('checkOut', parseAsString);
  const { data, isLoading, isError, refetch } = usePublicRoomsQuery(checkIn, checkOut);

  const rooms = useMemo(() => curateBoutiqueRooms(data?.rooms ?? []), [data]);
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
    <div className="min-h-screen bg-[#FAF6EE] text-forest-950 overflow-x-clip">
      <RoyalIntroCurtain />
      <ScrollProgressRibbon />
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
        <StoryPage id="rooms" zIndex={20} bgClass="bg-[#F2ECE0] text-forest-950">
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

        <ForestMistVeil tone="light-to-dark" />

        {/* Chương III: Tinh Hoa Ẩm Thực Rừng Đêm (Nối Live POS) */}
        <StoryPage id="dining" zIndex={30} bgClass="bg-[#07140F] text-ivory-100">
          <GuestDiningSection />
        </StoryPage>

        <ForestMistVeil tone="dark-to-light" />

        {/* Chương IV & V: Hồ Bơi Tầng Tán Lá, Spa, 24h Đại Ngàn, Hành trình Sơn Trà & Dấu Ấn */}
        <GuestExperienceSections onOpenStaffPortal={onOpenStaffPortal} />
      </main>

      {/* Modals & Drawers dành cho Khách hàng */}
      <GuestRoomPreviewModal />
      <GuestBookingModal />
      <GuestMyBookingsDrawer />
      <GuestAuthModal />
      <RoomCompareModal rooms={rooms} />
      <ConciergeServiceModal />
      <MobileQuickDock />
      <ForestAmbientAudio />
    </div>
  );
};
