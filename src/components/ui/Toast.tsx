import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const style =
          t.tone === 'success'
            ? 'border-emerald-200 bg-white text-slate-900'
            : t.tone === 'error'
            ? 'border-rose-200 bg-white text-slate-900'
            : t.tone === 'warning'
            ? 'border-amber-200 bg-white text-slate-900'
            : 'border-slate-200 bg-white text-slate-900';

        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'error' || t.tone === 'warning'
            ? AlertTriangle
            : Info;

        const iconColor =
          t.tone === 'success'
            ? 'text-emerald-600'
            : t.tone === 'error'
            ? 'text-rose-600'
            : t.tone === 'warning'
            ? 'text-amber-600'
            : 'text-blue-600';

        return (
          <div
            key={t.id}
            className={`kt-enter flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg ${style}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
            <p className="flex-1 text-sm leading-snug text-slate-800">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Đóng thông báo"
              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
