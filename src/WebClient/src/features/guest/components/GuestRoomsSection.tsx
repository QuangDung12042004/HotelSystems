import React, { useMemo, useState } from 'react';
import { useQueryState, parseAsBoolean, parseAsInteger, parseAsString } from 'nuqs';
import { useAppDispatch } from '../../../store';
import {
  openGuestBookingModal,
  openGuestRoomPreview,
} from '../../../store/guestSlice';
import { RoomStatus } from '../../rooms/types/room.types';
import {
  getRoomVisualProfile,
  PublicRoomItem,
} from '../types/guest.types';
import { formatVndCompact } from '../../../utils/format';
import { ScrollReveal } from '../../../components/ScrollReveal';
import {
  BotanicalLineArtFrame,
  ForestChapterDivider,
} from '../../../components/ForestAtmosphere';
import {
  ArrowRightIcon,
  BedIcon,
  CheckIcon,
  CloseIcon,
  CoffeeIcon,
  EyeIcon,
  MapPinIcon,
  RefreshIcon,
  SearchIcon,
  UsersIcon,
  WifiIcon,
} from '../../../components/Icons';

interface GuestRoomsSectionProps {
  rooms: PublicRoomItem[];
  isLoading: boolean;
  isLive: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

const PAGE_SIZE = 12;

export const GuestRoomsSection: React.FC<GuestRoomsSectionProps> = ({
  rooms,
  isLoading,
  isLive,
  isError = false,
  onRetry,
}) => {
  const dispatch = useAppDispatch();

  const [selectedFloor, setSelectedFloor] = useQueryState('floor', parseAsInteger);
  const [selectedType, setSelectedType] = useQueryState('type', parseAsString.withDefault(''));
  const [guests, setGuests] = useQueryState('guests', parseAsInteger);
  const [onlyAvailable, setOnlyAvailable] = useQueryState(
    'avail',
    parseAsBoolean.withDefault(false)
  );
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
  const [sort, setSort] = useQueryState('sort', parseAsString.withDefault('recommended'));
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const availableFloors = useMemo(() => {
    const set = new Set<number>(rooms.map((r) => r.floor));
    return Array.from(set).sort((a, b) => a - b);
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
      if (selectedFloor !== null && room.floor !== selectedFloor) {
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
        const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName);
        const hit =
          room.roomNumber.toLowerCase().includes(keyword) ||
          room.roomTypeName.toLowerCase().includes(keyword) ||
          room.roomTypeCode.toLowerCase().includes(keyword) ||
          visual.viewLabel.toLowerCase().includes(keyword);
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
  }, [rooms, selectedFloor, selectedType, guests, onlyAvailable, search, sort]);

  const displayedRooms = useMemo(
    () => (selectedFloor !== null ? filteredRooms : filteredRooms.slice(0, visibleCount)),
    [filteredRooms, selectedFloor, visibleCount]
  );

  const hasFilters =
    selectedFloor !== null ||
    Boolean(selectedType) ||
    Boolean(guests) ||
    onlyAvailable ||
    Boolean(search.trim());

  const resetFilters = () => {
    setSelectedFloor(null);
    setSelectedType(null);
    setGuests(null);
    setOnlyAvailable(null);
    setSearch(null);
    setSort(null);
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="relative py-20 sm:py-24 overflow-hidden">
      <BotanicalLineArtFrame variant="light" />

      <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Editorial Heading */}
        <ScrollReveal variant="unfold">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="space-y-3 max-w-2xl">
              <ForestChapterDivider roman="II" label="5 tầng · 10 hạng phòng · 10 tầm nhìn độc bản" />
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-forest-950 tracking-tight">
                Không gian nghỉ dưỡng{' '}
                <span className="font-poetic italic font-semibold text-champagne-600">
                  giữa rừng nguyên sinh
                </span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Mỗi tầng hội tụ đủ 10 hạng phòng mang kiến trúc và tầm nhìn riêng biệt — từ vườn thảo mộc, suối đá, hồ bơi vô cực đến biệt thự đỉnh đồi.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold border ${
                  isLive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                {isLive
                  ? `Đồng bộ trực tiếp (${rooms.length} phòng)`
                  : `Chế độ xem trước (${rooms.length} phòng)`}
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* Filter Bar */}
        <ScrollReveal variant="fade-up" delayMs={80}>
          <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 mb-8 space-y-3">
            {/* Floor Selector Row (5 Floors) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-ivory-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                  Chọn tầng:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedFloor(null)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedFloor === null
                      ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                      : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                  }`}
                >
                  Tất cả 5 tầng ({rooms.length})
                </button>
                {availableFloors.map((floorNum) => (
                  <button
                    key={floorNum}
                    type="button"
                    onClick={() =>
                      setSelectedFloor(selectedFloor === floorNum ? null : floorNum)
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                      selectedFloor === floorNum
                        ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                        : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                    }`}
                  >
                    Tầng {floorNum}
                  </button>
                ))}
              </div>

              {/* Search & Sort */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <SearchIcon
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value || null)}
                    placeholder="Tìm số phòng, hạng, view..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
                  />
                </div>

                <select
                  value={sort}
                  onChange={(e) =>
                    setSort(e.target.value === 'recommended' ? null : e.target.value)
                  }
                  aria-label="Sắp xếp hạng phòng"
                  className="px-3 py-1.5 rounded-xl border border-ivory-200 bg-ivory-50/70 text-xs font-semibold text-obsidian-900 outline-none cursor-pointer"
                >
                  <option value="recommended">Đề xuất hàng đầu</option>
                  <option value="price-asc">Giá thấp → cao</option>
                  <option value="price-desc">Giá cao → thấp</option>
                </select>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs font-semibold text-emerald-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked ? true : null)}
                    className="accent-emerald-600 rounded"
                  />
                  Còn trống
                </label>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                  >
                    <CloseIcon size={13} />
                    Xóa lọc
                  </button>
                )}
              </div>
            </div>

            {/* 10 Room Type Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedType(null)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  !selectedType
                    ? 'bg-forest-900 text-white shadow-sm'
                    : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                }`}
              >
                Tất cả hạng ({roomTypeTabs.length})
              </button>
              {roomTypeTabs.map((tab) => (
                <button
                  key={tab.code}
                  type="button"
                  onClick={() =>
                    setSelectedType(selectedType === tab.code ? null : tab.code)
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedType === tab.code
                      ? 'bg-forest-900 text-champagne-200 shadow-sm'
                      : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                  }`}
                >
                  {tab.name}
                </button>
              ))}
            </div>
          </div>
        </ScrollReveal>

        {/* Loading State */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-3xl bg-white border border-ivory-200 overflow-hidden animate-pulse"
              >
                <div className="h-60 bg-ivory-200" />
                <div className="p-6 space-y-3">
                  <div className="h-5 w-2/3 bg-ivory-200 rounded" />
                  <div className="h-4 w-full bg-ivory-100 rounded" />
                  <div className="h-10 w-full bg-ivory-200 rounded-xl mt-4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Connection Error State */}
        {!isLoading && isError && (
          <div className="rounded-3xl bg-white border border-rose-200 shadow-soft p-14 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <BedIcon size={26} />
            </div>
            <h3 className="text-lg font-bold text-obsidian-900">
              Hệ thống đặt phòng trực tuyến đang tạm bảo trì kết nối
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Không thể đồng bộ quỹ phòng trống từ máy chủ trung tâm. Quý khách vui lòng thử lại hoặc liên hệ trực tiếp lễ tân ASA Grand.
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold transition"
              >
                <RefreshIcon size={14} />
                Thử kết nối lại
              </button>
            )}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !isError && filteredRooms.length === 0 && (
          <div className="rounded-3xl bg-white border border-ivory-200 shadow-soft p-14 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-ivory-100 text-slate-400 flex items-center justify-center mx-auto">
              <BedIcon size={26} />
            </div>
            <h3 className="text-lg font-bold text-obsidian-900">
              Không tìm thấy phòng phù hợp tiêu chí của bạn
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Hãy thử chọn tầng khác hoặc xem tất cả 50 phòng đang mở tại ASA Grand.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold transition"
            >
              Xem tất cả phòng
            </button>
          </div>
        )}

        {/* Luxury Room Cards Grid */}
        {!isLoading && !isError && displayedRooms.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {displayedRooms.map((room, idx) => {
                const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName);
                const isAvailable = isRoomAvailable(room);
                const isBookable = room.roomStatus !== RoomStatus.Maintenance && isAvailable;

                return (
                  <ScrollReveal
                    key={room.roomId}
                    variant="unfold"
                    delayMs={(idx % 3) * 80}
                    className="h-full"
                  >
                    <article className="luxury-card-hover group h-full rounded-3xl bg-white border border-ivory-200 shadow-soft overflow-hidden flex flex-col">
                      {/* Full-bleed Room Image */}
                      <div className="relative h-60 overflow-hidden bg-obsidian-900">
                        <img
                          src={visual.image}
                          alt={`${room.roomTypeName} - Phòng ${room.roomNumber}`}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/80 via-transparent to-obsidian-950/25" />

                        {/* Top Left Badge: Room Number & Floor */}
                        <div className="absolute top-4 left-4 flex items-center gap-2">
                          <span className="px-3 py-1 rounded-full bg-obsidian-950/75 backdrop-blur-md text-champagne-200 text-xs font-mono font-bold border border-white/15">
                            P.{room.roomNumber} · Tầng {room.floor}
                          </span>
                        </div>

                        {/* Top Right Badge: Live Availability */}
                        <div className="absolute top-4 right-4">
                          {isAvailable ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/90 backdrop-blur-md text-white text-[11px] font-bold shadow-sm">
                              <CheckIcon size={12} strokeWidth={2.5} />
                              Còn trống
                            </span>
                          ) : room.roomStatus === RoomStatus.Maintenance ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/90 text-slate-200 text-[11px] font-semibold">
                              Đang bảo trì
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/90 text-white text-[11px] font-bold">
                              {room.isAvailableForDates === false
                                ? 'Đã có khách đặt ngày này'
                                : 'Đặt cho ngày khác'}
                            </span>
                          )}
                        </div>

                        {/* Bottom Image Caption */}
                        <div className="absolute bottom-3.5 left-4 right-4 text-white">
                          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-champagne-300 font-bold">
                            {room.roomTypeCode} · {visual.areaSqm} m²
                          </span>
                          <h3 className="font-display text-xl font-bold leading-snug">
                            {room.roomTypeName}
                          </h3>
                        </div>
                      </div>

                      {/* Card Content */}
                      <div className="p-6 flex-1 flex flex-col">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-champagne-700 bg-champagne-50 border border-champagne-200/80 px-2.5 py-1 rounded-lg w-fit mb-2.5">
                          <MapPinIcon size={12} />
                          <span>View: {visual.viewLabel}</span>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed line-clamp-2 mb-4">
                          {visual.description}
                        </p>

                        {/* Key Specs */}
                        <div className="flex flex-wrap items-center gap-2 mb-5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ivory-100 text-obsidian-900 text-[11px] font-semibold">
                            <UsersIcon size={13} className="text-champagne-600" />
                            Tối đa {room.maxOccupancy} khách
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ivory-100 text-obsidian-900 text-[11px] font-semibold">
                            <CoffeeIcon size={13} className="text-champagne-600" />
                            Gồm bữa sáng
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ivory-100 text-obsidian-900 text-[11px] font-semibold">
                            <WifiIcon size={13} className="text-champagne-600" />
                            Wi-Fi 6
                          </span>
                        </div>

                        {/* Price + Actions */}
                        <div className="mt-auto pt-4 border-t border-ivory-200 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              Giá mỗi đêm
                            </div>
                            <div className="text-lg font-extrabold font-mono text-obsidian-900 tabular-nums">
                              {formatVndCompact(room.basePricePerNight)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => dispatch(openGuestRoomPreview(room))}
                              title="Xem chi tiết hạng phòng"
                              className="p-2.5 rounded-xl border border-ivory-300 text-slate-600 hover:text-obsidian-900 hover:bg-ivory-100 transition"
                            >
                              <EyeIcon size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={!isBookable}
                              onClick={() => dispatch(openGuestBookingModal(room))}
                              className="btn-gold-shimmer inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-forest-900 hover:bg-champagne-600 disabled:bg-slate-300 text-white text-xs font-bold transition shadow-soft"
                            >
                              {isBookable ? (
                                <>
                                  Đặt ngay
                                  <ArrowRightIcon size={14} />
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

            {selectedFloor === null && filteredRooms.length > displayedRooms.length && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-obsidian-900 hover:bg-obsidian-800 text-champagne-200 text-xs font-bold shadow-soft transition"
                >
                  Xem thêm phòng ({filteredRooms.length - displayedRooms.length} phòng còn lại)
                  <ArrowRightIcon size={14} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
