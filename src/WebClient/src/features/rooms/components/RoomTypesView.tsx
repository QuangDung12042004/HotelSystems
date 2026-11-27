import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { isAdminOrManager } from '../../../store/authSlice';
import {
  openCreateRoomModal,
  openCreateRoomTypeModal,
} from '../../../store/uiSlice';
import { useUpdateRoomTypeMutation } from '../api/roomQueries';
import { RoomRackItem, RoomStatus, RoomTypeOption } from '../types/room.types';
import { formatVnd } from '../../../utils/format';
import {
  BedIcon,
  CheckIcon,
  CloseIcon,
  LayersIcon,
  PlusIcon,
  SlidersIcon,
  SpinnerIcon,
  UsersIcon,
} from '../../../components/Icons';

interface RoomTypesViewProps {
  roomTypes: RoomTypeOption[];
  allRooms: RoomRackItem[];
}

export const RoomTypesView: React.FC<RoomTypesViewProps> = ({
  roomTypes,
  allRooms,
}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const canManage = isAdminOrManager(user?.role);

  const updateRoomTypeMutation = useUpdateRoomTypeMutation();

  const [editingType, setEditingType] = useState<RoomTypeOption | null>(null);
  const [editName, setEditName] = useState('');
  const [editMaxOccupancy, setEditMaxOccupancy] = useState(2);
  const [editDefaultPrice, setEditDefaultPrice] = useState(0);

  const openEdit = (rt: RoomTypeOption) => {
    setEditingType(rt);
    setEditName(rt.name);
    setEditMaxOccupancy(rt.maxOccupancy);
    setEditDefaultPrice(rt.defaultPricePerNight);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingType || !editName.trim() || editMaxOccupancy < 1 || editDefaultPrice < 0) {
      return;
    }

    updateRoomTypeMutation.mutate(
      {
        roomTypeId: editingType.id,
        name: editName.trim(),
        maxOccupancy: editMaxOccupancy,
        defaultPricePerNight: editDefaultPrice,
      },
      {
        onSuccess: () => setEditingType(null),
      }
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Intro Banner */}
      <div className="rounded-2xl bg-obsidian-950 text-white p-6 sm:p-8 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="absolute inset-0 architectural-grid opacity-50 pointer-events-none" />
        <div className="relative z-10 space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-champagne-400">
            <LayersIcon size={14} />
            Cấu trúc hạng phòng
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-white">
            Danh mục Hạng phòng &amp; Biểu giá niêm yết
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl">
            Quản lý các hạng phòng tiêu chuẩn của khách sạn và gán nhanh khi khởi tạo phòng vật lý mới.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => dispatch(openCreateRoomTypeModal())}
            className="relative z-10 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-champagne-500 hover:bg-champagne-400 text-obsidian-950 font-bold text-sm shadow-gold-glow transition shrink-0"
          >
            <PlusIcon size={16} />
            Tạo hạng phòng mới
          </button>
        )}
      </div>

      {/* Room Types Grid */}
      {roomTypes.length === 0 ? (
        <div className="rounded-2xl bg-white border border-ivory-200 p-12 text-center">
          <LayersIcon size={28} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm font-semibold text-obsidian-900">
            Chưa có hạng phòng nào được ghi nhận
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Nhấn “Tạo hạng phòng mới” để thiết lập hạng phòng đầu tiên cho khách sạn.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {roomTypes.map((type) => {
            const typeRooms = allRooms.filter((r) => r.roomTypeId === type.id);
            const availableCount = typeRooms.filter(
              (r) => r.roomStatus === RoomStatus.Available
            ).length;

            return (
              <div
                key={type.id}
                className="rounded-2xl bg-white border border-ivory-200 shadow-soft hover:shadow-elevated transition-all p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <span className="inline-block font-mono text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded-lg bg-obsidian-900 text-champagne-300 mb-2">
                        {type.code}
                      </span>
                      <h3 className="text-lg font-bold text-obsidian-900">
                        {type.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openEdit(type)}
                          title={`Chỉnh sửa hạng ${type.code}`}
                          className="p-2 rounded-xl border border-ivory-200 text-slate-500 hover:text-obsidian-900 hover:bg-ivory-100 transition"
                        >
                          <SlidersIcon size={15} />
                        </button>
                      )}
                      <div className="w-10 h-10 rounded-xl bg-ivory-100 text-champagne-600 flex items-center justify-center">
                        <BedIcon size={20} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-4 border-y border-ivory-100">
                    <div>
                      <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                        Giá tham chiếu
                      </div>
                      <div className="text-base font-extrabold text-obsidian-900 font-mono tabular-nums mt-0.5">
                        {formatVnd(type.defaultPricePerNight)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                        Sức chứa tối đa
                      </div>
                      <div className="text-base font-extrabold text-obsidian-900 inline-flex items-center gap-1.5 mt-0.5">
                        <UsersIcon size={15} className="text-champagne-600" />
                        {type.maxOccupancy} khách
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Tổng <strong className="text-obsidian-900">{typeRooms.length}</strong> phòng
                    </span>
                    <span className="text-emerald-700 font-semibold">
                      {availableCount} phòng sẵn sàng
                    </span>
                  </div>

                  <div className="mt-3 px-2.5 py-1.5 rounded-lg bg-ivory-50 border border-ivory-200 font-mono text-[10px] text-slate-400 truncate">
                    ID: {type.id}
                  </div>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => dispatch(openCreateRoomModal(type.id))}
                    className="mt-5 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-obsidian-900/15 bg-ivory-50 hover:bg-obsidian-900 hover:text-white text-obsidian-900 text-xs font-semibold transition"
                  >
                    <PlusIcon size={14} />
                    Thêm phòng thuộc hạng {type.code}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit RoomType Modal */}
      {editingType && (
        <div
          className="fixed inset-0 z-50 bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingType(null)}
        >
          <div
            className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-obsidian-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  Chỉnh sửa hạng phòng — {editingType.code}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Cập nhật tên hạng phòng, sức chứa và giá niêm yết mặc định
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingType(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Tên hạng phòng
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Sức chứa tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={editMaxOccupancy}
                    onChange={(e) => setEditMaxOccupancy(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Giá mặc định (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    required
                    value={editDefaultPrice}
                    onChange={(e) => setEditDefaultPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={() => setEditingType(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={updateRoomTypeMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {updateRoomTypeMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <CheckIcon size={14} />
                  )}
                  Lưu hạng phòng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
