import { useCallback, useEffect, useState } from 'react';
import { DEMO_ACCOUNTS } from './data/seed';
import {
  clearSession,
  createSession,
  loadSession,
  loadStore,
  resetDemoStore,
} from './lib/storage';
import type { AppView, KeyetechStore, UserAccount, UserRole } from './types/keyetech';
import { HomePage } from './components/public/HomePage';
import { QrLookupPage } from './components/public/QrLookupPage';
import {
  ChangePasswordView,
  ForbiddenPage,
  LoginPage,
  RegisterPage,
} from './components/auth/AuthPages';
import { AppShell } from './components/workspace/AppShell';
import { DashboardView } from './components/workspace/DashboardView';
import { TicketListView } from './components/workspace/TicketListView';
import { CreateTicketView } from './components/workspace/CreateTicketView';
import { TicketDetailView } from './components/workspace/TicketDetailView';
import { UsersView } from './components/workspace/UsersView';
import { InventoryView } from './components/workspace/InventoryView';
import { ToastContainer, type ToastItem, type ToastTone } from './components/ui/Toast';

export default function App() {
  const [store, setStore] = useState<KeyetechStore>(() => loadStore());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const session = loadSession();
    return session?.userId ?? null;
  });

  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qr = params.get('qr') || params.get('token');
      if (qr) return { page: 'lookup', initialQuery: qr };
    }
    return { page: 'home' };
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const currentUser: UserAccount | null = currentUserId
    ? store.users.find((u) => u.id === currentUserId && u.isActive) ?? null
    : null;

  // Keep session valid when user gets locked
  useEffect(() => {
    if (currentUserId && !currentUser) {
      clearSession();
      setCurrentUserId(null);
      setView({ page: 'login' });
    }
  }, [currentUserId, currentUser]);

  function handleNavigate(next: AppView) {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSignedIn(user: UserAccount) {
    createSession(user.id);
    setCurrentUserId(user.id);
    handleNavigate({ page: 'dashboard' });
    addToast(`Đăng nhập thành công với vai trò ${user.fullName}.`, 'success');
  }

  function handleLogout() {
    clearSession();
    setCurrentUserId(null);
    handleNavigate({ page: 'home' });
    addToast('Đã đăng xuất khỏi phiên làm việc.', 'info');
  }

  function handleSwitchRoleDemo(role: UserRole) {
    const demoMeta = DEMO_ACCOUNTS.find((a) => a.role === role);
    const target = demoMeta
      ? store.users.find((u) => u.email === demoMeta.email)
      : store.users.find((u) => u.role === role && u.isActive);
    if (!target || !target.isActive) {
      addToast('Tài khoản mẫu cho vai trò này đang bị khóa hoặc không tồn tại.', 'warning');
      return;
    }
    createSession(target.id);
    setCurrentUserId(target.id);
    handleNavigate({ page: 'dashboard' });
    addToast(`Đã chuyển sang tài khoản kiểm thử: ${target.fullName}.`, 'info');
  }

  function handleResetDemoData() {
    const seeded = resetDemoStore();
    setStore(seeded);
    addToast('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.', 'success');
  }

  function dismissToast(id: string) {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }

  // Public Pages
  if (view.page === 'home') {
    return (
      <>
        <HomePage tickets={store.tickets} currentUser={currentUser} onNavigate={handleNavigate} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (view.page === 'lookup') {
    return (
      <>
        <QrLookupPage
          store={store}
          currentUser={currentUser}
          initialQuery={view.initialQuery}
          onNavigate={handleNavigate}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (view.page === 'login') {
    return (
      <>
        <LoginPage
          store={store}
          currentUser={currentUser}
          onNavigate={handleNavigate}
          onSignedIn={handleSignedIn}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (view.page === 'register') {
    return (
      <>
        <RegisterPage
          store={store}
          currentUser={currentUser}
          onNavigate={handleNavigate}
          onRegistered={(nextStore, user) => {
            setStore(nextStore);
            createSession(user.id);
            setCurrentUserId(user.id);
            handleNavigate({ page: 'dashboard' });
            addToast('Tạo tài khoản khách hàng thành công.', 'success');
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Auth gate for workspace views
  if (!currentUser) {
    return (
      <>
        <LoginPage
          store={store}
          currentUser={null}
          onNavigate={handleNavigate}
          onSignedIn={handleSignedIn}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Route-level breadcrumb & RBAC check
  let breadcrumb = 'Tổng quan';
  let content = (
    <DashboardView store={store} currentUser={currentUser} onNavigate={handleNavigate} />
  );

  if (view.page === 'forbidden') {
    breadcrumb = 'Không đủ quyền';
    content = <ForbiddenPage onNavigate={handleNavigate} />;
  } else if (view.page === 'tickets') {
    breadcrumb = 'Phiếu sửa chữa';
    content = (
      <TicketListView store={store} currentUser={currentUser} onNavigate={handleNavigate} />
    );
  } else if (view.page === 'ticket-create') {
    breadcrumb = 'Tạo phiếu mới';
    content =
      currentUser.role === 'customer' ? (
        <CreateTicketView
          store={store}
          currentUser={currentUser}
          onNavigate={handleNavigate}
          onCreated={(nextStore, ticket) => {
            setStore(nextStore);
            addToast(`Đã tạo phiếu ${ticket.code} và sinh mã QR.`, 'success');
          }}
        />
      ) : (
        <ForbiddenPage onNavigate={handleNavigate} />
      );
  } else if (view.page === 'ticket-detail') {
    const tk = store.tickets.find((t) => t.id === view.ticketId);
    breadcrumb = tk ? `Phiếu ${tk.code}` : 'Chi tiết phiếu';
    content = (
      <TicketDetailView
        store={store}
        currentUser={currentUser}
        ticketId={view.ticketId}
        onNavigate={handleNavigate}
        onStoreChange={setStore}
        onToast={addToast}
      />
    );
  } else if (view.page === 'users') {
    breadcrumb = 'Quản lý người dùng';
    content =
      currentUser.role === 'admin' ? (
        <UsersView
          store={store}
          currentUser={currentUser}
          onStoreChange={setStore}
          onToast={addToast}
        />
      ) : (
        <ForbiddenPage onNavigate={handleNavigate} />
      );
  } else if (view.page === 'inventory') {
    breadcrumb = 'Kho linh kiện';
    content =
      currentUser.role === 'admin' ? (
        <InventoryView
          store={store}
          currentUser={currentUser}
          onStoreChange={setStore}
          onToast={addToast}
        />
      ) : (
        <ForbiddenPage onNavigate={handleNavigate} />
      );
  } else if (view.page === 'password') {
    breadcrumb = 'Đổi mật khẩu';
    content = (
      <ChangePasswordView
        store={store}
        currentUser={currentUser}
        onUpdated={(nextStore) => {
          setStore(nextStore);
          addToast('Đã cập nhật mật khẩu mới.', 'success');
        }}
      />
    );
  }

  return (
    <>
      <AppShell
        currentUser={currentUser}
        activeView={view}
        breadcrumb={breadcrumb}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onSwitchRoleDemo={handleSwitchRoleDemo}
        onResetDemoData={handleResetDemoData}
      >
        {content}
      </AppShell>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
