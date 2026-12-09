import React, { useState } from 'react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { useAppSelector } from '../../store';
import { isAdminOrManager } from '../../store/authSlice';
import { RoomRackItem } from '../rooms/types/room.types';
import {
  POS_ALL_MENU_KEY,
  POS_MENU_KEY,
  POS_ORDERS_KEY,
  POS_SUMMARY_KEY,
  usePosSummaryQuery,
  useRetryAllFailedPosOrdersMutation,
} from './api/posQueries';
import { PosKpiStrip } from './components/PosKpiStrip';
import { PosMenuTab } from './components/PosMenuTab';
import { PosOrdersTab } from './components/PosOrdersTab';
import { PosSellTab } from './components/PosSellTab';
import {
  CoffeeIcon,
  RefreshIcon,
  SlidersIcon,
  UtensilsIcon,
} from '../../components/Icons';

interface PosWorkspaceViewProps {
  allRooms: RoomRackItem[];
}

export const PosWorkspaceView: React.FC<PosWorkspaceViewProps> = ({ allRooms }) => {
  const queryClient = useQueryClient();
  const user = useAppSelector((state) => state.auth.user);
  const canManage = isAdminOrManager(user?.role);

  const [posTab, setPosTab] = useState<'sell' | 'orders' | 'menu'>('sell');

  const summaryQuery = usePosSummaryQuery();
  const retryAllFailedMutation = useRetryAllFailedPosOrdersMutation();
  const isFetchingPos =
    useIsFetching({ queryKey: POS_MENU_KEY }) +
      useIsFetching({ queryKey: POS_ORDERS_KEY }) +
      useIsFetching({ queryKey: POS_SUMMARY_KEY }) >
    0;

  const summary = summaryQuery.data;
  const activeKitchenCount =
    (summary?.pendingOrders ?? 0) +
    (summary?.preparingOrders ?? 0) +
    (summary?.servedOrders ?? 0);

  const handleSyncPos = () => {
    void queryClient.invalidateQueries({ queryKey: POS_MENU_KEY });
    void queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
    void queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });
    if (canManage && posTab === 'menu') {
      void queryClient.invalidateQueries({ queryKey: POS_ALL_MENU_KEY });
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <PosKpiStrip
        summary={summary}
        activeKitchenCount={activeKitchenCount}
        isRetryingAll={retryAllFailedMutation.isPending}
        onRetryAllFailed={() => retryAllFailedMutation.mutate()}
      />

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-ivory-200 shadow-soft">
          <button
            type="button"
            onClick={() => setPosTab('sell')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              posTab === 'sell'
                ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                : 'text-slate-600 hover:text-obsidian-900'
            }`}
          >
            <CoffeeIcon size={14} />
            Bán hàng (POS)
          </button>

          <button
            type="button"
            onClick={() => setPosTab('orders')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              posTab === 'orders'
                ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                : 'text-slate-600 hover:text-obsidian-900'
            }`}
          >
            <UtensilsIcon size={14} />
            Bếp &amp; Quản lý đơn
            {activeKitchenCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-champagne-500 text-obsidian-950 text-[10px] font-extrabold tabular-nums">
                {activeKitchenCount}
              </span>
            )}
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setPosTab('menu')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                posTab === 'menu'
                  ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                  : 'text-slate-600 hover:text-obsidian-900'
              }`}
            >
              <SlidersIcon size={14} />
              Quản lý thực đơn
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleSyncPos}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-50 text-xs font-semibold text-obsidian-900 shadow-soft transition"
        >
          <RefreshIcon
            size={14}
            className={isFetchingPos ? 'animate-spin text-champagne-600' : ''}
          />
          Đồng bộ POS
        </button>
      </div>

      {posTab === 'menu' && canManage ? (
        <PosMenuTab />
      ) : posTab === 'orders' ? (
        <PosOrdersTab />
      ) : (
        <PosSellTab
          allRooms={allRooms}
          onOpenOrdersTab={() => setPosTab('orders')}
        />
      )}
    </div>
  );
};
