import React, { useMemo, useState } from 'react';
import { useQueryState, parseAsBoolean, parseAsInteger, parseAsString } from 'nuqs';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  clearCompareRooms,
  openCompareModal,
  openGuestBookingModal,
  openGuestRoomPreview,
  toggleCompareRoom,
  toggleFavoriteRoom,
} from '../../../store/guestSlice';
import { RoomStatus } from '../../rooms/types/room.types';
import {
  getRoomVisualProfile,
  PublicRoomItem,
} from '../types/guest.types';
import { ForestElevationMap } from './ForestElevationMap';
import { formatVndCompact } from '../../../utils/format';
import { ScrollReveal } from '../../../components/ScrollReveal';
import {
  ForestChapterDivider,
  RoyalOrnamentRule,
} from '../../../components/ForestAtmosphere';
import {
  ArrowRightIcon,
  BedIcon,
  CloseIcon,
  CompareIcon,
  HeartIcon,
  RefreshIcon,
  SearchIcon,
} from '../../../components/Icons';

interface GuestRoomsSectionProps {
  rooms: PublicRoomItem[];
  isLoading: boolean;
  isLive: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

const PAGE_SIZE = 11;

export const GuestRoomsSection: React.FC<GuestRoomsSectionProps> = ({
  rooms,
  isLoading,
  isLive,
  isError = false,
  onRetry,
}) => {
  const dispatch = useAppDispatch();
  const favoriteRoomIds = useAppSelector((state) => state.guest.favoriteRoomIds);
  const compareRoomIds = useAppSelector((state) => state.guest.compareRoomIds);

  const [selectedFloor, setSelectedFloor] = useQueryState(
    'floor',
    parseAsInteger.withDefault(1)
  );
  const [selectedType, setSelectedType] = useQueryState('type', parseAsString.withDefault(''));
  const [guests, setGuests] = useQueryState('guests', parseAsInteger);
  const [onlyAvailable, setOnlyAvailable] = useQueryState(
    'avail',
    parseAsBoolean.withDefault(false)
  );
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
  const [sort, setSort] = useQueryState('sort', parseAsString.withDefault('recommended'));
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const floorSummary = useMemo(() => {
    const counts = new Map<number, number>();
    for (const r of rooms) {
      counts.set(r.floor, (counts.get(r.floor) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a - b)
      .map(([floor, count]) => ({ floor, count }));
  }, [rooms]);

  const roomTypeTabs = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rooms) {
      if (!map.has(r.roomTypeCode)) {
        map.set(r.roomTypeCode, r.roomTypeName);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [rooms]);

  const isRoomAvailable = (room: PublicRoomItem) =>
    room.isAvailableForDates ?? (room.roomStatus === RoomStatus.Available);

  const filteredRooms = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    let list = rooms.filter((room) => {
      if (onlyFavorites && !favoriteRoomIds.includes(room.roomId)) {
        return false;
      }
      if (!onlyFavorites && selectedFloor > 0 && room.floor !== selectedFloor) {
        return false;
      }
      if (selectedType && room.roomTypeCode.toUpperCase() !== selectedType.toUpperCase()) {
        return false;
      }
      if (guests && room.maxOccupancy < guests) {
        return false;
      }
      if (onlyAvailable && !isRoomAvailable(room)) {
        return false;
      }
      if (keyword) {
        const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName, {
          floor: room.floor,
          roomNumber: room.roomNumber,
        });
        const hit =
          room.roomNumber.toLowerCase().includes(keyword) ||
          room.roomTypeName.toLowerCase().includes(keyword) ||
          room.roomTypeCode.toLowerCase().includes(keyword) ||
          visual.viewLabel.toLowerCase().includes(keyword) ||
          visual.decorStyle.toLowerCase().includes(keyword) ||
          visual.floorTier.tierName.toLowerCase().includes(keyword);
        if (!hit) return false;
      }
      return true;
    });

    list = [...list];
    if (sort === 'price-asc') {
      list.sort((a, b) => a.basePricePerNight - b.basePricePerNight);
    } else if (sort === 'price-desc') {
      list.sort((a, b) => b.basePricePerNight - a.basePricePerNight);
    } else {
      list.sort((a, b) => {
        const availA = isRoomAvailable(a) ? 0 : 1;
        const availB = isRoomAvailable(b) ? 0 : 1;
        return (
          availA - availB ||
          a.floor - b.floor ||
          a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
        );
      });
    }
    return list;
  }, [
    rooms,
    onlyFavorites,
    favoriteRoomIds,
    selectedFloor,
    selectedType,
    guests,
    onlyAvailable,
    search,
    sort,
  ]);

  const displayedRooms = useMemo(
    () =>
      selectedFloor > 0 || onlyFavorites
        ? filteredRooms
        : filteredRooms.slice(0, visibleCount),
    [filteredRooms, selectedFloor, onlyFavorites, visibleCount]
  );

  const hasFilters =
    selectedFloor !== 1 ||
    Boolean(selectedType) ||
    Boolean(guests) ||
    onlyAvailable ||
    onlyFavorites ||
    Boolean(search.trim());

  const resetFilters = () => {
    setSelectedFloor(null);
    setSelectedType(null);
    setGuests(null);
    setOnlyAvailable(null);
    setOnlyFavorites(false);
    setSearch(null);
    setSort(null);
    setVisibleCount(PAGE_SIZE);
  };

  const comparedRoomObjects = useMemo(
    () =>
      compareRoomIds
        .map((id) => rooms.find((r) => r.roomId === id))
        .filter((r): r is PublicRoomItem => Boolean(r)),
    [compareRoomIds, rooms]
  );

  const useFeaturedFirstCard =
    displayedRooms.length >= 3 && displayedRooms.length % 2 === 1;

  return (
    <div className="relative py-16 sm:py-24 lg:py-32 bg-[#F2ECE0] text-forest-950">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Royal Editorial Header */}
        <ScrollReveal variant="unfold">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-8 mb-9 sm:mb-12">
            <div className="space-y-3.5 sm:space-y-4 max-w-2xl">
              <ForestChapterDivider
                roman="II"
                label={`5 tầng cao độ · ${rooms.length} dinh thự & suite biệt lập`}
              />
              <h2
                className="font-display text-[28px] sm:text-4xl lg:text-[48px] font-medium text-forest-950 tracking-tight leading-[1.14] sm:leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Không gian nghỉ dưỡng{' '}
                <span className="font-poetic italic font-medium text-champagne-700">
                  tinh tuyển theo cao độ
                </span>
              </h2>
              <p className="text-sm sm:text-[15px] text-forest-900/75 leading-relaxed max-w-xl">
                Mỗi tầng tuyển chọn từ 4 đến 5 phòng biệt lập — từ vườn dương xỉ và suối khoáng ở tầng trệt, nâng dần qua tán rừng cổ thụ đến dinh thự săn mây trên đỉnh đồi.
              </p>
            </div>

            <div className="flex flex-col lg:items-end gap-2 lg:pb-1">
              <RoyalOrnamentRule className="w-28 sm:w-32" />
              <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 text-xs text-forest-900/70 tabular-nums">
                <span className="font-semibold text-forest-950">
                  {isLive ? 'Quỹ phòng cập nhật trực tiếp' : 'Bộ sưu tập tuyển chọn'}
                </span>
                <span aria-hidden="true" className="text-champagne-600/60">
                  ◆
                </span>
                <span>Nhận phòng 14:00</span>
                <span aria-hidden="true" className="text-champagne-600/60">
                  ◆
                </span>
                <span>Trả phòng 12:00</span>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Refined Floor Selector & Filter Bar */}
        <ScrollReveal variant="fade-up" delayMs={50}>
          <div className="mb-8 sm:mb-11 space-y-5 sm:space-y-6">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 py-4 border-y border-champagne-500/35">
              <nav
                aria-label="Chọn tầng nghỉ dưỡng"
                className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 snap-x"
              >
                {floorSummary.map(({ floor, count }) => {
                  const active = selectedFloor === floor;
                  return (
                    <button
                      key={floor}
                      type="button"
                      onClick={() => {
                        setSelectedFloor(active ? 0 : floor);
                        if (selectedType) setSelectedType(null);
                      }}
                      className={`snap-start shrink-0 min-h-[44px] px-4 py-2.5 rounded-sm text-xs sm:text-[13px] font-medium tracking-wide whitespace-nowrap transition-all duration-200 ${
                        active
                          ? 'bg-[#091A13] text-champagne-200 border border-champagne-500/50 shadow-soft'
                          : 'bg-[#FAF6EE] text-forest-900/80 border border-champagne-500/35 hover:border-champagne-600/70 hover:text-forest-950'
                      }`}
                    >
                      Tầng {floor}
                      <span
                        className={`ml-2 text-[11px] font-mono tabular-nums ${
                          active ? 'text-champagne-300' : 'text-champagne-700'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedFloor(0)}
                  className={`snap-start shrink-0 min-h-[44px] px-4 py-2.5 rounded-sm text-xs sm:text-[13px] font-medium tracking-wide whitespace-nowrap transition-all duration-200 ${
                    selectedFloor === 0
                      ? 'bg-[#091A13] text-champagne-200 border border-champagne-500/50 shadow-soft'
                      : 'bg-[#FAF6EE] text-forest-900/80 border border-champagne-500/35 hover:border-champagne-600/70 hover:text-forest-950'
                  }`}
                >
                  Tất cả ({rooms.length})
                </button>
              </nav>

              {/* Filter Controls */}
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <div className="relative w-full sm:w-52 lg:w-56">
                  <SearchIcon
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-700 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value || null)}
                    placeholder="Tìm số phòng, phong cách, view..."
                    className="w-full min-h-[44px] sm:min-h-[40px] pl-9 pr-3 py-2.5 rounded-sm bg-[#FAF6EE] border border-champagne-500/40 focus:border-forest-800 text-sm sm:text-xs text-forest-950 placeholder:text-forest-900/45 outline-none transition"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={sort}
                    onChange={(e) =>
                      setSort(e.target.value === 'recommended' ? null : e.target.value)
                    }
                    aria-label="Sắp xếp hạng phòng"
                    className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[40px] px-3.5 py-2.5 rounded-sm bg-[#FAF6EE] border border-champagne-500/40 focus:border-forest-800 text-sm sm:text-xs font-medium text-forest-950 outline-none cursor-pointer"
                  >
                    <option value="recommended">Đề xuất tuyển chọn</option>
                    <option value="price-asc">Giá thấp đến cao</option>
                    <option value="price-desc">Giá cao đến thấp</option>
                  </select>

                  <label className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-forest-900/80 cursor-pointer select-none px-1">
                    <input
                      type="checkbox"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked ? true : null)}
                      className="w-4 h-4 sm:w-3.5 sm:h-3.5 accent-[#091A13] cursor-pointer"
                    />
                    <span>Chỉ phòng trống</span>
                  </label>

                  {favoriteRoomIds.length > 0 && (
                    <button
                      type="button"
                      aria-pressed={onlyFavorites}
                      onClick={() => setOnlyFavorites((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-sm border text-xs font-medium whitespace-nowrap transition ${
                        onlyFavorites
                          ? 'bg-[#091A13] border-[#091A13] text-champagne-200'
                          : 'bg-[#FAF6EE] border-champagne-500/45 text-forest-900/85 hover:border-forest-900'
                      }`}
                    >
                      <HeartIcon
                        size={13}
                        fill={onlyFavorites ? 'currentColor' : 'none'}
                        className={onlyFavorites ? 'text-champagne-300' : 'text-champagne-700'}
                      />
                      <span>Đã lưu ({favoriteRoomIds.length})</span>
                    </button>
                  )}

                  {hasFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1 min-h-[40px] px-2 text-xs font-semibold text-champagne-700 hover:text-forest-950 transition"
                    >
                      <CloseIcon size={12} />
                      Đặt lại
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Room-type filter when viewing all floors */}
            {selectedFloor === 0 && roomTypeTabs.length > 0 && (
              <div className="flex flex-nowrap sm:flex-wrap items-center gap-x-5 sm:gap-x-6 gap-y-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedType(null)}
                  className={`shrink-0 py-2 sm:pb-1.5 sm:pt-0 whitespace-nowrap transition-colors border-b-2 ${
                    !selectedType
                      ? 'border-champagne-600 text-forest-950 font-semibold'
                      : 'border-transparent text-forest-900/60 hover:text-forest-950'
                  }`}
                >
                  Tất cả hạng phòng
                </button>
                {roomTypeTabs.map((tab) => {
                  const active = selectedType === tab.code;
                  return (
                    <button
                      key={tab.code}
                      type="button"
                      onClick={() => setSelectedType(active ? null : tab.code)}
                      className={`shrink-0 py-2 sm:pb-1.5 sm:pt-0 whitespace-nowrap transition-colors border-b-2 ${
                        active
                          ? 'border-champagne-600 text-forest-950 font-semibold'
                          : 'border-transparent text-forest-900/60 hover:text-forest-950'
                      }`}
                    >
                      {tab.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Interactive 5-Floor Mountain Elevation Sanctuary Map */}
            <ForestElevationMap
              selectedFloor={selectedFloor}
              onSelectFloor={(floor) => {
                setSelectedFloor(floor);
                if (selectedType) setSelectedType(null);
              }}
              floorSummary={floorSummary}
            />
          </div>
        </ScrollReveal>

        {/* Loading State */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 xl:gap-10">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-md bg-[#FAF6EE] border border-champagne-500/30 overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-ivory-300/70" />
                <div className="p-6 sm:p-8 space-y-4">
                  <div className="h-3 w-1/3 rounded-sm bg-ivory-300" />
                  <div className="h-6 w-2/3 rounded-sm bg-ivory-300" />
                  <div className="h-4 w-full rounded-sm bg-ivory-200" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!isLoading && isError && (
          <div className="rounded-md bg-[#FAF6EE] border border-champagne-500/35 p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto shadow-soft">
            <div className="w-12 h-12 rounded-sm bg-[#091A13] border border-champagne-400/40 text-champagne-300 flex items-center justify-center mx-auto">
              <BedIcon size={22} />
            </div>
            <h3 className="font-display text-xl font-medium text-forest-950">
              Hệ thống đặt phòng trực tuyến đang tạm gián đoạn
            </h3>
            <p className="text-sm text-forest-900/70 leading-relaxed">
              Không thể đồng bộ quỹ phòng trống từ máy chủ trung tâm. Quý khách vui lòng thử lại hoặc liên hệ trực tiếp lễ tân ASA Grand.
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 text-xs font-semibold uppercase tracking-[0.14em] transition"
              >
                <RefreshIcon size={14} />
                Thử kết nối lại
              </button>
            )}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !isError && filteredRooms.length === 0 && (
          <div className="rounded-md bg-[#FAF6EE] border border-champagne-500/35 p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto shadow-soft">
            <div className="w-12 h-12 rounded-sm bg-[#091A13] border border-champagne-400/40 text-champagne-300 flex items-center justify-center mx-auto">
              <BedIcon size={22} />
            </div>
            <h3 className="font-display text-xl font-medium text-forest-950">
              Không tìm thấy phòng phù hợp tiêu chí của bạn
            </h3>
            <p className="text-sm text-forest-900/70">
              Hãy thử chọn tầng khác hoặc khám phá toàn bộ {rooms.length} không gian nghỉ dưỡng tinh tuyển tại ASA Grand.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 text-xs font-semibold uppercase tracking-[0.14em] transition"
            >
              Xem tất cả phòng
            </button>
          </div>
        )}

        {/* Luxury Editorial Suites Gallery */}
        {!isLoading && !isError && displayedRooms.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7 xl:gap-10">
              {displayedRooms.map((room, idx) => {
                const visual = getRoomVisualProfile(
                  room.roomTypeCode,
                  room.roomTypeName,
                  { floor: room.floor, roomNumber: room.roomNumber }
                );
                const isAvailable = isRoomAvailable(room);
                const isBookable = room.roomStatus !== RoomStatus.Maintenance && isAvailable;
                const isFeatured = useFeaturedFirstCard && idx === 0;

                return (
                  <ScrollReveal
                    key={room.roomId}
                    variant="unfold"
                    delayMs={(idx % 2) * 80}
                    className={`h-full ${isFeatured ? 'md:col-span-2' : ''}`}
                  >
                    <article
                      className={`group h-full rounded-md overflow-hidden bg-[#FAF6EE] text-forest-950 border border-champagne-500/35 hover:border-champagne-500/75 shadow-soft luxury-card-hover contain-card ${
                        isFeatured
                          ? 'grid grid-cols-1 md:grid-cols-12'
                          : 'flex flex-col'
                      }`}
                    >
                      {/* Clean Architectural Room Photography */}
                      <div
                        className={`relative w-full overflow-hidden bg-[#06120D] ${
                          isFeatured
                            ? 'aspect-[16/10] md:aspect-auto md:min-h-[380px] lg:min-h-[450px] md:col-span-6 lg:col-span-7'
                            : 'aspect-[16/10]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => dispatch(openGuestRoomPreview(room))}
                          className="relative w-full h-full text-left block cursor-pointer focus:outline-none"
                          aria-label={`Xem chi tiết ${room.roomTypeName} phòng ${room.roomNumber}`}
                        >
                          <img
                            src={visual.image}
                            alt={`${room.roomTypeName} - Phòng ${room.roomNumber} - ${visual.floorTier.tierName}`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-[#06120D]/60 via-transparent to-[#06120D]/25 pointer-events-none" />
                          <div className="absolute inset-2.5 sm:inset-3 border border-champagne-300/25 pointer-events-none" />

                          {/* Engraved Top Left Room Plaque */}
                          <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-[68%]">
                            <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm bg-[#06120D]/90 border border-champagne-400/45 text-ivory-50 text-[10px] sm:text-[11px] font-medium tracking-wider uppercase whitespace-nowrap">
                              <span className="font-mono text-champagne-300">P.{room.roomNumber}</span>
                              <span className="mx-1 sm:mx-1.5 text-champagne-400/60">·</span>
                              Tầng {room.floor}
                            </span>
                            {room.floor >= 2 && (
                              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm bg-royal-gold text-[#06120D] text-[10px] font-bold tracking-[0.12em] uppercase whitespace-nowrap shadow-sm">
                                {visual.floorTier.tierBadge}
                              </span>
                            )}
                          </div>

                          {/* Top Right Availability Plaque */}
                          <div className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5">
                            {isAvailable ? (
                              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm bg-[#091A13]/90 border border-emerald-400/45 text-emerald-200 text-[10px] sm:text-[11px] font-semibold tracking-wide whitespace-nowrap">
                                Sẵn sàng
                              </span>
                            ) : room.roomStatus === RoomStatus.Maintenance ? (
                              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm bg-[#06120D]/90 border border-white/20 text-ivory-200 text-[10px] sm:text-[11px] font-medium whitespace-nowrap">
                                Bảo trì
                              </span>
                            ) : (
                              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm bg-[#06120D]/90 border border-champagne-400/40 text-champagne-200 text-[10px] sm:text-[11px] font-medium whitespace-nowrap">
                                {room.isAvailableForDates === false
                                  ? 'Đã đặt'
                                  : 'Ngày khác'}
                              </span>
                            )}
                          </div>
                        </button>

                        {/* Bottom Right: Favorite & Compare Quick Controls */}
                        <div className="absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-10 flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-pressed={favoriteRoomIds.includes(room.roomId)}
                            aria-label={
                              favoriteRoomIds.includes(room.roomId)
                                ? `Bỏ lưu phòng ${room.roomNumber}`
                                : `Lưu yêu thích phòng ${room.roomNumber}`
                            }
                            onClick={() => dispatch(toggleFavoriteRoom(room.roomId))}
                            className={`min-h-[38px] min-w-[38px] px-2.5 rounded-sm border flex items-center justify-center transition ${
                              favoriteRoomIds.includes(room.roomId)
                                ? 'bg-royal-gold border-champagne-200 text-[#06120D] shadow-gold-glow'
                                : 'bg-[#06120D]/85 border-champagne-400/40 text-ivory-100 hover:border-champagne-300 hover:text-champagne-200'
                            }`}
                          >
                            <HeartIcon
                              size={14}
                              fill={favoriteRoomIds.includes(room.roomId) ? 'currentColor' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            aria-pressed={compareRoomIds.includes(room.roomId)}
                            aria-label={
                              compareRoomIds.includes(room.roomId)
                                ? `Bỏ phòng ${room.roomNumber} khỏi so sánh`
                                : `Thêm phòng ${room.roomNumber} vào bảng so sánh`
                            }
                            onClick={() => dispatch(toggleCompareRoom(room.roomId))}
                            className={`min-h-[38px] px-2.5 rounded-sm border inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.1em] font-semibold whitespace-nowrap transition ${
                              compareRoomIds.includes(room.roomId)
                                ? 'bg-royal-gold border-champagne-200 text-[#06120D] shadow-gold-glow'
                                : 'bg-[#06120D]/85 border-champagne-400/40 text-ivory-100 hover:border-champagne-300 hover:text-champagne-200'
                            }`}
                          >
                            <CompareIcon size={13} />
                            <span>
                              {compareRoomIds.includes(room.roomId) ? 'Đang chọn' : 'So sánh'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Warm Ivory Parchment Card Body */}
                      <div
                        className={`flex flex-col justify-between bg-[#FAF6EE] text-forest-950 ${
                          isFeatured
                            ? 'md:col-span-6 lg:col-span-5 p-5 sm:p-8 lg:p-10 xl:p-11'
                            : 'p-5 sm:p-7 lg:p-8 flex-1'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-2.5 gap-y-1 text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-forest-900/65 tabular-nums">
                            <span>{visual.areaSqm} m²</span>
                            <span aria-hidden="true" className="text-champagne-600/70">
                              ◆
                            </span>
                            <span>Tối đa {room.maxOccupancy} khách</span>
                            <span aria-hidden="true" className="text-champagne-600/70">
                              ◆
                            </span>
                            <span>Gồm bữa sáng</span>
                          </div>

                          <div className="mt-3 sm:mt-3.5 space-y-1">
                            <h3
                              className={`font-display font-medium text-forest-950 tracking-tight leading-snug group-hover:text-forest-700 transition-colors ${
                                isFeatured
                                  ? 'text-2xl sm:text-[26px] lg:text-3xl'
                                  : 'text-xl sm:text-2xl'
                              }`}
                            >
                              {room.roomTypeName}
                            </h3>
                            <p
                              className={`font-poetic italic text-champagne-700 ${
                                isFeatured ? 'text-base sm:text-lg lg:text-xl' : 'text-base sm:text-[18px]'
                              }`}
                            >
                              {visual.viewLabel}
                            </p>
                            <div className="pt-1 flex items-center gap-2 text-[11px] text-forest-900/65 tracking-wide">
                              <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                                {visual.decorPalette.map((hex) => (
                                  <span
                                    key={hex}
                                    className="w-2.5 h-2.5 rounded-full border border-forest-950/20"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </span>
                              <span className="truncate font-medium text-forest-900/80">
                                {visual.decorStyle}
                              </span>
                            </div>
                          </div>

                          <p
                            className={`mt-3.5 sm:mt-4 mb-5 sm:mb-6 text-sm text-forest-900/75 leading-relaxed ${
                              isFeatured ? 'line-clamp-3 sm:line-clamp-4' : 'line-clamp-2'
                            }`}
                          >
                            {visual.description}
                          </p>

                          {isFeatured && (
                            <div className="mb-6 pt-4 border-t border-champagne-500/30 space-y-1.5 text-xs text-forest-900/75">
                              <div className="font-semibold text-forest-950">
                                {visual.bedConfig}
                              </div>
                              <div>{visual.amenities.slice(0, 2).join(' · ')}</div>
                            </div>
                          )}
                        </div>

                        {/* Rate & Royal Gold Actions Footer */}
                        <div
                          className={`mt-auto pt-4 sm:pt-5 border-t border-champagne-500/35 flex flex-col justify-between gap-4 ${
                            isFeatured
                              ? 'xl:flex-row xl:items-end'
                              : 'lg:flex-row lg:items-end'
                          }`}
                        >
                          <div>
                            <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-forest-900/60">
                              Giá từ / mỗi đêm
                            </div>
                            <div
                              className={`mt-1 font-display font-semibold text-forest-950 tabular-nums leading-none ${
                                isFeatured ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-[26px]'
                              }`}
                            >
                              {formatVndCompact(room.basePricePerNight)}
                            </div>
                          </div>

                          <div
                            className={`flex items-center gap-2.5 w-full ${
                              isFeatured ? 'xl:w-auto' : 'lg:w-auto'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => dispatch(openGuestRoomPreview(room))}
                              className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] text-forest-950 hover:text-forest-700 border border-champagne-500/50 hover:border-forest-900 transition-colors text-center whitespace-nowrap ${
                                isFeatured ? 'xl:flex-none' : 'lg:flex-none'
                              }`}
                            >
                              Chi tiết
                            </button>
                            <button
                              type="button"
                              disabled={!isBookable}
                              onClick={() => dispatch(openGuestBookingModal(room))}
                              className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer disabled:opacity-40 text-[#06120D] text-xs font-bold uppercase tracking-[0.12em] transition-all duration-300 whitespace-nowrap shadow-gold-glow ${
                                isFeatured ? 'xl:flex-none' : 'lg:flex-none'
                              }`}
                            >
                              {isBookable ? (
                                <>
                                  <span>Đặt phòng</span>
                                  <ArrowRightIcon size={13} />
                                </>
                              ) : (
                                'Tạm khóa'
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  </ScrollReveal>
                );
              })}
            </div>

            {selectedFloor === 0 && !onlyFavorites && filteredRooms.length > displayedRooms.length && (
              <div className="mt-10 sm:mt-14 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 border border-champagne-400/45 text-xs font-semibold uppercase tracking-[0.16em] transition-colors shadow-soft"
                >
                  Khám phá thêm ({filteredRooms.length - displayedRooms.length} phòng còn lại)
                  <ArrowRightIcon size={14} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Desktop Comparison Tray when 1–3 rooms selected */}
      {comparedRoomObjects.length > 0 && (
        <div className="hidden md:flex fixed bottom-6 left-1/2 -translate-x-1/2 z-30 transform-gpu items-center gap-4 px-5 py-3 rounded-sm bg-[#091A13]/95 border border-champagne-400/50 text-ivory-50 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.75)]">
          <div className="flex items-center gap-2.5">
            <CompareIcon size={15} className="text-champagne-300 shrink-0" />
            <div className="flex items-center gap-2 text-xs">
              {comparedRoomObjects.map((r) => (
                <span
                  key={r.roomId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#0F291E] border border-champagne-400/35 font-mono text-[11px] text-champagne-200"
                >
                  P.{r.roomNumber}
                  <button
                    type="button"
                    onClick={() => dispatch(toggleCompareRoom(r.roomId))}
                    aria-label={`Bỏ phòng ${r.roomNumber}`}
                    className="text-ivory-200/60 hover:text-ivory-50"
                  >
                    <CloseIcon size={11} />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="h-5 w-px bg-champagne-400/25" />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => dispatch(clearCompareRooms())}
              className="px-2.5 py-1.5 text-[11px] text-ivory-200/70 hover:text-ivory-50 transition"
            >
              Xóa
            </button>
            <button
              type="button"
              onClick={() => dispatch(openCompareModal())}
              className="min-h-[38px] px-4 py-1.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.12em] whitespace-nowrap shadow-gold-glow"
            >
              So sánh ({comparedRoomObjects.length}/3)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
