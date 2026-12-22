import type { AppView, UserAccount } from '../../types/keyetech';

interface PublicHeaderProps {
  currentUser: UserAccount | null;
  activePage: AppView['page'];
  onNavigate: (view: AppView) => void;
}

export function PublicHeader({ currentUser, activePage, onNavigate }: PublicHeaderProps) {
  function scrollToSection(id: string) {
    if (activePage !== 'home') {
      onNavigate({ page: 'home' });
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          KEYETECH
        </button>

        {/* Zone 2: 4 clean single-line text nav links */}
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'lookup' })}
            className={`transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'lookup' ? 'text-blue-600' : ''
            }`}
          >
            Tra cứu QR
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('recent-tickets')}
            className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Tiến độ mới
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('security-model')}
            className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Bảo mật QR
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('workflow')}
            className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Quy trình
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'dashboard' })}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Vào bảng điều khiển
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'login' })}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Đăng nhập
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
