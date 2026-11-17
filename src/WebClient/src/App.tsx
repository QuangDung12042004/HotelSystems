import React, { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { useQueryState, parseAsInteger } from 'nuqs';
import { openCreateRoomModal, setDefaultRoomTypeId } from './store/uiSlice';
import { useRoomRackQuery } from '../src/features/rooms/types/api/roomQueries';
import { RoomFilter } from './features/rooms/components/RoomFilter';
import { RoomCard } from './features/rooms/components/RoomCard';
import { CreateRoomModal } from './features/rooms/components/CreateRoomModal';

export const App: React.FC = () => {
  const dispatch = useDispatch();

  // Đọc tham số lọc từ URL thông qua nuqs
  const [floor] = useQueryState('floor', parseAsInteger);
  const [status] = useQueryState('status', parseAsInteger);

  // Truyền thẳng biến lọc từ URL vào TanStack Query
  const { data: rooms, isLoading, isError, error } = useRoomRackQuery(floor, status);

  // Tự động lấy RoomTypeId của phòng đầu tiên (nếu có) làm mặc định cho Modal tạo phòng mới
  useEffect(() => {
    if (rooms && rooms.length > 0) {
      dispatch(setDefaultRoomTypeId(rooms[0].roomTypeId));
    }
  }, [rooms, dispatch]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Thanh Header */}
      <header className="bg-slate-900 text-white px-6 py-4 shadow-md flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight">ASA_PMS — Sơ Đồ Phòng Lễ Tân</h1>
          <p className="text-xs text-slate-400">
            React + TanStack Query + nuqs + Redux + .NET 8 CQRS/Dapper
          </p>
        </div>
        <button
          onClick={() => dispatch(openCreateRoomModal())}
          className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
        >
          + Tạo Phòng Mới
        </button>
      </header>

      {/* Nội dung chính */}
      <main className="max-w-6xl mx-auto p-6">
        <RoomFilter />

        {isLoading && (
          <div className="text-center py-12 text-slate-500 font-medium">
            Đang tải sơ đồ phòng từ Stored Procedure sp_GetRoomRack...
          </div>
        )}

        {isError && (
          <div className="bg-red-50 border border-red-300 text-red-700 p-4 rounded-lg">
            <p className="font-bold">Lỗi kết nối Backend:</p>
            <p className="text-sm">{(error as Error).message}</p>
          </div>
        )}

        {!isLoading && !isError && rooms && rooms.length === 0 && (
          <div className="text-center py-12 bg-white rounded-lg border border-dashed border-slate-300 text-slate-500">
            Chưa có phòng nào thỏa mãn bộ lọc. Hãy bấm "+ Tạo Phòng Mới" ở góc trên bên phải!
          </div>
        )}

        {!isLoading && !isError && rooms && rooms.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <RoomCard key={room.roomId} room={room} />
            ))}
          </div>
        )}
      </main>

      <CreateRoomModal />
    </div>
  );
};

export default App;