import React, { useMemo, useState } from 'react';
import {
  useAllPosMenuQuery,
  useCreateMenuItemMutation,
  useDeleteMenuItemMutation,
  useToggleMenuAvailabilityMutation,
  useUpdateMenuItemMutation,
} from '../api/posQueries';
import { MENU_CATEGORIES, MenuItem } from '../types/pos.types';
import { formatVnd } from '../../../utils/format';
import {
  CheckIcon,
  CloseIcon,
  PlusIcon,
  SlidersIcon,
  SpinnerIcon,
  TrashIcon,
} from '../../../components/Icons';

export const PosMenuTab: React.FC = () => {
  const allMenuQuery = useAllPosMenuQuery(true);
  const createMenuMutation = useCreateMenuItemMutation();
  const updateMenuMutation = useUpdateMenuItemMutation();
  const toggleMenuMutation = useToggleMenuAvailabilityMutation();
  const deleteMenuMutation = useDeleteMenuItemMutation();

  const [menuMgmtCategoryFilter, setMenuMgmtCategoryFilter] = useState<string>('Tất cả');
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Món chính');
  const [newPrice, setNewPrice] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [editMenuName, setEditMenuName] = useState('');
  const [editMenuCategory, setEditMenuCategory] = useState('Món chính');
  const [editMenuPrice, setEditMenuPrice] = useState(0);
  const [editMenuDescription, setEditMenuDescription] = useState('');

  const allMenuItems = useMemo(() => allMenuQuery.data ?? [], [allMenuQuery.data]);
  const filteredAllMenu = useMemo(() => {
    if (menuMgmtCategoryFilter === 'Tất cả') return allMenuItems;
    return allMenuItems.filter((m) => m.category === menuMgmtCategoryFilter);
  }, [allMenuItems, menuMgmtCategoryFilter]);

  const handleCreateMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(newPrice);
    if (!newCode.trim() || !newName.trim() || Number.isNaN(priceNum) || priceNum < 0) return;

    createMenuMutation.mutate(
      {
        code: newCode.trim().toUpperCase(),
        name: newName.trim(),
        price: priceNum,
        category: newCategory.trim() || 'Món chính',
        description: newDescription.trim() || null,
      },
      {
        onSuccess: () => {
          setNewCode('');
          setNewName('');
          setNewPrice('');
          setNewDescription('');
        },
      }
    );
  };

  const startEditMenu = (item: MenuItem) => {
    setEditingMenuId(item.id);
    setEditMenuName(item.name);
    setEditMenuCategory(item.category || 'Món chính');
    setEditMenuPrice(item.price);
    setEditMenuDescription(item.description ?? '');
  };

  const saveEditMenu = (id: string) => {
    if (!editMenuName.trim() || editMenuPrice < 0) return;
    updateMenuMutation.mutate(
      {
        id,
        name: editMenuName.trim(),
        price: editMenuPrice,
        category: editMenuCategory.trim() || 'Món chính',
        description: editMenuDescription.trim() || null,
      },
      { onSuccess: () => setEditingMenuId(null) }
    );
  };

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-obsidian-900">
          Thêm món ăn / thức uống mới vào thực đơn
        </h2>

        <form
          onSubmit={handleCreateMenuItem}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Mã món *
            </label>
            <input
              type="text"
              required
              placeholder="VD: HS-03"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs font-mono uppercase bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Danh mục
            </label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
            >
              {MENU_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Tên món *
            </label>
            <input
              type="text"
              required
              placeholder="VD: Cà phê sữa đá"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Đơn giá (VNĐ) *
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              required
              placeholder="35000"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Mô tả món ăn
            </label>
            <input
              type="text"
              placeholder="Nguyên liệu, hương vị..."
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
            />
          </div>

          <div className="sm:col-span-12 flex justify-end pt-1">
            <button
              type="submit"
              disabled={createMenuMutation.isPending}
              className="py-2.5 px-5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60 transition"
            >
              {createMenuMutation.isPending ? (
                <SpinnerIcon size={14} />
              ) : (
                <PlusIcon size={14} className="text-champagne-400" />
              )}
              Thêm món vào thực đơn
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
        <div className="px-6 py-4 border-b border-ivory-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-obsidian-900">
              Danh sách toàn bộ thực đơn ({filteredAllMenu.length}/{allMenuItems.length} món)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['Tất cả', ...MENU_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setMenuMgmtCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                  menuMgmtCategoryFilter === cat
                    ? 'bg-obsidian-900 text-champagne-200'
                    : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {allMenuQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">Đang tải thực đơn...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5 font-semibold">Mã món</th>
                  <th className="py-3 px-4 font-semibold">Danh mục</th>
                  <th className="py-3 px-4 font-semibold">Tên món &amp; Mô tả</th>
                  <th className="py-3 px-4 font-semibold text-right">Đơn giá</th>
                  <th className="py-3 px-4 font-semibold">Trạng thái</th>
                  <th className="py-3 px-5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-100">
                {filteredAllMenu.map((item) => {
                  const isRowEditing = editingMenuId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-ivory-50/70 transition">
                      <td className="py-3 px-5 font-mono font-bold text-obsidian-900 whitespace-nowrap">
                        {item.code}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isRowEditing ? (
                          <select
                            value={editMenuCategory}
                            onChange={(e) => setEditMenuCategory(e.target.value)}
                            className="rounded-lg border border-ivory-300 px-2 py-1.5 text-xs outline-none focus:border-obsidian-900"
                          >
                            {MENU_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-ivory-100 text-obsidian-800 text-[11px] font-semibold">
                            {item.category || 'Món chính'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 min-w-[220px]">
                        {isRowEditing ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={editMenuName}
                              onChange={(e) => setEditMenuName(e.target.value)}
                              className="w-full max-w-xs rounded-lg border border-ivory-300 px-2.5 py-1.5 text-xs outline-none focus:border-obsidian-900"
                            />
                            <input
                              type="text"
                              placeholder="Mô tả ngắn..."
                              value={editMenuDescription}
                              onChange={(e) => setEditMenuDescription(e.target.value)}
                              className="w-full max-w-xs rounded-lg border border-ivory-300 px-2.5 py-1 text-[11px] outline-none focus:border-obsidian-900"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-semibold text-obsidian-900">{item.name}</div>
                            {item.description && (
                              <div className="text-[11px] text-slate-400 line-clamp-1">
                                {item.description}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        {isRowEditing ? (
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={editMenuPrice}
                            onChange={(e) => setEditMenuPrice(Number(e.target.value))}
                            className="w-28 rounded-lg border border-ivory-300 px-2.5 py-1.5 text-xs text-right outline-none focus:border-obsidian-900"
                          />
                        ) : (
                          formatVnd(item.price)
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={toggleMenuMutation.isPending}
                          onClick={() =>
                            toggleMenuMutation.mutate({
                              id: item.id,
                              name: item.name,
                              isAvailable: !item.isAvailable,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                            item.isAvailable
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {item.isAvailable ? 'Đang bán' : 'Tạm ẩn'}
                        </button>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {isRowEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={updateMenuMutation.isPending}
                              onClick={() => saveEditMenu(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-obsidian-900 text-white font-semibold"
                            >
                              <CheckIcon size={12} />
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMenuId(null)}
                              className="p-1.5 rounded-lg border border-ivory-200 text-slate-500 hover:bg-ivory-100"
                            >
                              <CloseIcon size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditMenu(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-ivory-200 text-slate-700 hover:bg-ivory-100 font-semibold transition"
                            >
                              <SlidersIcon size={12} />
                              Sửa
                            </button>
                            <button
                              type="button"
                              disabled={deleteMenuMutation.isPending}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Xóa vĩnh viễn món "${item.name}"? (Nếu món đã có trong hóa đơn cũ, hãy dùng Tạm ẩn)`
                                  )
                                ) {
                                  deleteMenuMutation.mutate({ id: item.id, name: item.name });
                                }
                              }}
                              title="Xóa món ăn"
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition"
                            >
                              <TrashIcon size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
