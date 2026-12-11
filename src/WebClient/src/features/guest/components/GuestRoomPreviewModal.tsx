import React from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeGuestRoomPreview,
  openGuestBookingModal,
} from '../../../store/guestSlice';
import { RoomStatus } from '../../rooms/types/room.types';
import { getRoomVisualProfile } from '../types/guest.types';
import { formatVnd } from '../../../utils/format';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  ArrowRightIcon,
  BedIcon,
  CheckIcon,
  CloseIcon,
  MapPinIcon,
  UsersIcon,
} from '../../../components/Icons';

export const GuestRoomPreviewModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.guest.previewRoom);

  if (!room) return null;

  const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName, {
    floor: room.floor,
    roomNumber: room.roomNumber,
  });
  const isBookable = room.roomStatus !== RoomStatus.Maintenance;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[70] bg-[#06120D]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
        onClick={() => dispatch(closeGuestRoomPreview())}
      >
        <div
          className="bg-[#FAF6EE] text-forest-950 rounded-t-2xl sm:rounded-md border-t sm:border border-champagne-500/45 shadow-elevated w-full max-w-2xl overflow-hidden animate-sheet-up sm:animate-scale-in sm:my-auto max-h-[92dvh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Authentic Single Room Hero Photograph */}
          <div className="relative h-64 sm:h-80 bg-[#091A13] overflow-hidden select-none">
            <img
              src={visual.image}
              alt={`${room.roomTypeName} — Phòng ${room.roomNumber}`}
              referrerPolicy="no-referrer"
              loading="eager"
              className="w-full h-full object-cover"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-[#06120D]/90 via-[#06120D]/20 to-[#06120D]/35 pointer-events-none" />
            <div className="absolute inset-2.5 sm:inset-3 border border-champagne-300/25 pointer-events-none" />

            {/* Top Right: Close Button */}
            <button
              type="button"
              onClick={() => dispatch(closeGuestRoomPreview())}
              aria-label="Đóng"
              className="absolute top-4 right-4 sm:top-5 sm:right-5 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-sm bg-[#091A13]/90 border border-champagne-400/45 text-champagne-200 hover:bg-forest-800 hover:text-ivory-50 transition"
            >
              <CloseIcon size={18} />
            </button>

            {/* Bottom Caption Overlay */}
            <div className="absolute bottom-4 sm:bottom-5 left-5 sm:left-6 right-5 sm:right-6 z-10 text-ivory-50">
              <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-champagne-300 font-semibold">
                <span>
                  Phòng <span className="font-mono">P.{room.roomNumber}</span> · Tầng {room.floor}
                </span>
                {room.floor >= 2 && (
                  <>
                    <span aria-hidden="true">◆</span>
                    <span>{visual.floorTier.tierBadge}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-medium mt-1">
                {room.roomTypeName}
              </h2>
              <p className="font-poetic italic text-base sm:text-lg text-champagne-200 mt-0.5">
                {visual.viewLabel}
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-8 pb-safe space-y-5 sm:space-y-6">
            {/* Unique Interior Architecture & Decor Theme Banner */}
            <div className="px-4 py-3 rounded-sm bg-[#F2ECE0] border border-champagne-500/35 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-champagne-700 font-semibold">
                  Phong cách kiến trúc &amp; sắc rừng độc bản
                </div>
                <div className="text-xs sm:text-sm font-semibold text-forest-950 mt-0.5">
                  {visual.decorStyle}
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5" aria-label="Bảng sắc độ nội thất phòng">
                {visual.decorPalette.map((hex) => (
                  <span
                    key={hex}
                    className="w-5 h-5 rounded-full border border-forest-950/20 shadow-sm"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Spec Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 text-xs">
              <div className="p-2.5 sm:p-3.5 rounded-sm bg-[#F2ECE0] border border-champagne-500/30">
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-forest-900/60">
                  Diện tích
                </div>
                <div className="font-display text-sm sm:text-base font-semibold text-forest-950 mt-1 tabular-nums">
                  {visual.areaSqm} m²
                </div>
              </div>
              <div className="p-2.5 sm:p-3.5 rounded-sm bg-[#F2ECE0] border border-champagne-500/30">
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-forest-900/60">
                  Sức chứa
                </div>
                <div className="font-display text-sm sm:text-base font-semibold text-forest-950 mt-1 inline-flex items-center gap-1 tabular-nums">
                  <UsersIcon size={12} className="text-champagne-700 shrink-0" />
                  <span>{room.maxOccupancy} khách</span>
                </div>
              </div>
              <div className="p-2.5 sm:p-3.5 rounded-sm bg-[#F2ECE0] border border-champagne-500/30">
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-forest-900/60">
                  Cao độ
                </div>
                <div className="font-display text-sm sm:text-base font-semibold text-forest-950 mt-1 truncate">
                  {visual.floorTier.elevationLabel}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-forest-900/80">
                <BedIcon size={14} className="text-champagne-700" />
                <span>{visual.bedConfig}</span>
                <span className="text-champagne-600/60">◆</span>
                <MapPinIcon size={13} className="text-champagne-700" />
                <span>{visual.floorTier.tierName}</span>
              </div>
              <p className="text-sm text-forest-900/75 leading-relaxed">{visual.description}</p>
            </div>

            {/* Amenities Checklist */}
            <div className="pt-4 border-t border-champagne-500/30">
              <h3 className="text-[11px] uppercase tracking-[0.18em] font-semibold text-champagne-700 mb-3">
                Tiện nghi &amp; Đặc quyền trong không gian
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visual.amenities.map((amenity) => (
                  <div
                    key={amenity}
                    className="flex items-center gap-2.5 text-xs font-medium text-forest-900/85"
                  >
                    <CheckIcon size={13} strokeWidth={2.2} className="text-champagne-700 shrink-0" />
                    <span>{amenity}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer CTA */}
            <div className="pt-5 border-t border-champagne-500/35 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] text-forest-900/60">
                  Giá ưu đãi mỗi đêm
                </div>
                <div className="font-display text-2xl sm:text-3xl font-semibold text-forest-950 tabular-nums mt-0.5 leading-none">
                  {formatVnd(room.basePricePerNight)}
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => dispatch(closeGuestRoomPreview())}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-sm border border-champagne-500/45 bg-white text-xs font-semibold uppercase tracking-[0.12em] text-forest-950 hover:border-forest-900 transition text-center"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={!isBookable}
                  onClick={() => dispatch(openGuestBookingModal(room))}
                  className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer disabled:opacity-40 text-[#06120D] text-xs font-bold uppercase tracking-[0.12em] transition-colors whitespace-nowrap shadow-gold-glow"
                >
                  {isBookable ? (
                    <>
                      <span>Đặt phòng này</span>
                      <ArrowRightIcon size={14} />
                    </>
                  ) : (
                    'Đang bảo trì'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
