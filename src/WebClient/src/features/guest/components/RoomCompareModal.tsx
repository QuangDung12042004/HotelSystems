import React from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  clearCompareRooms,
  closeCompareModal,
  openGuestBookingModal,
  openGuestRoomPreview,
  toggleCompareRoom,
} from '../../../store/guestSlice';
import { RoomStatus } from '../../rooms/types/room.types';
import { getRoomVisualProfile, PublicRoomItem } from '../types/guest.types';
import { formatVnd } from '../../../utils/format';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  CompareIcon,
  TrashIcon,
} from '../../../components/Icons';

interface RoomCompareModalProps {
  rooms: PublicRoomItem[];
}

export const RoomCompareModal: React.FC<RoomCompareModalProps> = ({ rooms }) => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.guest.isCompareModalOpen);
  const compareRoomIds = useAppSelector((state) => state.guest.compareRoomIds);

  if (!isOpen) return null;

  const selectedRooms = compareRoomIds
    .map((id) => rooms.find((r) => r.roomId === id))
    .filter((r): r is PublicRoomItem => Boolean(r));

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[75] bg-[#06120D]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
        onClick={() => dispatch(closeCompareModal())}
      >
        <div
          className="bg-[#FAF6EE] text-forest-950 rounded-t-2xl sm:rounded-md border-t sm:border border-champagne-500/45 shadow-elevated w-full max-w-5xl overflow-hidden animate-sheet-up sm:animate-scale-in sm:my-auto max-h-[92dvh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-[#091A13] text-ivory-50 px-5 sm:px-7 py-4 sm:py-5 border-b border-champagne-400/30 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-sm bg-[#0F291E] border border-champagne-400/40 text-champagne-300 flex items-center justify-center shrink-0">
                <CompareIcon size={16} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-champagne-300 font-semibold">
                  So sánh không gian nghỉ dưỡng
                </div>
                <h2 className="font-display text-lg sm:text-2xl font-medium truncate">
                  Đối chiếu {selectedRooms.length} dinh thự đã chọn
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedRooms.length > 0 && (
                <button
                  type="button"
                  onClick={() => dispatch(clearCompareRooms())}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-champagne-400/35 text-xs text-ivory-200/80 hover:text-ivory-50 hover:border-champagne-300 transition whitespace-nowrap"
                >
                  <TrashIcon size={13} />
                  Xóa tất cả
                </button>
              )}
              <button
                type="button"
                onClick={() => dispatch(closeCompareModal())}
                aria-label="Đóng bảng so sánh"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-sm bg-[#0F291E] border border-champagne-400/40 text-champagne-200 hover:bg-forest-800 transition"
              >
                <CloseIcon size={18} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 pb-safe">
            {selectedRooms.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <p className="font-display text-xl text-forest-950">
                  Chưa có phòng nào trong danh sách so sánh
                </p>
                <p className="text-sm text-forest-900/70 max-w-md mx-auto">
                  Chọn biểu tượng so sánh trên tối đa 3 phòng ở các tầng khác nhau để đặt cạnh nhau đối chiếu diện tích, tầm nhìn và đặc quyền.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-2 px-2">
                <div
                  className={`grid gap-4 sm:gap-5 ${
                    selectedRooms.length === 1
                      ? 'grid-cols-1 max-w-md mx-auto'
                      : selectedRooms.length === 2
                      ? 'grid-cols-2 min-w-[540px]'
                      : 'grid-cols-3 min-w-[780px]'
                  }`}
                >
                  {selectedRooms.map((room) => {
                    const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName, {
                      floor: room.floor,
                      roomNumber: room.roomNumber,
                    });
                    const isAvailable =
                      room.isAvailableForDates ?? (room.roomStatus === RoomStatus.Available);
                    const isBookable =
                      room.roomStatus !== RoomStatus.Maintenance && isAvailable;

                    return (
                      <div
                        key={room.roomId}
                        className="rounded-md bg-white border border-champagne-500/35 overflow-hidden flex flex-col justify-between shadow-soft"
                      >
                        <div>
                          {/* Room Photo */}
                          <div className="relative aspect-[16/10] bg-[#091A13] overflow-hidden">
                            <img
                              src={visual.image}
                              alt={`${room.roomTypeName} phòng ${room.roomNumber}`}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#06120D]/80 via-transparent to-[#06120D]/30" />
                            <button
                              type="button"
                              onClick={() => dispatch(toggleCompareRoom(room.roomId))}
                              aria-label={`Bỏ phòng ${room.roomNumber} khỏi so sánh`}
                              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-sm bg-[#06120D]/85 border border-champagne-400/40 text-champagne-200 hover:text-ivory-50 flex items-center justify-center transition"
                            >
                              <CloseIcon size={14} />
                            </button>
                            <div className="absolute bottom-3 left-3.5 right-3.5 text-ivory-50">
                              <div className="text-[10px] uppercase tracking-[0.14em] text-champagne-300 font-semibold">
                                <span className="font-mono">P.{room.roomNumber}</span> · Tầng {room.floor} · {visual.floorTier.tierBadge}
                              </div>
                              <h3 className="font-display text-lg font-medium leading-snug mt-0.5 truncate">
                                {room.roomTypeName}
                              </h3>
                            </div>
                          </div>

                          {/* Structured Comparison Rows */}
                          <div className="p-4 sm:p-5 divide-y divide-champagne-500/25 text-xs">
                            <div className="pb-3 flex items-baseline justify-between gap-2">
                              <span className="text-forest-900/60">Giá mỗi đêm</span>
                              <span className="font-display text-lg font-semibold text-forest-950 tabular-nums">
                                {formatVnd(room.basePricePerNight)}
                              </span>
                            </div>

                            <div className="py-2.5 flex items-center justify-between gap-2">
                              <span className="text-forest-900/60">Cao độ &amp; Diện tích</span>
                              <span className="font-semibold text-forest-950 tabular-nums text-right">
                                {visual.areaSqm} m² · Tầng {room.floor}
                              </span>
                            </div>

                            <div className="py-2.5 flex items-center justify-between gap-2">
                              <span className="text-forest-900/60">Sức chứa tối đa</span>
                              <span className="font-semibold text-forest-950 tabular-nums">
                                {room.maxOccupancy} khách
                              </span>
                            </div>

                            <div className="py-2.5 space-y-1">
                              <div className="text-forest-900/60">Tầm nhìn &amp; Bố trí</div>
                              <div className="font-poetic italic text-sm text-champagne-700 leading-snug">
                                {visual.viewLabel}
                              </div>
                              <div className="text-forest-900/80">{visual.bedConfig}</div>
                            </div>

                            <div className="py-2.5 space-y-1.5">
                              <div className="text-forest-900/60">Phong cách nội thất</div>
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 shrink-0">
                                  {visual.decorPalette.map((hex) => (
                                    <span
                                      key={hex}
                                      className="w-3.5 h-3.5 rounded-full border border-forest-950/20"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                </span>
                                <span className="font-medium text-forest-950 truncate">
                                  {visual.decorStyle}
                                </span>
                              </div>
                            </div>

                            <div className="pt-3 space-y-1.5">
                              <div className="text-forest-900/60 mb-1">Đặc quyền nổi bật</div>
                              {visual.amenities.slice(0, 4).map((item) => (
                                <div
                                  key={item}
                                  className="flex items-start gap-1.5 text-[11.5px] text-forest-900/85"
                                >
                                  <CheckIcon
                                    size={12}
                                    strokeWidth={2.2}
                                    className="text-champagne-700 shrink-0 mt-0.5"
                                  />
                                  <span className="leading-snug">{item}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="p-4 pt-3 bg-[#F2ECE0]/70 border-t border-champagne-500/25 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              dispatch(closeCompareModal());
                              dispatch(openGuestRoomPreview(room));
                            }}
                            className="flex-1 min-h-[40px] px-3 py-2 rounded-sm border border-champagne-500/45 bg-white text-[11px] font-semibold uppercase tracking-[0.1em] text-forest-950 hover:border-forest-900 transition whitespace-nowrap"
                          >
                            Chi tiết
                          </button>
                          <button
                            type="button"
                            disabled={!isBookable}
                            onClick={() => dispatch(openGuestBookingModal(room))}
                            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-sm bg-royal-gold btn-gold-shimmer disabled:opacity-40 text-[#06120D] text-[11px] font-bold uppercase tracking-[0.1em] whitespace-nowrap shadow-gold-glow"
                          >
                            <span>{isBookable ? 'Đặt phòng' : 'Tạm khóa'}</span>
                            {isBookable && <ArrowRightIcon size={12} />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
