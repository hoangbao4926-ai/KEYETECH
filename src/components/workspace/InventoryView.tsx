import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Minus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  formatVnd,
  type InventoryItem,
  type KeyetechStore,
  type UserAccount,
} from '../../types/keyetech';
import {
  addInventoryItem,
  adjustInventoryStock,
  deleteInventoryItem,
  updateInventoryItem,
} from '../../lib/storage';
import type { ToastTone } from '../ui/Toast';

interface InventoryViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  onStoreChange: (nextStore: KeyetechStore) => void;
  onToast: (message: string, tone?: ToastTone) => void;
}

export function InventoryView({
  store,
  currentUser,
  onStoreChange,
  onToast,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Màn hình');
  const [quantity, setQuantity] = useState(0);
  const [minQuantity, setMinQuantity] = useState(5);
  const [unitPriceVnd, setUnitPriceVnd] = useState(0);

  const lowStockCount = store.inventory.filter((i) => i.quantity <= i.minQuantity).length;
  const totalValue = store.inventory.reduce((sum, i) => sum + i.quantity * i.unitPriceVnd, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.inventory.filter((item) => {
      if (onlyLowStock && item.quantity > item.minQuantity) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [store.inventory, search, onlyLowStock]);

  function openAddModal() {
    setEditingItem(null);
    setSku('');
    setName('');
    setCategory('Màn hình');
    setQuantity(0);
    setMinQuantity(5);
    setUnitPriceVnd(0);
    setModalOpen(true);
  }

  function openEditModal(item: InventoryItem) {
    setEditingItem(item);
    setSku(item.sku);
    setName(item.name);
    setCategory(item.category);
    setQuantity(item.quantity);
    setMinQuantity(item.minQuantity);
    setUnitPriceVnd(item.unitPriceVnd);
    setModalOpen(true);
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    if (editingItem) {
      const res = updateInventoryItem(store, currentUser, editingItem.id, {
        sku,
        name,
        category,
        minQuantity,
        unitPriceVnd,
      });
      if (!res.ok || !res.data) {
        onToast(res.error || 'Không thể cập nhật linh kiện.', 'error');
        return;
      }
      onStoreChange(res.data);
      onToast('Đã cập nhật thông tin linh kiện.', 'success');
    } else {
      const res = addInventoryItem(store, currentUser, {
        sku,
        name,
        category,
        quantity,
        minQuantity,
        unitPriceVnd,
      });
      if (!res.ok || !res.data) {
        onToast(res.error || 'Không thể thêm linh kiện.', 'error');
        return;
      }
      onStoreChange(res.data);
      onToast('Đã thêm linh kiện mới vào kho.', 'success');
    }
    setModalOpen(false);
  }

  function handleAdjust(itemId: string, delta: number) {
    const res = adjustInventoryStock(store, currentUser, itemId, delta);
    if (!res.ok || !res.data) {
      onToast(res.error || 'Không thể điều chỉnh tồn kho.', 'error');
      return;
    }
    onStoreChange(res.data);
  }

  function handleDelete(item: InventoryItem) {
    const res = deleteInventoryItem(store, currentUser, item.id);
    if (!res.ok || !res.data) {
      onToast(res.error || 'Không thể xóa linh kiện.', 'error');
      return;
    }
    onStoreChange(res.data);
    onToast(`Đã xóa ${item.sku} khỏi kho.`, 'success');
  }

  return (
    <div className="kt-enter mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kho linh kiện tinh gọn
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Đơn giá lưu số nguyên VNĐ chính xác (tránh lỗi kiểu double/decimal), không cho phép tồn
            kho âm.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Thêm linh kiện
        </button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Tổng mã linh kiện (SKU)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {store.inventory.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Sắp hết (≤ ngưỡng tối thiểu)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {lowStockCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Giá trị tồn kho ước tính</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatVnd(totalValue)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã SKU, tên linh kiện hoặc danh mục..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setOnlyLowStock(false)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              !onlyLowStock ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={() => setOnlyLowStock(true)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              onlyLowStock ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Sắp hết ({lowStockCount})
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">SKU</th>
                <th className="px-5 py-3">Tên linh kiện</th>
                <th className="px-5 py-3">Danh mục</th>
                <th className="px-5 py-3 text-right">Đơn giá</th>
                <th className="px-5 py-3 text-center">Tồn kho / Tối thiểu</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const isLow = item.quantity <= item.minQuantity;
                return (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      {isLow ? (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                          <AlertTriangle className="h-3 w-3" />
                          Sắp hết hàng
                        </div>
                      ) : null}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {item.category}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-medium text-slate-800 tabular-nums whitespace-nowrap">
                      {formatVnd(item.unitPriceVnd)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdjust(item.id, -1)}
                          disabled={item.quantity === 0}
                          aria-label={`Giảm tồn ${item.sku}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className={`min-w-[54px] text-center font-mono text-xs font-semibold tabular-nums ${
                            isLow ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {item.quantity} / {item.minQuantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjust(item.id, 1)}
                          aria-label={`Tăng tồn ${item.sku}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Sửa ${item.sku}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`Xóa ${item.sku}`}
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="kt-enter w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? 'Sửa thông tin linh kiện' : 'Thêm linh kiện mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Mã SKU *</label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="BAT-MBP-01"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Danh mục</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Pin, Màn hình..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Tên linh kiện *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                {!editingItem ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Số lượng</label>
                    <input
                      type="number"
                      min={0}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                ) : null}
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tồn tối thiểu</label>
                  <input
                    type="number"
                    min={0}
                    value={minQuantity}
                    onChange={(e) => setMinQuantity(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className={editingItem ? 'col-span-2' : ''}>
                  <label className="block text-xs font-medium text-slate-700">Đơn giá (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={unitPriceVnd}
                    onChange={(e) => setUnitPriceVnd(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {editingItem ? 'Lưu thay đổi' : 'Thêm vào kho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
