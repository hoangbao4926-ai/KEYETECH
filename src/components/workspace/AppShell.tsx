import { useState, type ReactNode } from 'react';
import {
  Boxes,
  ClipboardList,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  QrCode,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABEL, type AppView, type UserAccount, type UserRole } from '../../types/keyetech';

interface AppShellProps {
  currentUser: UserAccount;
  activeView: AppView;
  breadcrumb: string;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  onSwitchRoleDemo: (role: UserRole) => void;
  onResetDemoData: () => void;
  children: ReactNode;
}

export function AppShell({
  currentUser,
  activeView,
  breadcrumb,
  onNavigate,
  onLogout,
  onSwitchRoleDemo,
  onResetDemoData,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems: Array<{
    key: string;
    label: string;
    icon: typeof LayoutDashboard;
    view: AppView;
    show: boolean;
    active: boolean;
  }> = [
    {
      key: 'dashboard',
      label: 'Tổng quan',
      icon: LayoutDashboard,
      view: { page: 'dashboard' },
      show: true,
      active: activeView.page === 'dashboard',
    },
    {
      key: 'tickets',
      label: 'Phiếu sửa chữa',
      icon: ClipboardList,
      view: { page: 'tickets' },
      show: true,
      active: activeView.page === 'tickets' || activeView.page === 'ticket-detail',
    },
    {
      key: 'create',
      label: 'Tạo phiếu mới',
      icon: Plus,
      view: { page: 'ticket-create' },
      show: currentUser.role === 'customer',
      active: activeView.page === 'ticket-create',
    },
    {
      key: 'inventory',
      label: 'Kho linh kiện',
      icon: Boxes,
      view: { page: 'inventory' },
      show: currentUser.role === 'admin',
      active: activeView.page === 'inventory',
    },
    {
      key: 'users',
      label: 'Quản lý người dùng',
      icon: Users,
      view: { page: 'users' },
      show: currentUser.role === 'admin',
      active: activeView.page === 'users',
    },
    {
      key: 'lookup',
      label: 'Tra cứu QR',
      icon: QrCode,
      view: { page: 'lookup' },
      show: true,
      active: activeView.page === 'lookup',
    },
    {
      key: 'password',
      label: 'Đổi mật khẩu',
      icon: KeyRound,
      view: { page: 'password' },
      show: true,
      active: activeView.page === 'password',
    },
  ];

  function handleNav(view: AppView) {
    setDrawerOpen(false);
    onNavigate(view);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <button
          type="button"
          onClick={() => handleNav({ page: 'home' })}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
        >
          KEYETECH
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Đóng menu"
          className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems
          .filter((item) => item.show)
          .map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  item.active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

        <div className="pt-4">
          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>Trang chủ công khai</span>
          </button>
        </div>
      </nav>

      {/* Role Demo Switcher & User Footer */}
      <div className="border-t border-slate-200 p-4 space-y-3">
        <div>
          <label
            htmlFor="demo-role-switch"
            className="block text-[11px] font-medium text-slate-500"
          >
            Chuyển nhanh vai trò kiểm thử
          </label>
          <select
            id="demo-role-switch"
            value={currentUser.role}
            onChange={(e) => {
              setDrawerOpen(false);
              onSwitchRoleDemo(e.target.value as UserRole);
            }}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="admin">Quản trị viên (Admin)</option>
            <option value="technician">Kỹ thuật viên (KTV Minh)</option>
            <option value="customer">Khách hàng (Phạm Khánh Linh)</option>
          </select>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <div className="truncate text-sm font-semibold text-slate-900">
            {currentUser.fullName}
          </div>
          <div className="truncate text-xs text-slate-500">
            {ROLE_LABEL[currentUser.role]}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </button>
            <button
              type="button"
              onClick={onResetDemoData}
              title="Khôi phục dữ liệu mẫu ban đầu"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[85vw] border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu điều hướng"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm text-slate-500">
              <span className="hidden sm:inline">KEYETECH</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {currentUser.role === 'customer' && activeView.page !== 'ticket-create' ? (
              <button
                type="button"
                onClick={() => onNavigate({ page: 'ticket-create' })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo phiếu
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate({ page: 'lookup' })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <QrCode className="h-3.5 w-3.5" />
                Tra cứu QR
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-7 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
