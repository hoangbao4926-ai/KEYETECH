import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import type {
  AppView,
  KeyetechStore,
  RepairTicket,
  UserAccount,
} from '../../types/keyetech';
import { buildPublicTrackingUrl, createRepairTicket } from '../../lib/storage';
import { QrCodeView } from '../ui/QrCodeView';

interface CreateTicketViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  onNavigate: (view: AppView) => void;
  onCreated: (nextStore: KeyetechStore, ticket: RepairTicket) => void;
}

export function CreateTicketView({
  store,
  currentUser,
  onNavigate,
  onCreated,
}: CreateTicketViewProps) {
  const [deviceName, setDeviceName] = useState('');
  const [brand, setBrand] = useState('');
  const [serialImei, setSerialImei] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<RepairTicket | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = createRepairTicket(store, currentUser, {
      deviceName,
      brand,
      serialImei,
      issueDescription,
    });
    if (!res.ok || !res.data || !res.ticket) {
      setError(res.error || 'Không thể khởi tạo phiếu sửa chữa.');
      return;
    }
    setCreatedTicket(res.ticket);
    onCreated(res.data, res.ticket);
  }

  if (createdTicket) {
    return (
      <div className="kt-enter mx-auto max-w-2xl">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Tạo phiếu sửa chữa thành công
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Hệ thống đã tự sinh mã phiếu và mã QR bảo mật chứa token ngẫu nhiên. Vui lòng giữ mã
            này để theo dõi tiến độ.
          </p>

          <div className="mx-auto mt-6 max-w-xs">
            <QrCodeView
              value={buildPublicTrackingUrl(createdTicket.qrToken)}
              ticketCode={createdTicket.code}
              deviceName={createdTicket.deviceName}
              size={180}
              showActions
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                onNavigate({ page: 'ticket-detail', ticketId: createdTicket.id })
              }
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Mở chi tiết phiếu
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedTicket(null);
                setDeviceName('');
                setBrand('');
                setSerialImei('');
                setIssueDescription('');
              }}
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tạo phiếu khác
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="kt-enter mx-auto max-w-2xl">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'tickets' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Về danh sách phiếu
      </button>

      <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        Tạo phiếu sửa chữa mới
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Phiếu mới sẽ ở trạng thái Chờ tiếp nhận và tự động cấp mã QR theo dõi riêng biệt.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700">Tên thiết bị *</label>
          <input
            type="text"
            required
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Ví dụ: MacBook Pro 14 M3, iPhone 15 Pro..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Thương hiệu</label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Apple, Dell, ASUS, Samsung..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Serial / IMEI</label>
            <input
              type="text"
              value={serialImei}
              onChange={(e) => setSerialImei(e.target.value)}
              placeholder="Ví dụ: C02YM4K8MD6R"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Mô tả tình trạng lỗi *
          </label>
          <textarea
            required
            rows={4}
            value={issueDescription}
            onChange={(e) => setIssueDescription(e.target.value)}
            placeholder="Mô tả triệu chứng lỗi, thời điểm xảy ra hoặc yêu cầu kiểm tra..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {error ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'tickets' })}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Khởi tạo phiếu & tạo QR
          </button>
        </div>
      </form>
    </div>
  );
}
