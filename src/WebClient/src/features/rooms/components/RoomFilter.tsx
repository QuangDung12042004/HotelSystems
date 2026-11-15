import { useMemo } from 'react'
import { useQueryState } from 'nuqs'

import { RoomGrid } from './RoomGrid'
import type { Room } from '../types'
import { roomStatuses } from '../types'

interface RoomFilterProps {
  rooms: Room[]
}

export const RoomFilter = ({ rooms }: RoomFilterProps) => {
  const [floor, setFloor] = useQueryState('floor')
  const [status, setStatus] = useQueryState('status')

  const filteredRooms = useMemo(
    () =>
      rooms.filter(
        (room) =>
          (!floor || room.floor.toString() === floor) &&
          (!status || room.status === status),
      ),
    [floor, rooms, status],
  )

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold text-slate-700">
          Tầng
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            onChange={(event) => setFloor(event.target.value || null)}
            value={floor ?? ''}
          >
            <option value="">Tất cả tầng</option>
            <option value="1">Tầng 1</option>
            <option value="2">Tầng 2</option>
            <option value="3">Tầng 3</option>
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold text-slate-700">
          Trạng thái
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            onChange={(event) => setStatus(event.target.value || null)}
            value={status ?? ''}
          >
            <option value="">Tất cả trạng thái</option>
            {roomStatuses.map((roomStatus) => (
              <option key={roomStatus} value={roomStatus}>
                {roomStatus}
              </option>
            ))}
          </select>
        </label>
      </div>
      <RoomGrid rooms={filteredRooms} />
    </section>
  )
}

