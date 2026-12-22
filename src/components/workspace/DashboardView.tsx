import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Boxes, Clock, Plus } from 'lucide-react';
import {
  ORDERED_STATUS_FLOW,
  ROLE_LABEL,
  STATUS_META,
  formatDateTime,
  formatVnd,
  type AppView,
  type KeyetechStore,
  type UserAccount,
} from '../../types/keyetech';
import { elapsedHoursLabel, getVisibleTickets, isSlaAtRisk } from '../../lib/storage';

interface DashboardViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({ store, currentUser, onNavigate }: DashboardViewProps) {
  const visibleTickets = getVisibleTickets(store, currentUser);

  const pendingCount = visibleTickets.filter((t) => t.status === 'PENDING').length;
  const waitingApprovalCount = visibleTickets.filter(
    (t) => t.status === 'WAITING_APPROVAL'
  ).length;
  const inProgressCount = visibleTickets.filter((t) =>
    ['RECEIVED', 'DIAGNOSING', 'APPROVED', 'IN_REPAIR'].includes(t.status)
  ).length;
  const doneCount = visibleTickets.filter((t) =>
    ['COMPLETED', 'DELIVERED'].includes(t.status)
  ).length;

  const approvedRevenue = visibleTickets.reduce((sum, t) => sum + (t.finalAmountVnd ?? 0), 0);

  const chartData = [...ORDERED_STATUS_FLOW, 'CANCELLED' as const].map((code) => ({
    code,
    name: STATUS_META[code].shortLabel,
    count: visibleTickets.filter((t) => t.status === code).length,
    fill: STATUS_META[code].barColor,
  }));

  const slaRisks = visibleTickets.filter((t) => isSlaAtRisk(t));
  const lowStockItems =
    currentUser.role === 'admin'
      ? store.inventory.filter((item) => item.quantity <= item.minQuantity)
      : [];

  // Spec F09: 8 latest tickets in dashboard
  const latestEight = visibleTickets.slice(0, 8);

  return (
    <div className="kt-enter mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Xin chào, {currentUser.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Phạm vi dữ liệu: {ROLE_LABEL[currentUser.role]} ·{' '}
            <span className="font-mono tabular-nums">{visibleTickets.length}</span> phiếu trong quyền
            truy cập.
          </p>
        </div>

        {currentUser.role === 'customer' ? (
          <button
            type="button"
            onClick={() => onNavigate({ page: 'ticket-create' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tạo phiếu sửa chữa
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate({ page: 'tickets' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Mở danh sách phiếu
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        {[
          {
            label: 'Chờ tiếp nhận',
            value: String(pendingCount),
            sub: 'Cần xác nhận tại quầy',
          },
          {
            label: 'Đang kiểm tra & sửa',
            value: String(inProgressCount),
            sub: 'Trong luồng kỹ thuật',
          },
          {
            label: 'Chờ duyệt báo giá',
            value: String(waitingApprovalCount),
            sub: currentUser.role === 'customer' ? 'Cần bạn xác nhận' : 'Đang đợi chủ phiếu',
          },
          {
            label: currentUser.role === 'admin' ? 'Giá trị báo giá đã chốt' : 'Đã hoàn thành',
            value:
              currentUser.role === 'admin' ? formatVnd(approvedRevenue) : String(doneCount),
            sub:
              currentUser.role === 'admin'
                ? `${doneCount} phiếu hoàn tất/bàn giao`
                : 'Sẵn sàng hoặc đã bàn giao',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="p-5">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </section>

      {/* Chart + Alerts Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Phân bổ phiếu theo 9 trạng thái
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Tổng: {visibleTickets.length}
            </span>
          </div>

          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                  formatter={(value: unknown) => [`${String(value)} phiếu`, 'Số lượng']}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {chartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Alerts: SLA & Admin Low Stock (Spec F10) */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Cảnh báo SLA quá hạn ({slaRisks.length})
              </h2>
            </div>

            {slaRisks.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Không có phiếu nào vượt ngưỡng thời gian xử lý.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {slaRisks.slice(0, 4).map((tk) => (
                  <li key={tk.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'ticket-detail', ticketId: tk.id })}
                        className="truncate text-left text-sm font-medium text-slate-900 hover:text-blue-600"
                      >
                        {tk.deviceName}
                      </button>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">{tk.code}</span> · {STATUS_META[tk.status].label}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-amber-700 whitespace-nowrap shrink-0">
                      {elapsedHoursLabel(tk.updatedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {currentUser.role === 'admin' ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Boxes className="h-4 w-4 text-rose-600" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Linh kiện sắp hết ({lowStockItems.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'inventory' })}
                  className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
                >
                  Xem kho
                </button>
              </div>

              {lowStockItems.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  Tất cả linh kiện đều trên mức tồn kho tối thiểu.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {lowStockItems.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900">
                          {item.name}
                        </div>
                        <div className="font-mono text-xs text-slate-500">{item.sku}</div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-semibold text-rose-700 tabular-nums whitespace-nowrap shrink-0">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {item.quantity}/{item.minQuantity}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* 8 Latest Tickets Table (Spec F09) */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">8 phiếu cập nhật gần nhất</h2>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'tickets' })}
            className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
          >
            Xem tất cả
          </button>
        </div>

        {latestEight.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">Chưa có phiếu sửa chữa nào</p>
            {currentUser.role === 'customer' ? (
              <button
                type="button"
                onClick={() => onNavigate({ page: 'ticket-create' })}
                className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Tạo phiếu đầu tiên
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">Mã phiếu</th>
                  <th className="px-6 py-3">Thiết bị</th>
                  <th className="px-6 py-3">Kỹ thuật viên</th>
                  <th className="px-6 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Báo giá</th>
                  <th className="px-6 py-3 text-right">Cập nhật</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {latestEight.map((tk) => (
                  <tr
                    key={tk.id}
                    onClick={() => onNavigate({ page: 'ticket-detail', ticketId: tk.id })}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="px-6 py-3 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {tk.code}
                    </td>
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900">{tk.deviceName}</div>
                      <div className="text-xs text-slate-500">{tk.brand}</div>
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {tk.technicianName || (
                        <span className="text-amber-700">Chưa phân công</span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-xs font-medium whitespace-nowrap">
                      <span className={STATUS_META[tk.status].textColor}>
                        {STATUS_META[tk.status].label}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {formatVnd(tk.finalAmountVnd ?? tk.quotedAmountVnd)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(tk.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
