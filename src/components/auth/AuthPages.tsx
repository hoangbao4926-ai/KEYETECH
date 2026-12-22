import { useState, type FormEvent } from 'react';
import { ArrowLeft, Check, ShieldAlert, X } from 'lucide-react';
import { DEMO_ACCOUNTS } from '../../data/seed';
import type { AppView, KeyetechStore, UserAccount } from '../../types/keyetech';
import {
  authenticateUser,
  changeUserPassword,
  registerCustomer,
  validatePasswordStrength,
} from '../../lib/storage';
import { PublicHeader } from '../public/PublicHeader';

interface LoginPageProps {
  store: KeyetechStore;
  currentUser: UserAccount | null;
  onNavigate: (view: AppView) => void;
  onSignedIn: (user: UserAccount) => void;
}

export function LoginPage({ store, currentUser, onNavigate, onSignedIn }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = authenticateUser(store, email, password);
    if (!res.ok || !res.user) {
      setError(res.error || 'Đăng nhập thất bại.');
      return;
    }
    onSignedIn(res.user);
  }

  function handleQuickDemoLogin(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    const res = authenticateUser(store, demoEmail, demoPassword);
    if (!res.ok || !res.user) {
      setError(res.error || 'Tài khoản demo hiện đang bị khóa.');
      return;
    }
    onSignedIn(res.user);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader currentUser={currentUser} activePage="login" onNavigate={onNavigate} />

      <main className="kt-enter mx-auto grid max-w-5xl grid-cols-1 gap-8 px-6 py-12 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-8 lg:col-span-6">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Về trang chủ
          </button>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Đăng nhập KEYETECH
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Phiên đăng nhập duy trì 8 giờ và tự động gia hạn khi thao tác.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@domain.com"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Đăng nhập
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Chưa có tài khoản khách hàng?{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'register' })}
              className="font-semibold text-blue-600 hover:underline"
            >
              Đăng ký ngay
            </button>
          </p>
        </div>

        {/* Demo Quick Switcher */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">
            Đăng nhập nhanh để kiểm thử theo vai trò
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Chọn 1 trong 3 vai trò mẫu (mật khẩu chung:{' '}
            <span className="font-mono text-xs font-semibold text-slate-800">Password@123</span>)
          </p>

          <div className="mt-5 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {DEMO_ACCOUNTS.map((acc) => (
              <div
                key={acc.email}
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{acc.label}</div>
                  <div className="mt-0.5 truncate font-mono text-xs text-slate-500">
                    {acc.email}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{acc.note}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin(acc.email, acc.password)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-600 hover:text-blue-600 whitespace-nowrap shrink-0"
                >
                  Dùng thử
                </button>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

interface RegisterPageProps {
  store: KeyetechStore;
  currentUser: UserAccount | null;
  onNavigate: (view: AppView) => void;
  onRegistered: (nextStore: KeyetechStore, user: UserAccount) => void;
}

export function RegisterPage({
  store,
  currentUser,
  onNavigate,
  onRegistered,
}: RegisterPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const check = validatePasswordStrength(password);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    const res = registerCustomer(store, { fullName, email, phone, password });
    if (!res.ok || !res.data || !res.user) {
      setError(res.error || 'Không thể đăng ký tài khoản.');
      return;
    }
    onRegistered(res.data, res.user);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader currentUser={currentUser} activePage="register" onNavigate={onNavigate} />

      <main className="kt-enter mx-auto max-w-lg px-6 py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'login' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại đăng nhập
          </button>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Đăng ký tài khoản khách hàng
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Tài khoản đăng ký mới luôn được cấp vai trò khách hàng để đảm bảo an toàn phân quyền.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Họ và tên *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn An"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="an.nguyen@gmail.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Số điện thoại</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901 234 567"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Mật khẩu *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <ul className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs">
                <RuleItem ok={check.lengthOk} label="Ít nhất 8 ký tự" />
                <RuleItem ok={check.upperOk} label="Có chữ in hoa (A-Z)" />
                <RuleItem ok={check.lowerOk} label="Có chữ thường (a-z)" />
                <RuleItem ok={check.numberOk} label="Có chữ số (0-9)" />
                <RuleItem ok={check.specialOk} label="Có ký tự đặc biệt" />
              </ul>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Xác nhận mật khẩu *
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Tạo tài khoản
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

function RuleItem({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={`flex items-center gap-1.5 ${ok ? 'text-emerald-700' : 'text-slate-400'}`}>
      {ok ? <Check className="h-3.5 w-3.5 shrink-0" /> : <X className="h-3.5 w-3.5 shrink-0" />}
      <span>{label}</span>
    </li>
  );
}

interface ChangePasswordViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  onUpdated: (nextStore: KeyetechStore) => void;
}

export function ChangePasswordView({ store, currentUser, onUpdated }: ChangePasswordViewProps) {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const check = validatePasswordStrength(newPassword);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu mới xác nhận không khớp.');
      return;
    }
    const res = changeUserPassword(store, currentUser.id, oldPassword, newPassword);
    if (!res.ok || !res.data) {
      setError(res.error || 'Không thể đổi mật khẩu.');
      return;
    }
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onUpdated(res.data);
  }

  return (
    <div className="kt-enter max-w-lg">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Đổi mật khẩu</h1>
      <p className="mt-1 text-sm text-slate-600">
        Cập nhật mật khẩu cho tài khoản <span className="font-mono text-xs">{currentUser.email}</span>
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700">Mật khẩu hiện tại</label>
          <input
            type="password"
            required
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Mật khẩu mới</label>
          <input
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <ul className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs">
            <RuleItem ok={check.lengthOk} label="Ít nhất 8 ký tự" />
            <RuleItem ok={check.upperOk} label="Có chữ in hoa" />
            <RuleItem ok={check.lowerOk} label="Có chữ thường" />
            <RuleItem ok={check.numberOk} label="Có chữ số" />
            <RuleItem ok={check.specialOk} label="Có ký tự đặc biệt" />
          </ul>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Xác nhận mật khẩu mới</label>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {error ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
        >
          Lưu mật khẩu mới
        </button>
      </form>
    </div>
  );
}

export function ForbiddenPage({ onNavigate }: { onNavigate: (view: AppView) => void }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <ShieldAlert className="h-12 w-12 text-rose-600" />
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Không đủ quyền truy cập</h1>
      <p className="mt-2 text-sm text-slate-600">
        Vai trò tài khoản hiện tại không được phép xem trang hoặc thực hiện thao tác này.
      </p>
      <button
        type="button"
        onClick={() => onNavigate({ page: 'dashboard' })}
        className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Quay về bảng điều khiển
      </button>
    </div>
  );
}
