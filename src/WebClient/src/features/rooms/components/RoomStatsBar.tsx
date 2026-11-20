import React from 'react';
import { useQueryState, parseAsInteger } from 'nuqs';
import { RoomRackItem, RoomStatus } from '../types/room.types';
import {
  BedIcon,
  HotelIcon,
  KeyIcon,
  SparklesIcon,
  WrenchIcon,
} from '../../../components/Icons';

interface RoomStatsBarProps {
  allRooms: RoomRackItem[];
  isLoading: boolean;
}

export const RoomStatsBar: React.FC<RoomStatsBarProps> = ({ allRooms, isLoading }) => {
  const [activeStatus, setActiveStatus] = useQueryState('status', parseAsInteger);

  const total = allRooms.length;
  const available = allRooms.filter((r) => r.roomStatus === RoomStatus.Available).length;
  const occupied = allRooms.filter((r) => r.roomStatus === RoomStatus.Occupied).length;
  const dirty = allRooms.filter((r) => r.roomStatus === RoomStatus.Dirty).length;
  const maintenance = allRooms.filter((r) => r.roomStatus === RoomStatus.Maintenance).length;
  const occupancyPct = total > 0 ? Math.round((occupied / total) * 100) : 0;

  const cards: Array<{
    key: string;
    label: string;
    count: number;
    subtext: string;
    filterValue: number | null;
    icon: React.ReactNode;
    accentBg: string;
    accentText: string;
    activeRing: string;
  }> = [
    {
      key: 'all',
      label: 'Tổng phòng',
      count: total,
      subtext: `Lấp đầy ${occupancyPct}%`,
      filterValue: null,
      icon: <HotelIcon size={18} />,
      accentBg: 'bg-obsidian-900 text-champagne-400',
      accentText: 'text-obsidian-900',
      activeRing: 'ring-2 ring-obsidian-900 border-obsidian-900',
    },
    {
      key: 'available',
      label: 'Trống — Sẵn sàng',
      count: available,
      subtext: 'Có thể nhận khách',
      filterValue: RoomStatus.Available,
      icon: <BedIcon size={18} />,
      accentBg: 'bg-emerald-50 text-emerald-600',
      accentText: 'text-emerald-700',
      activeRing: 'ring-2 ring-emerald-500 border-emerald-400',
    },
    {
      key: 'occupied',
      label: 'Đang có khách',
      count: occupied,
      subtext: 'Đang lưu trú',
      filterValue: RoomStatus.Occupied,
      icon: <KeyIcon size={18} />,
      accentBg: 'bg-rose-50 text-rose-600',
      accentText: 'text-rose-700',
      activeRing: 'ring-2 ring-rose-500 border-rose-400',
    },
    {
      key: 'dirty',
      label: 'Chờ dọn phòng',
      count: dirty,
      subtext: 'Cần buồng phòng',
      filterValue: RoomStatus.Dirty,
      icon: <SparklesIcon size={18} />,
      accentBg: 'bg-amber-50 text-amber-600',
      accentText: 'text-amber-700',
      activeRing: 'ring-2 ring-amber-500 border-amber-400',
    },
    {
      key: 'maintenance',
      label: 'Đang bảo trì',
      count: maintenance,
      subtext: 'Tạm ngưng phục vụ',
      filterValue: RoomStatus.Maintenance,
      icon: <WrenchIcon size={18} />,
      accentBg: 'bg-slate-100 text-slate-600',
      accentText: 'text-slate-700',
      activeRing: 'ring-2 ring-slate-500 border-slate-400',
    },
  ];

  return (
    <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5 mb-6">
      {cards.map((card) => {
        const isSelected =
          card.filterValue === null
            ? activeStatus === null
            : activeStatus === card.filterValue;

        return (
          <button
            key={card.key}
            type="button"
            onClick={() =>
              setActiveStatus(
                card.filterValue === null
                  ? null
                  : activeStatus === card.filterValue
                    ? null
                    : card.filterValue
              )
            }
            className={`text-left rounded-2xl bg-white p-4 border shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated ${
              isSelected ? card.activeRing : 'border-ivory-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold text-slate-500 truncate">
                {card.label}
              </span>
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.accentBg}`}
              >
                {card.icon}
              </div>
            </div>

            {isLoading ? (
              <div className="h-8 w-14 rounded-lg bg-ivory-200 animate-pulse mb-1.5" />
            ) : (
              <div
                className={`text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight ${card.accentText}`}
              >
                {card.count}
              </div>
            )}

            <p className="text-[11px] text-slate-400 font-medium mt-1 truncate">
              {card.subtext}
            </p>
          </button>
        );
      })}
    </section>
  );
};
