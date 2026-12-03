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

  const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName);
  const isBookable = room.roomStatus !== RoomStatus.Maintenance;

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[70] bg-forest-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={() => dispatch(closeGuestRoomPreview())}
    >
      <div
        className="bg-white rounded-3xl border border-ivory-200 shadow-elevated w-full max-w-2xl overflow-hidden animate-scale-in my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Photo Hero */}
        <div className="relative h-64 sm:h-72 bg-forest-950">
          <img
            src={visual.image}
            alt={room.roomTypeName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-transparent to-forest-950/30" />

          <button
            type="button"
            onClick={() => dispatch(closeGuestRoomPreview())}
            aria-label="Đóng"
            className="absolute top-4 right-4 p-2 rounded-xl bg-forest-950/65 text-white hover:bg-forest-950 transition"
          >
            <CloseIcon size={18} />
          </button>

          <div className="absolute bottom-5 left-6 right-6 text-white">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-champagne-300 font-bold">
              Phòng P.{room.roomNumber} · Tầng {room.floor} · {room.roomTypeCode}
            </span>
            <h2 className="font-display text-3xl font-bold mt-0.5">
              {room.roomTypeName}
            </h2>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          {/* Quick Metadata Row */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-ivory-50 border border-ivory-200">
              <div className="text-slate-400 font-semibold">Diện tích</div>
              <div className="font-bold text-obsidian-900 mt-0.5">{visual.areaSqm} m²</div>
            </div>
            <div className="p-3 rounded-xl bg-ivory-50 border border-ivory-200">
              <div className="text-slate-400 font-semibold">Sức chứa</div>
              <div className="font-bold text-obsidian-900 mt-0.5 inline-flex items-center gap-1">
                <UsersIcon size={13} className="text-champagne-600" />
                {room.maxOccupancy} khách
              </div>
            </div>
            <div className="p-3 rounded-xl bg-ivory-50 border border-ivory-200">
              <div className="text-slate-400 font-semibold">Tầm nhìn</div>
              <div className="font-bold text-obsidian-900 mt-0.5 truncate">
                {visual.viewLabel}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-obsidian-900">
              <BedIcon size={15} className="text-champagne-600" />
              <span>{visual.bedConfig}</span>
              <span className="text-slate-300">·</span>
              <MapPinIcon size={14} className="text-champagne-600" />
              <span>Tầng {room.floor}</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{visual.description}</p>
          </div>

          {/* Amenities Checklist */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Tiện nghi nổi bật trong phòng
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visual.amenities.map((amenity) => (
                <div
                  key={amenity}
                  className="flex items-center gap-2 text-xs font-medium text-obsidian-900"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckIcon size={12} strokeWidth={2.5} />
                  </span>
                  {amenity}
                </div>
              ))}
            </div>
          </div>

          {/* Footer CTA */}
          <div className="pt-4 border-t border-ivory-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400">Giá phòng ưu đãi mỗi đêm</div>
              <div className="text-2xl font-extrabold font-mono text-obsidian-900 tabular-nums">
                {formatVnd(room.basePricePerNight)}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => dispatch(closeGuestRoomPreview())}
                className="px-4 py-2.5 rounded-xl border border-ivory-300 text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={!isBookable}
                onClick={() => dispatch(openGuestBookingModal(room))}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-obsidian-900 hover:bg-champagne-600 disabled:bg-slate-300 text-white text-sm font-bold shadow-soft transition"
              >
                {isBookable ? (
                  <>
                    Đặt phòng này
                    <ArrowRightIcon size={15} />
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
