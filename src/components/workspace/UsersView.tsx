import { useMemo, useState } from 'react';
import { Lock, Search, Unlock } from 'lucide-react';
import {
  ROLE_LABEL,
  formatShortDate,
  type KeyetechStore,
  type UserAccount,
  type UserRole,
} from '../../types/keyetech';
import { toggleUserActive, updateUserRole } from '../../lib/storage';
import type { ToastTone } from '../ui/Toast';

interface UsersViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  onStoreChange: (nextStore: KeyetechStore) => void;
  onToast: (message: string, tone?: ToastTone) => void;
}

export function UsersView({ store, currentUser, onStoreChange, onToast }: UsersViewProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q))
      );
    });
  }, [store.users, search, roleFilter]);

  function handleRoleChange(targetId: string, nextRole: UserRole) {
    const res = updateUserRole(store, currentUser, targetId, nextRole);
    if (!res.ok || !res.data) {
      onToast(res.error || 'Không thể đổi vai trò.', 'error');
      return;
    }
    onStoreChange(res.data);
    onToast(`Đã cập nhật vai trò thành "${ROLE_LABEL[nextRole]}".`, 'success');
  }

  function handleToggleLock(target: UserAccount) {
    const res = toggleUserActive(store, currentUser, target.id);
    if (!res.ok || !res.data) {
      onToast(res.error || 'Không thể thay đổi trạng thái tài khoản.', 'error');
      return;
    }
    onStoreChange(res.data);
    onToast(
      target.isActive
        ? `Đã khóa tài khoản ${target.email}.`
        : `Đã mở khóa tài khoản ${target.email}.`,
      'success'
    );
  }

  return (
    <div className="kt-enter mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý người dùng</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cấp hoặc đổi vai trò trực tiếp trên giao diện (thay thế script SQL thủ công) và khóa/mở
          khóa tài khoản.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, email hoặc số điện thoại..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['ALL', 'admin', 'technician', 'customer'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                roleFilter === r
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r === 'ALL' ? 'Tất cả' : ROLE_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Họ và tên</th>
                <th className="px-5 py-3">Liên hệ</th>
                <th className="px-5 py-3">Vai trò</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Ngày tạo</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <tr key={user.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {user.fullName}
                      {isSelf ? (
                        <span className="ml-2 text-xs font-normal text-slate-500">(Bạn)</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs text-slate-700">{user.email}</div>
                      {user.phone ? (
                        <div className="text-xs text-slate-500">{user.phone}</div>
                      ) : null}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={user.role}
                        disabled={isSelf}
                        onChange={(e) => handleRoleChange(user.id, e.target.value as UserRole)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                      >
                        <option value="customer">Khách hàng</option>
                        <option value="technician">Kỹ thuật viên</option>
                        <option value="admin">Quản trị viên</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium whitespace-nowrap">
                      {user.isActive ? (
                        <span className="text-emerald-700">Hoạt động</span>
                      ) : (
                        <span className="text-rose-700">Đã khóa</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(user.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleToggleLock(user)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {user.isActive ? (
                          <>
                            <Lock className="h-3 w-3" />
                            Khóa
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3 w-3" />
                            Mở khóa
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
