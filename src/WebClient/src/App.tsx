import './index.css'

import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import {
  closeCreateRoomModal,
  openCreateRoomModal,
  type AppDispatch,
  type RootState,
} from './store'
import { CreateRoomModal } from './features/rooms/components/CreateRoomModal'
import { RoomFilter } from './features/rooms/components/RoomFilter'
import { sampleRooms } from './features/rooms/data/rooms'
import type { Room } from './features/rooms/types'

const App = () => {
  const dispatch = useDispatch<AppDispatch>()
  const isCreateRoomModalOpen = useSelector(
    (state: RootState) => state.ui.isCreateRoomModalOpen,
  )
  const [rooms, setRooms] = useState<Room[]>(sampleRooms)

  const handleCreateRoom = (room: Omit<Room, 'id'>) => {
    setRooms((currentRooms) => [
      { ...room, id: `room-${currentRooms.length + 1}` },
      ...currentRooms,
    ])
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
              Front Office
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Mini Room Rack
            </h1>
          </div>
          <button
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            onClick={() => dispatch(openCreateRoomModal())}
            type="button"
          >
            + Tạo phòng mới
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Danh sách phòng</h2>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi nhanh tình trạng phòng theo tầng và trạng thái.
          </p>
        </div>
        <RoomFilter rooms={rooms} />
      </main>

      {isCreateRoomModalOpen && (
        <CreateRoomModal
          onClose={() => dispatch(closeCreateRoomModal())}
          onCreate={handleCreateRoom}
        />
      )}
    </div>
  )
}

export default App
