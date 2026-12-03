import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { isAdminOrManager } from '../../../store/authSlice';
import {
  closeRoomDetail,
  openCheckInModal,
  openCheckOutModal,
} from '../../../store/uiSlice';
import {
  ROOM_STATUS_META,
  RoomRackItem,
  RoomStatus,
  RoomTypeOption,
} from '../types/room.types';
import { BookingStatus } from '../../bookings/types/booking.types';
import { BookingFolioModal } from '../../bookings/components/BookingFolioModal';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  StayOperationsModal,
  StayOperationTarget,
} from '../../bookings/components/StayOperationsModal';
import {
  useCleanRoomMutation,
  useDeleteRoomMutation,
  useToggleMaintenanceMutation,
  useUpdateRoomMutation,
} from '../api/roomQueries';
import {
  calculateNights,
  formatDateVi,
  formatVnd,
  getInitials,
} from '../../../utils/format';
import {
  BedIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  LogInIcon,
  LogOutIcon,
  ReceiptIcon,
  SlidersIcon,
  SparklesIcon,
  SpinnerIcon,
  TrashIcon,
  UsersIcon,
  WrenchIcon,
} from '../../../components/Icons';

interface RoomDetailDrawerProps {
  roomTypes: RoomTypeOption[];
  allRooms?: RoomRackItem[];
}

export const RoomDetailDrawer: React.FC<RoomDetailDrawerProps> = ({
  roomTypes,
  allRooms = [],
}) => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.ui.selectedRoomDetail);
  const user = useAppSelector((state) => state.auth.user);

  const cleanMutation = useCleanRoomMutation();
  const maintenanceMutation = useToggleMaintenanceMutation();
  const updateRoomMutation = useUpdateRoomMutation();
  const deleteRoomMutation = useDeleteRoomMutation();

  const [isEditing, setIsEditing] = useState(false);
  const [editRoomTypeId, setEditRoomTypeId] = useState('');
  const [editFloor, setEditFloor] = useState(1);
  const [editPrice, setEditPrice] = useState(0);
  const [folioBookingId, setFolioBookingId] = useState<string | null>(null);
  const [stayOpTarget, setStayOpTarget] = useState<StayOperationTarget | null>(null);

  useEffect(() => {
    if (room) {
      setIsEditing(false);
      setEditRoomTypeId(room.roomTypeId);
      setEditFloor(room.floor);
      setEditPrice(room.basePricePerNight);
    }
  }, [room]);

  if (!room) return null;

  const canManage = isAdminOrManager(user?.role);
  const canOperate = canManage || user?.role?.toLowerCase() === 'receptionist';

  const meta = ROOM_STATUS_META[room.roomStatus] ?? ROOM_STATUS_META[RoomStatus.Maintenance];
  const nights = calculateNights(room.checkInDate, room.checkOutDate);
  const estimatedStayTotal = nights * room.basePricePerNight;
  const posCharges = room.currentPosCharges ?? 0;
  const totalEstimated = estimatedStayTotal + posCharges;

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRoomTypeId || editFloor <= 0 || editPrice < 0) return;

    updateRoomMutation.mutate(
      {
        roomId: room.roomId,
        roomNumber: room.roomNumber,
        roomTypeId: editRoomTypeId,
        floor: editFloor,
        basePricePerNight: editPrice,
      },
      {
        onSuccess: () => {
          setIsEditing(false);
          dispatch(closeRoomDetail());
        },
      }
    );
  };

  const handleDeleteRoom = () => {
    if (!window.confirm(`Xác nhận xóa phòng P.${room.roomNumber} khỏi hệ thống?`)) return;
    deleteRoomMutation.mutate(
      { roomId: room.roomId, roomNumber: room.roomNumber },
      {
        onSuccess: () => dispatch(closeRoomDetail()),
      }
    );
  };

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[70] bg-obsidian-950/50 backdrop-blur-sm flex justify-end"
      onClick={() => dispatch(closeRoomDetail())}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-obsidian-950 text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-display text-2xl font-bold tracking-tight tabular-nums">
                Phòng {room.roomNumber}
              </span>
              <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded bg-champagne-500/20 text-champagne-300 font-semibold">
                {room.roomTypeCode}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {room.roomTypeName} · Tầng {room.floor}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {canManage && (
              <button
                type="button"
                onClick={() => setIsEditing((prev) => !prev)}
                title="Chỉnh sửa thông tin phòng"
                className={`p-1.5 rounded-lg transition ${
                  isEditing
                    ? 'bg-champagne-500 text-obsidian-950'
                    : 'text-slate-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <SlidersIcon size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => dispatch(closeRoomDetail())}
              aria-label="Đóng chi tiết phòng"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status Banner */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-ivory-50 border border-ivory-200">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Trạng thái hiện tại
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${meta.badge}`}
            >
              <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </div>

          {/* Quick Edit Form (Admin / Manager) */}
          {isEditing && canManage && (
            <form
              onSubmit={handleSaveRoom}
              className="rounded-2xl border border-champagne-400/50 bg-champagne-100/20 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-obsidian-900">
                  Cập nhật thông tin P.{room.roomNumber}
                </h4>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Hạng phòng
                </label>
                <select
                  value={editRoomTypeId}
                  onChange={(e) => setEditRoomTypeId(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-obsidian-900"
                >
                  {roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.code} — {rt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Số tầng
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editFloor}
                    onChange={(e) => setEditFloor(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-mono font-semibold outline-none focus:border-obsidian-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Giá / đêm (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-mono font-semibold outline-none focus:border-obsidian-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={updateRoomMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {updateRoomMutation.isPending ? (
                    <SpinnerIcon size={13} />
                  ) : (
                    <CheckIcon size={13} />
                  )}
                  Lưu thay đổi
                </button>
              </div>
            </form>
          )}

          {/* Room Specifications */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-ivory-200 bg-white">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                Giá niêm yết / đêm
              </div>
              <div className="text-base font-extrabold text-obsidian-900 font-mono tabular-nums">
                {formatVnd(room.basePricePerNight)}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-ivory-200 bg-white">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                Sức chứa tối đa
              </div>
              <div className="text-base font-extrabold text-obsidian-900 inline-flex items-center gap-1.5">
                <UsersIcon size={16} className="text-champagne-600" />
                {room.maxOccupancy} khách
              </div>
            </div>
          </div>

          {/* Active Booking Details */}
          {room.currentBookingId && room.currentGuestName ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
                  Thông tin khách lưu trú
                </span>
                <span className="font-mono text-xs font-bold text-rose-900 bg-white px-2.5 py-0.5 rounded-md border border-rose-200">
                  {room.currentBookingCode}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-rose-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {getInitials(room.currentGuestName)}
                </div>
                <div>
                  <div className="text-sm font-bold text-rose-950">
                    {room.currentGuestName}
                  </div>
                  <div className="text-xs text-rose-700/80">Đang ở tại phòng P.{room.roomNumber}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-rose-200/70 text-xs">
                <div>
                  <div className="text-rose-700/70 flex items-center gap-1 mb-0.5">
                    <CalendarIcon size={12} /> Ngày nhận
                  </div>
                  <div className="font-bold text-rose-950 tabular-nums">
                    {formatDateVi(room.checkInDate)}
                  </div>
                </div>
                <div>
                  <div className="text-rose-700/70 flex items-center gap-1 mb-0.5">
                    <CalendarIcon size={12} /> Dự kiến trả
                  </div>
                  <div className="font-bold text-rose-950 tabular-nums">
                    {formatDateVi(room.checkOutDate)}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-rose-200/70 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-rose-800">Tạm tính tiền phòng ({nights} đêm)</span>
                  <span className="font-mono font-bold text-rose-950 tabular-nums">
                    {formatVnd(estimatedStayTotal)}
                  </span>
                </div>
                {posCharges > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-amber-800">Phí nhà hàng POS đã treo</span>
                    <span className="font-mono font-bold text-amber-700 tabular-nums">
                      {formatVnd(posCharges)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1.5 border-t border-rose-200/50">
                  <span className="font-semibold text-rose-900">Tổng tạm tính</span>
                  <span className="font-mono font-extrabold text-rose-950 tabular-nums">
                    {formatVnd(totalEstimated)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-ivory-300 bg-ivory-50/70 p-5 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-white border border-ivory-200 text-slate-400 flex items-center justify-center mx-auto">
                <BedIcon size={18} />
              </div>
              <p className="text-xs font-semibold text-obsidian-900">
                Hiện không có khách lưu trú
              </p>
              <p className="text-[11px] text-slate-500">
                Thông tin đơn đặt phòng sẽ hiển thị tại đây ngay khi khách làm thủ tục Check-in.
              </p>
            </div>
          )}

          {/* Occupied Stay Operations (Folio / Change Room / Extend Stay / Early Check-Out) */}
          {canOperate && room.roomStatus === RoomStatus.Occupied && room.currentBookingId && (
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Nghiệp vụ trong kỳ lưu trú
              </h4>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFolioBookingId(room.currentBookingId)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-ivory-300 bg-white hover:bg-obsidian-900 hover:text-white text-obsidian-900 text-xs font-semibold transition"
                >
                  <ReceiptIcon size={14} />
                  Sổ cái Folio
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStayOpTarget({
                      bookingId: room.currentBookingId!,
                      bookingCode: room.currentBookingCode || '',
                      roomId: room.roomId,
                      roomNumber: room.roomNumber,
                      guestName: room.currentGuestName || 'Khách lưu trú',
                      status: BookingStatus.CheckedIn,
                      checkInDate: room.checkInDate || new Date().toISOString(),
                      checkOutDate: room.checkOutDate || new Date().toISOString(),
                      pricePerNight: room.basePricePerNight,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-champagne-400/60 bg-champagne-100/40 hover:bg-champagne-200/70 text-obsidian-900 text-xs font-semibold transition"
                >
                  <SlidersIcon size={14} />
                  Đổi / Gia hạn
                </button>
              </div>
            </div>
          )}

          {/* Maintenance & Admin Operations */}
          {(canOperate || canManage) && room.roomStatus !== RoomStatus.Occupied && (
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quản lý kỹ thuật &amp; vòng đời phòng
              </h4>
              <div className="flex flex-wrap gap-2">
                {canOperate &&
                  (room.roomStatus === RoomStatus.Available ||
                    room.roomStatus === RoomStatus.Dirty) && (
                    <button
                      type="button"
                      disabled={maintenanceMutation.isPending}
                      onClick={() =>
                        maintenanceMutation.mutate(
                          {
                            roomId: room.roomId,
                            roomNumber: room.roomNumber,
                            enableMaintenance: true,
                          },
                          { onSuccess: () => dispatch(closeRoomDetail()) }
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition disabled:opacity-60"
                    >
                      <WrenchIcon size={14} />
                      Đưa vào bảo trì
                    </button>
                  )}

                {canOperate && room.roomStatus === RoomStatus.Maintenance && (
                  <button
                    type="button"
                    disabled={maintenanceMutation.isPending}
                    onClick={() =>
                      maintenanceMutation.mutate(
                        {
                          roomId: room.roomId,
                          roomNumber: room.roomNumber,
                          enableMaintenance: false,
                        },
                        { onSuccess: () => dispatch(closeRoomDetail()) }
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-60"
                  >
                    <CheckIcon size={14} />
                    Hoàn tất bảo trì (Mở phòng)
                  </button>
                )}

                {canManage && (
                  <button
                    type="button"
                    disabled={deleteRoomMutation.isPending}
                    onClick={handleDeleteRoom}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition disabled:opacity-60"
                  >
                    <TrashIcon size={14} />
                    Xóa phòng
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Technical Identifiers */}
          <div className="space-y-2 pt-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Mã định danh hệ thống
            </h4>
            <div className="rounded-xl bg-ivory-50 border border-ivory-200 p-3.5 space-y-2 text-[11px] font-mono">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">RoomId</span>
                <span className="text-slate-700 truncate">{room.roomId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">RoomTypeId</span>
                <span className="text-slate-700 truncate">{room.roomTypeId}</span>
              </div>
              {room.currentBookingId && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">BookingId</span>
                  <span className="text-slate-700 truncate">{room.currentBookingId}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-5 border-t border-ivory-200 bg-ivory-50/60 flex items-center gap-3">
          {room.roomStatus === RoomStatus.Available && (
            <button
              type="button"
              onClick={() => {
                dispatch(closeRoomDetail());
                dispatch(openCheckInModal(room));
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold py-3 rounded-xl shadow-sm transition"
            >
              <LogInIcon size={16} />
              Làm thủ tục Check-in
            </button>
          )}

          {room.roomStatus === RoomStatus.Occupied && room.currentBookingId && (
            <button
              type="button"
              onClick={() => {
                dispatch(closeRoomDetail());
                dispatch(openCheckOutModal(room));
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold py-3 rounded-xl shadow-sm transition"
            >
              <LogOutIcon size={16} />
              Làm thủ tục Check-out
            </button>
          )}

          {room.roomStatus === RoomStatus.Dirty && (
            <button
              type="button"
              onClick={() =>
                cleanMutation.mutate(
                  { roomId: room.roomId, roomNumber: room.roomNumber },
                  { onSuccess: () => dispatch(closeRoomDetail()) }
                )
              }
              disabled={cleanMutation.isPending}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold py-3 rounded-xl shadow-sm transition disabled:opacity-60"
            >
              {cleanMutation.isPending ? (
                <SpinnerIcon size={16} />
              ) : (
                <SparklesIcon size={16} />
              )}
              Xác nhận đã dọn sạch
            </button>
          )}

          <button
            type="button"
            onClick={() => dispatch(closeRoomDetail())}
            className="px-4 py-3 rounded-xl border border-ivory-300 bg-white hover:bg-ivory-100 text-sm font-semibold text-slate-700 transition"
          >
            Đóng
          </button>
        </div>
      </div>

      <BookingFolioModal
        bookingId={folioBookingId}
        onClose={() => setFolioBookingId(null)}
      />

      <StayOperationsModal
        target={stayOpTarget}
        allRooms={allRooms}
        onClose={() => setStayOpTarget(null)}
        onSuccessClose={() => dispatch(closeRoomDetail())}
      />
    </div>
    </ModalPortal>
  );
};
