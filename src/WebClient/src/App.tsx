import React, { useEffect, useMemo } from 'react';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { useQueryClient } from '@tanstack/react-query';
import { useAppDispatch, useAppSelector } from './store';
import { logout, setCredentials, StaffUser } from './store/authSlice';
import { pushToast, setDefaultRoomTypeId } from './store/uiSlice';
import { ToastContainer } from './components/ToastContainer';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './features/auth/AuthScreen';
import { GuestPortal } from './features/guest/GuestPortal';
import { RegisterStaffModal } from './features/auth/RegisterStaffModal';
import { useRoomRackQuery, useRoomTypesQuery } from './features/rooms/api/roomQueries';
import {
  RoomRackItem,
  RoomStatus,
  RoomTypeOption,
} from './features/rooms/types/room.types';
import { RoomStatsBar } from './features/rooms/components/RoomStatsBar';
import { RoomFilter } from './features/rooms/components/RoomFilter';
import { RoomCard } from './features/rooms/components/RoomCard';
import { RoomTable } from './features/rooms/components/RoomTable';
import { RoomDetailDrawer } from './features/rooms/components/RoomDetailDrawer';
import { RoomTypesView } from './features/rooms/components/RoomTypesView';
import { BookingsWorkspaceView } from './features/bookings/BookingsWorkspaceView';
import { GuestsWorkspaceView } from './features/guests/GuestsWorkspaceView';
import { PosWorkspaceView } from './features/pos/PosWorkspaceView';
import { StaffWorkspaceView } from './features/staff/StaffWorkspaceView';
import { ReportsWorkspaceView } from './features/reports/ReportsWorkspaceView';
import { ActiveStaysWorkspaceView } from './features/stays/ActiveStaysWorkspaceView';
import { setActiveSection } from './store/uiSlice';
import { CreateRoomModal } from './features/rooms/components/CreateRoomModal';
import { CreateRoomTypeModal } from './features/rooms/components/CreateRoomTypeModal';
import { CheckInModal } from './features/rooms/components/CheckInModal';
import { CheckOutModal } from './features/rooms/components/CheckOutModal';
import { AlertCircleIcon, BedIcon, RefreshIcon } from './components/Icons';

export const App: React.FC = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);

  // Chuyển đổi mượt giữa Website Khách hàng (mặc định) và Cổng quản trị nhân viên (?portal=staff) qua nuqs
  const [portal, setPortal] = useQueryState('portal', parseAsString);

  // Lắng nghe sự kiện hết hạn Token (401) & sự kiện Refresh Token tự động từ axiosClient
  useEffect(() => {
    const handleUnauthorized = () => {
      dispatch(logout());
      queryClient.clear();
      dispatch(
        pushToast({
          variant: 'warning',
          title: 'Phiên đăng nhập đã hết hạn',
          description: 'Vui lòng đăng nhập lại để tiếp tục làm việc.',
        })
      );
    };
    const handleTokenRefreshed = (evt: Event) => {
      const refreshedUser = (evt as CustomEvent<StaffUser>).detail;
      if (refreshedUser?.accessToken) {
        dispatch(setCredentials(refreshedUser));
      }
    };
    window.addEventListener('asa-unauthorized', handleUnauthorized);
    window.addEventListener('asa-token-refreshed', handleTokenRefreshed);
    return () => {
      window.removeEventListener('asa-unauthorized', handleUnauthorized);
      window.removeEventListener('asa-token-refreshed', handleTokenRefreshed);
    };
  }, [dispatch, queryClient]);

  const isStaffPortal = portal === 'staff';

  return (
    <>
      {!isStaffPortal ? (
        <GuestPortal onOpenStaffPortal={() => setPortal('staff')} />
      ) : !isAuthenticated || !user ? (
        <AuthScreen onBackToGuest={() => setPortal(null)} />
      ) : (
        <AuthenticatedWorkspace onBackToGuest={() => setPortal(null)} />
      )}
      <ToastContainer />
    </>
  );
};

const AuthenticatedWorkspace: React.FC<{ onBackToGuest: () => void }> = ({
  onBackToGuest,
}) => {
  const dispatch = useAppDispatch();
  const { activeSection, viewMode, customRoomTypes } = useAppSelector(
    (state) => state.ui
  );

  // URL-synced filters qua nuqs (?floor=...&status=...&q=...&sort=...)
  const [floor, setFloor] = useQueryState('floor', parseAsInteger);
  const [status, setStatus] = useQueryState('status', parseAsInteger);
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
  const [sort, setSort] = useQueryState('sort', parseAsString.withDefault('room-asc'));

  // Query 1: Toàn bộ phòng không lọc -> phục vụ KPI tổng quan, danh sách tầng & hạng phòng
  const allRoomsQuery = useRoomRackQuery(null, null);
  const roomTypesQuery = useRoomTypesQuery();

  // Query 2: Danh sách phòng theo bộ lọc máy chủ (floor & status qua Dapper sp_GetRoomRack)
  const filteredServerQuery = useRoomRackQuery(
    floor,
    status,
    floor !== null || status !== null
  );

  const isFilteredByServer = floor !== null || status !== null;
  const activeQuery = isFilteredByServer ? filteredServerQuery : allRoomsQuery;

  const allRooms = useMemo(() => allRoomsQuery.data ?? [], [allRoomsQuery.data]);
  const serverRooms = useMemo(() => activeQuery.data ?? [], [activeQuery.data]);

  // Tổng hợp danh sách Hạng phòng từ GET /api/rooms/types + bổ sung từ phòng & hạng vừa tạo
  const roomTypes = useMemo<RoomTypeOption[]>(() => {
    const map = new Map<string, RoomTypeOption>();
    for (const rt of roomTypesQuery.data ?? []) {
      map.set(rt.id, rt);
    }
    for (const room of allRooms) {
      if (!map.has(room.roomTypeId)) {
        map.set(room.roomTypeId, {
          id: room.roomTypeId,
          code: room.roomTypeCode,
          name: room.roomTypeName,
          maxOccupancy: room.maxOccupancy,
          defaultPricePerNight: room.basePricePerNight,
        });
      }
    }
    for (const custom of customRoomTypes) {
      if (!map.has(custom.id)) {
        map.set(custom.id, custom);
      }
    }
    return Array.from(map.values());
  }, [roomTypesQuery.data, allRooms, customRoomTypes]);

  // Khám phá danh sách tầng thực tế từ DB
  const availableFloors = useMemo(() => {
    const set = new Set<number>(allRooms.map((r) => r.floor));
    return Array.from(set).sort((a, b) => a - b);
  }, [allRooms]);

  // Tự động chọn RoomTypeId mặc định cho CreateRoomModal
  useEffect(() => {
    if (roomTypes.length > 0) {
      dispatch(setDefaultRoomTypeId(roomTypes[0].id));
    }
  }, [roomTypes, dispatch]);

  // Áp dụng tìm kiếm nhanh (?q=) và sắp xếp (?sort=) trên client
  const displayedRooms = useMemo<RoomRackItem[]>(() => {
    const keyword = search.trim().toLowerCase();
    let list = serverRooms;

    if (keyword) {
      list = list.filter(
        (r) =>
          r.roomNumber.toLowerCase().includes(keyword) ||
          r.roomTypeName.toLowerCase().includes(keyword) ||
          r.roomTypeCode.toLowerCase().includes(keyword) ||
          (r.currentGuestName?.toLowerCase().includes(keyword) ?? false) ||
          (r.currentBookingCode?.toLowerCase().includes(keyword) ?? false)
      );
    }

    const sorted = [...list];
    switch (sort) {
      case 'price-asc':
        sorted.sort((a, b) => a.basePricePerNight - b.basePricePerNight);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.basePricePerNight - a.basePricePerNight);
        break;
      case 'status':
        sorted.sort(
          (a, b) =>
            a.roomStatus - b.roomStatus ||
            a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
        );
        break;
      case 'room-asc':
      default:
        sorted.sort((a, b) =>
          a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
        );
        break;
    }

    return sorted;
  }, [serverRooms, search, sort]);

  // Nhóm phòng theo tầng cho chế độ xem "Theo tầng"
  const roomsByFloor = useMemo(() => {
    const groups = new Map<number, RoomRackItem[]>();
    for (const room of displayedRooms) {
      const list = groups.get(room.floor) ?? [];
      list.push(room);
      groups.set(room.floor, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a - b);
  }, [displayedRooms]);

  const occupiedCount = allRooms.filter(
    (r) => r.roomStatus === RoomStatus.Occupied
  ).length;
  const occupancyRate =
    allRooms.length > 0 ? Math.round((occupiedCount / allRooms.length) * 100) : 0;

  return (
    <AppShell
      occupancyRate={occupancyRate}
      totalRooms={allRooms.length}
      occupiedRooms={occupiedCount}
      isFetching={allRoomsQuery.isFetching || filteredServerQuery.isFetching}
      onBackToGuestSite={onBackToGuest}
    >
      {activeSection === 'room-types' ? (
        <RoomTypesView roomTypes={roomTypes} allRooms={allRooms} />
      ) : activeSection === 'active-stays' ? (
        <ActiveStaysWorkspaceView allRooms={allRooms} />
      ) : activeSection === 'bookings' ? (
        <BookingsWorkspaceView allRooms={allRooms} />
      ) : activeSection === 'guests' ? (
        <GuestsWorkspaceView />
      ) : activeSection === 'pos' ? (
        <PosWorkspaceView allRooms={allRooms} />
      ) : activeSection === 'staff' ? (
        <StaffWorkspaceView />
      ) : activeSection === 'reports' ? (
        <ReportsWorkspaceView />
      ) : (
        <div className="animate-fade-up">
          {/* Interactive Status KPI Strip */}
          <RoomStatsBar allRooms={allRooms} isLoading={allRoomsQuery.isLoading} />

          {occupiedCount > 0 && (
            <div className="mb-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-emerald-950">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  Hiện có <strong>{occupiedCount} phòng đang hoạt động</strong> (đang có khách lưu trú &amp; phát sinh hóa đơn).
                </span>
              </div>
              <button
                type="button"
                onClick={() => dispatch(setActiveSection('active-stays'))}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
              >
                Mở bảng Thanh toán &amp; Trả phòng nhanh →
              </button>
            </div>
          )}

          {/* URL-Synced Filter Toolbar (nuqs) */}
          <RoomFilter
            availableFloors={availableFloors}
            resultCount={displayedRooms.length}
            totalCount={allRooms.length}
          />

          {/* Loading Skeleton */}
          {activeQuery.isLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border border-ivory-200 p-5 space-y-4 animate-pulse"
                >
                  <div className="flex justify-between">
                    <div className="h-7 w-20 rounded-lg bg-ivory-200" />
                    <div className="h-6 w-20 rounded-full bg-ivory-200" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-4 w-3/4 rounded bg-ivory-200" />
                    <div className="h-4 w-1/2 rounded bg-ivory-100" />
                  </div>
                  <div className="h-14 rounded-xl bg-ivory-100" />
                  <div className="h-9 rounded-xl bg-ivory-200" />
                </div>
              ))}
            </div>
          )}

          {/* Error Banner */}
          {activeQuery.isError && (
            <div className="rounded-2xl bg-white border border-rose-200 shadow-soft p-8 text-center max-w-lg mx-auto my-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircleIcon size={24} />
              </div>
              <h3 className="text-base font-bold text-obsidian-900">
                Không thể tải sơ đồ phòng
              </h3>
              <p className="text-sm text-rose-700">
                {(activeQuery.error as Error).message}
              </p>
              <button
                type="button"
                onClick={() => activeQuery.refetch()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold transition"
              >
                <RefreshIcon size={14} />
                Thử tải lại
              </button>
            </div>
          )}

          {/* Empty State */}
          {!activeQuery.isLoading &&
            !activeQuery.isError &&
            displayedRooms.length === 0 && (
              <div className="rounded-2xl bg-white border border-ivory-200 shadow-soft p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-ivory-100 text-slate-400 flex items-center justify-center mx-auto">
                  <BedIcon size={24} />
                </div>
                <h3 className="text-base font-bold text-obsidian-900">
                  Không tìm thấy phòng phù hợp
                </h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Thử thay đổi bộ lọc tầng, trạng thái hoặc từ khóa tìm kiếm để xem các phòng khác.
                </p>
                {(floor !== null || status !== null || search) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFloor(null);
                      setStatus(null);
                      setSearch(null);
                      setSort(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 text-white text-xs font-semibold hover:bg-obsidian-800 transition"
                  >
                    Đặt lại toàn bộ bộ lọc
                  </button>
                )}
              </div>
            )}

          {/* Main Room Rack Views */}
          {!activeQuery.isLoading &&
            !activeQuery.isError &&
            displayedRooms.length > 0 && (
              <>
                {viewMode === 'grid' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {displayedRooms.map((room) => (
                      <RoomCard key={room.roomId} room={room} />
                    ))}
                  </div>
                )}

                {viewMode === 'floor' && (
                  <div className="space-y-7">
                    {roomsByFloor.map(([floorNumber, floorRooms]) => {
                      const floorAvail = floorRooms.filter(
                        (r) => r.roomStatus === RoomStatus.Available
                      ).length;
                      return (
                        <section key={floorNumber} className="space-y-3.5">
                          <div className="flex items-center justify-between pb-2 border-b border-ivory-200">
                            <div className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-xl bg-obsidian-900 text-champagne-400 font-mono text-xs font-bold flex items-center justify-center">
                                F{floorNumber}
                              </span>
                              <div>
                                <h2 className="text-sm font-bold text-obsidian-900">
                                  Tầng {floorNumber}
                                </h2>
                                <p className="text-[11px] text-slate-500 tabular-nums">
                                  {floorRooms.length} phòng · {floorAvail} sẵn sàng
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {floorRooms.map((room) => (
                              <RoomCard key={room.roomId} room={room} />
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}

                {viewMode === 'table' && <RoomTable rooms={displayedRooms} />}
              </>
            )}
        </div>
      )}

      {/* Global Operational Modals & Detail Drawer */}
      <CreateRoomModal roomTypes={roomTypes} />
      <CreateRoomTypeModal />
      <CheckInModal />
      <CheckOutModal />
      <RoomDetailDrawer roomTypes={roomTypes} allRooms={allRooms} />
      <RegisterStaffModal />
    </AppShell>
  );
};

export default App;
