import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  STATUS_META,
  formatDateTime,
  formatVnd,
  type AppView,
  type KeyetechStore,
  type TicketStatus,
  type UserAccount,
} from '../../types/keyetech';
import { getVisibleTickets } from '../../lib/storage';

interface TicketListViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  onNavigate: (view: AppView) => void;
}

const FILTER_TABS: Array<{ key: 'ALL' | TicketStatus; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ nhận' },
  { key: 'DIAGNOSING', label: 'Kiểm tra' },
  { key: 'WAITING_APPROVAL', label: 'Chờ duyệt' },
  { key: 'IN_REPAIR', label: 'Đang sửa' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
  { key: 'DELIVERED', label: 'Bàn giao' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

export function TicketListView({ store, currentUser, onNavigate }: TicketListViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TicketStatus>('ALL');
  const [techFilter, setTechFilter] = useState<string>('ALL');

  const visibleTickets = getVisibleTickets(store, currentUser);
  const technicians = store.users.filter((u) => u.role === 'technician');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleTickets.filter((tk) => {
      if (statusFilter !== 'ALL' && tk.status !== statusFilter) return false;
      if (currentUser.role === 'admin' && techFilter !== 'ALL') {
        if (techFilter === 'UNASSIGNED' && tk.technicianId !== null) return false;
        if (techFilter !== 'UNASSIGNED' && tk.technicianId !== techFilter) return false;
      }
      if (!q) return true;
      return (
        tk.code.toLowerCase().includes(q) ||
        tk.deviceName.toLowerCase().includes(q) ||
        tk.brand.toLowerCase().includes(q) ||
        tk.serialImei.toLowerCase().includes(q) ||
        tk.customerName.toLowerCase().includes(q)
      );
    });
  }, [visibleTickets, search, statusFilter, techFilter, currentUser.role]);

  return (
    <div className="kt-enter mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Danh sách phiếu sửa chữa
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Hiển thị <span className="font-mono tabular-nums">{filtered.length}</span> /{' '}
            <span className="font-mono tabular-nums">{visibleTickets.length}</span> phiếu trong phạm
            vi phân quyền của bạn.
          </p>
        </div>

        {currentUser.role === 'customer' ? (
          <button
            type="button"
            onClick={() => onNavigate({ page: 'ticket-create' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tạo phiếu mới
          </button>
        ) : null}
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo mã KT-..., tên thiết bị, hãng, serial/IMEI..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {currentUser.role === 'admin' ? (
            <select
              value={techFilter}
              onChange={(e) => setTechFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none sm:w-56"
            >
              <option value="ALL">Mọi kỹ thuật viên</option>
              <option value="UNASSIGNED">Chưa phân công</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={tech.id}>
                  {tech.fullName}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        {/* Segmented status filter controls */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dense Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Không có phiếu phù hợp với bộ lọc hiện tại
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Thử xóa từ khóa tìm kiếm hoặc chọn trạng thái khác.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('ALL');
                setTechFilter('ALL');
              }}
              className="mt-4 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-5 py-3">Thiết bị & Serial</th>
                  {currentUser.role !== 'customer' ? (
                    <th className="px-5 py-3">Khách hàng</th>
                  ) : null}
                  <th className="px-5 py-3">Phụ trách</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Báo giá</th>
                  <th className="px-5 py-3 text-right">Cập nhật</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tk) => (
                  <tr
                    key={tk.id}
                    onClick={() => onNavigate({ page: 'ticket-detail', ticketId: tk.id })}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {tk.code}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{tk.deviceName}</div>
                      <div className="font-mono text-xs text-slate-500">
                        {tk.brand} · {tk.serialImei}
                      </div>
                    </td>
                    {currentUser.role !== 'customer' ? (
                      <td className="px-5 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {tk.customerName}
                      </td>
                    ) : null}
                    <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {tk.technicianName || (
                        <span className="font-medium text-amber-700">Chưa gán KTV</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium whitespace-nowrap">
                      <span className={STATUS_META[tk.status].textColor}>
                        {STATUS_META[tk.status].label}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {formatVnd(tk.finalAmountVnd ?? tk.quotedAmountVnd)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(tk.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
