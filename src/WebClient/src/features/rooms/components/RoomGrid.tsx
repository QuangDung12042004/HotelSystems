import type { Room, RoomStatus } from '../types'

interface RoomGridProps {
  rooms: Room[]
}

const statusStyles: Record<RoomStatus, string> = {
  Available: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Occupied: 'border-blue-200 bg-blue-50 text-blue-700',
  Dirty: 'border-amber-200 bg-amber-50 text-amber-700',
  Maintenance: 'border-red-200 bg-red-50 text-red-700',
}

export const RoomGrid = ({ rooms }: RoomGridProps) => {
  if (rooms.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
        Không tìm thấy phòng phù hợp với bộ lọc.
      </div>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rooms.map((room) => (
        <article
          className={`rounded-2xl border-2 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${statusStyles[room.status]}`}
          key={room.id}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium opacity-75">Phòng</p>
              <h2 className="mt-1 text-3xl font-bold">{room.roomNumber}</h2>
            </div>
            <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold">
              {room.status}
            </span>
          </div>
          <div className="mt-6 flex items-end justify-between text-sm">
            <span className="font-medium">Tầng {room.floor}</span>
            <span className="font-semibold">
              {room.basePricePerNight.toLocaleString('vi-VN')} đ/đêm
            </span>
          </div>
        </article>
      ))}
    </div>
  )
}

