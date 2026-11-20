import React from 'react';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { useAppDispatch, useAppSelector } from '../../../store';
import { RoomViewMode, setViewMode } from '../../../store/uiSlice';
import { ROOM_STATUS_META, RoomStatus } from '../types/room.types';
import {
    BuildingFloorsIcon,
    CloseIcon,
    GridIcon,
    LinkIcon,
    ListIcon,
    SearchIcon,
    SlidersIcon,
} from '../../../components/Icons';

interface RoomFilterProps {
    availableFloors: number[];
    resultCount: number;
    totalCount: number;
}

export type RoomSortKey = 'room-asc' | 'price-asc' | 'price-desc' | 'status';

export const RoomFilter: React.FC<RoomFilterProps> = ({
    availableFloors,
    resultCount,
    totalCount,
}) => {
    const dispatch = useAppDispatch();
    const viewMode = useAppSelector((state) => state.ui.viewMode);

    // Đồng bộ toàn bộ bộ lọc trực tiếp lên thanh URL trình duyệt với nuqs
    const [floor, setFloor] = useQueryState('floor', parseAsInteger);
    const [status, setStatus] = useQueryState('status', parseAsInteger);
    const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
    const [sort, setSort] = useQueryState('sort', parseAsString.withDefault('room-asc'));

    const floorsToShow = availableFloors.length > 0 ? availableFloors : [1, 2, 3];

    const hasActiveFilters =
        floor !== null || status !== null || search.trim() !== '' || sort !== 'room-asc';

    const clearAllFilters = () => {
        setFloor(null);
        setStatus(null);
        setSearch(null);
        setSort(null);
    };

    const viewOptions: Array<{ mode: RoomViewMode; label: string; icon: React.ReactNode }> = [
        { mode: 'grid', label: 'Lưới thẻ', icon: <GridIcon size={15} /> },
        { mode: 'floor', label: 'Theo tầng', icon: <BuildingFloorsIcon size={15} /> },
        { mode: 'table', label: 'Bảng', icon: <ListIcon size={15} /> },
    ];

    const statusOptions = [
        RoomStatus.Available,
        RoomStatus.Occupied,
        RoomStatus.Dirty,
        RoomStatus.Maintenance,
    ];

    return (
        <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 sm:p-5 mb-6 space-y-4">
            {/* Row 1: Search + Sort + View Mode Switcher */}
            <div className="flex flex-col md:flex-row md:items-center gap-3">
                {/* URL-Synced Search Box */}
                <div className="relative flex-1">
                    <SearchIcon
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value || null)}
                        placeholder="Tìm theo số phòng, tên khách, mã booking, hạng phòng..."
                        className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 text-sm outline-none transition placeholder:text-slate-400"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch(null)}
                            aria-label="Xóa từ khóa"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-obsidian-900 hover:bg-ivory-200/70 transition"
                        >
                            <CloseIcon size={14} />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Sort Dropdown */}
                    <div className="relative flex items-center">
                        <SlidersIcon
                            size={14}
                            className="absolute left-3 text-slate-400 pointer-events-none"
                        />
                        <select
                            value={sort}
                            onChange={(e) =>
                                setSort(e.target.value === 'room-asc' ? null : e.target.value)
                            }
                            aria-label="Sắp xếp phòng"
                            className="pl-8 pr-8 py-2.5 rounded-xl border border-ivory-200 bg-ivory-50/70 hover:bg-white text-xs font-semibold text-obsidian-900 focus:border-obsidian-900 outline-none transition cursor-pointer"
                        >
                            <option value="room-asc">Số phòng tăng dần</option>
                            <option value="status">Nhóm theo trạng thái</option>
                            <option value="price-asc">Giá thấp → cao</option>
                            <option value="price-desc">Giá cao → thấp</option>
                        </select>
                    </div>

                    {/* Redux View Switcher */}
                    <div className="inline-flex p-1 rounded-xl bg-ivory-100 border border-ivory-200">
                        {viewOptions.map((opt) => (
                            <button
                                key={opt.mode}
                                type="button"
                                onClick={() => dispatch(setViewMode(opt.mode))}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === opt.mode
                                        ? 'bg-white text-obsidian-900 shadow-sm'
                                        : 'text-slate-500 hover:text-obsidian-900'
                                    }`}
                            >
                                {opt.icon}
                                <span className="hidden sm:inline">{opt.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Row 2: Floor Pills + Status Chips + URL Sync Badge */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-ivory-100">
                <div className="flex flex-wrap items-center gap-4">
                    {/* Floor Pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                            Tầng:
                        </span>
                        <button
                            type="button"
                            onClick={() => setFloor(null)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${floor === null
                                    ? 'bg-obsidian-900 text-white shadow-sm'
                                    : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200/80'
                                }`}
                        >
                            Tất cả
                        </button>
                        {floorsToShow.map((f) => (
                            <button
                                key={f}
                                type="button"
                                onClick={() => setFloor(floor === f ? null : f)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition ${floor === f
                                        ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                                        : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200/80'
                                    }`}
                            >
                                Tầng {f}
                            </button>
                        ))}
                    </div>

                    <span className="hidden md:block w-px h-5 bg-ivory-200" />

                    {/* Status Chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                            Trạng thái:
                        </span>
                        {statusOptions.map((st) => {
                            const meta = ROOM_STATUS_META[st];
                            const active = status === st;
                            return (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setStatus(active ? null : st)}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${active
                                            ? `${meta.badge} ring-2 ${meta.ring}`
                                            : 'bg-ivory-50 text-slate-600 border border-ivory-200 hover:bg-ivory-100'
                                        }`}
                                >
                                    <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                                    {meta.shortLabel}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Right: Count + URL Sync Indicator + Clear */}
                <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-500 tabular-nums">
                        Hiển thị <strong className="text-obsidian-900">{resultCount}</strong> / {totalCount} phòng
                    </span>

                    {hasActiveFilters && (
                        <>
                            <span
                                title="Bộ lọc đang được đồng bộ trên URL bằng nuqs — có thể sao chép link để chia sẻ"
                                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-champagne-100/80 text-champagne-600 font-medium text-[11px]"
                            >
                                <LinkIcon size={11} />
                                URL synced
                            </span>
                            <button
                                type="button"
                                onClick={clearAllFilters}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold transition"
                            >
                                <CloseIcon size={13} />
                                Xóa lọc
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
