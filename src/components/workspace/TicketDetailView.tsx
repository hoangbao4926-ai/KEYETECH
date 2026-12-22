import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  GitCommitHorizontal,
  Plus,
  RefreshCw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  ALLOWED_TRANSITIONS,
  ORDERED_STATUS_FLOW,
  ROLE_LABEL,
  STATUS_META,
  formatDateTime,
  formatVnd,
  type AppView,
  type KeyetechStore,
  type TicketStatus,
  type UserAccount,
} from '../../types/keyetech';
import {
  addTicketNote,
  assignTechnician,
  attachPartToTicket,
  buildPublicTrackingUrl,
  bumpTicketVersionForDemo,
  canViewTicketDetail,
  respondToTicketQuote,
  submitTicketQuote,
  transitionTicketStatus,
} from '../../lib/storage';
import { QrCodeView } from '../ui/QrCodeView';
import type { ToastTone } from '../ui/Toast';

interface TicketDetailViewProps {
  store: KeyetechStore;
  currentUser: UserAccount;
  ticketId: string;
  onNavigate: (view: AppView) => void;
  onStoreChange: (nextStore: KeyetechStore) => void;
  onToast: (message: string, tone?: ToastTone) => void;
}

export function TicketDetailView({
  store,
  currentUser,
  ticketId,
  onNavigate,
  onStoreChange,
  onToast,
}: TicketDetailViewProps) {
  const ticket = store.tickets.find((t) => t.id === ticketId) ?? null;

  // Local snapshot version to demonstrate Optimistic Concurrency Control (rowversion)
  const [loadedVersion, setLoadedVersion] = useState<number>(ticket?.version ?? 1);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  // Transition controls
  const [publicNote, setPublicNote] = useState('');
  const [internalNote, setInternalNote] = useState('');

  // Quote controls
  const [quoteAmount, setQuoteAmount] = useState<string>(
    ticket?.quotedAmountVnd ? String(ticket.quotedAmountVnd) : ''
  );
  const [quoteNote, setQuoteNote] = useState<string>(ticket?.quoteNote ?? '');
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  // Attach spare part controls
  const [selectedPartId, setSelectedPartId] = useState<string>(store.inventory[0]?.id ?? '');
  const [partQty, setPartQty] = useState<number>(1);

  // Sync loaded version when switching tickets
  useEffect(() => {
    if (ticket) {
      setLoadedVersion(ticket.version);
      setQuoteAmount(ticket.quotedAmountVnd ? String(ticket.quotedAmountVnd) : '');
      setQuoteNote(ticket.quoteNote ?? '');
      setConflictBanner(null);
      setShowRejectBox(false);
    }
  }, [ticketId]);

  if (!ticket) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Không tìm thấy phiếu sửa chữa</h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'tickets' })}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          Về danh sách phiếu
        </button>
      </div>
    );
  }

  if (!canViewTicketDetail(currentUser, ticket)) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Không đủ quyền xem phiếu này</h1>
        <p className="mt-2 text-sm text-slate-600">
          Khách hàng chỉ xem phiếu của mình; kỹ thuật viên chỉ xem phiếu được phân công.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'tickets' })}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          Về danh sách phiếu
        </button>
      </div>
    );
  }

  const activeTicket = ticket;
  const isStaff =
    currentUser.role === 'admin' ||
    (currentUser.role === 'technician' && activeTicket.technicianId === currentUser.id);
  const isOwner = currentUser.id === activeTicket.customerId;
  const technicians = store.users.filter((u) => u.role === 'technician' && u.isActive);

  const ticketEvents = [...store.events]
    .filter((e) => e.ticketId === activeTicket.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Valid State Machine transitions excluding WAITING_APPROVAL (handled by quote form) & APPROVED (customer quote approval)
  const validStepButtons = ALLOWED_TRANSITIONS[activeTicket.status].filter(
    (s) =>
      s !== 'WAITING_APPROVAL' &&
      !(activeTicket.status === 'WAITING_APPROVAL' && s === 'APPROVED')
  );

  const partsTotal = activeTicket.partsUsed.reduce(
    (sum, part) => sum + part.quantity * part.unitPriceVnd,
    0
  );

  const isVersionStale = loadedVersion !== activeTicket.version;

  function syncResult(res: ReturnType<typeof transitionTicketStatus>, successMsg: string) {
    if (!res.ok) {
      if (res.conflict) {
        setConflictBanner(res.error || 'Dữ liệu đã thay đổi ở phiên khác.');
        onToast('Phát hiện xung đột phiên bản dữ liệu!', 'warning');
      } else {
        onToast(res.error || 'Thao tác không hợp lệ.', 'error');
      }
      return false;
    }
    if (res.data && res.ticket) {
      onStoreChange(res.data);
      setLoadedVersion(res.ticket.version);
      setConflictBanner(null);
      onToast(successMsg, 'success');
      return true;
    }
    return false;
  }

  function handleAssignTech(newTechId: string) {
    const res = assignTechnician(
      store,
      currentUser,
      activeTicket.id,
      newTechId || null,
      loadedVersion
    );
    syncResult(res, newTechId ? 'Đã phân công kỹ thuật viên.' : 'Đã gỡ phân công kỹ thuật viên.');
  }

  function handleStatusTransition(nextStatus: TicketStatus) {
    const res = transitionTicketStatus(
      store,
      currentUser,
      activeTicket.id,
      nextStatus,
      publicNote,
      internalNote,
      loadedVersion
    );
    if (syncResult(res, `Đã chuyển sang "${STATUS_META[nextStatus].label}".`)) {
      setPublicNote('');
      setInternalNote('');
    }
  }

  function handleQuoteSubmit(e: FormEvent) {
    e.preventDefault();
    const numeric = Number(quoteAmount.replace(/[^0-9]/g, ''));
    const res = submitTicketQuote(
      store,
      currentUser,
      activeTicket.id,
      numeric,
      quoteNote,
      loadedVersion
    );
    syncResult(res, 'Đã gửi báo giá và chuyển sang Chờ duyệt báo giá.');
  }

  function handleCustomerDecision(decision: 'APPROVE' | 'REJECT') {
    const res = respondToTicketQuote(
      store,
      currentUser,
      activeTicket.id,
      decision,
      rejectReason,
      loadedVersion
    );
    if (
      syncResult(
        res,
        decision === 'APPROVE'
          ? 'Đã duyệt báo giá và chốt chi phí cuối cùng.'
          : 'Đã từ chối báo giá và hủy phiếu.'
      )
    ) {
      setShowRejectBox(false);
      setRejectReason('');
    }
  }

  function handleAddNoteOnly(e: FormEvent) {
    e.preventDefault();
    const res = addTicketNote(store, currentUser, activeTicket.id, publicNote, internalNote);
    if (!res.ok || !res.data) {
      onToast(res.error || 'Không thể lưu ghi chú.', 'error');
      return;
    }
    onStoreChange(res.data);
    setPublicNote('');
    setInternalNote('');
    onToast('Đã thêm ghi chú vào lịch sử phiếu.', 'success');
  }

  function handleAttachPart(e: FormEvent) {
    e.preventDefault();
    if (!selectedPartId) return;
    const res = attachPartToTicket(
      store,
      currentUser,
      activeTicket.id,
      selectedPartId,
      partQty,
      loadedVersion
    );
    if (syncResult(res, 'Đã xuất linh kiện từ kho và gắn vào phiếu.')) {
      setPartQty(1);
    }
  }

  function handleCopyQrLink() {
    const url = buildPublicTrackingUrl(activeTicket.qrToken);
    navigator.clipboard
      ?.writeText(url)
      .then(() => onToast('Đã sao chép đường dẫn tra cứu QR công khai.', 'success'))
      .catch(() => onToast('Không thể sao chép tự động. Hãy sao chép mã token.', 'warning'));
  }

  function handleSimulateExternalUpdate() {
    const next = bumpTicketVersionForDemo(store, activeTicket.id);
    onStoreChange(next);
    // Intentionally keep loadedVersion stale so user sees real conflict protection!
    onToast(
      `Đã giả lập cập nhật ngoài luồng (v${activeTicket.version} → v${activeTicket.version + 1}). Thử cập nhật phiếu để kiểm tra chặn ghi đè.`,
      'warning'
    );
  }

  const publicUrl = buildPublicTrackingUrl(activeTicket.qrToken);

  return (
    <div className="kt-enter mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'tickets' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Về danh sách phiếu
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums">
            Phiên bản #{loadedVersion}
            {isVersionStale ? ` (máy chủ: #${ticket.version})` : ''}
          </span>
          {isStaff ? (
            <button
              type="button"
              onClick={handleSimulateExternalUpdate}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              Giả lập xung đột
            </button>
          ) : null}
        </div>
      </div>

      {/* Optimistic Concurrency Conflict Banner */}
      {conflictBanner || isVersionStale ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {conflictBanner ||
                `Phiếu đã có phiên bản mới (#${ticket.version}). Phiên của bạn đang giữ #${loadedVersion} để tránh ghi đè.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoadedVersion(ticket.version);
              setConflictBanner(null);
              onToast(`Đã đồng bộ phiên bản mới nhất #${ticket.version}.`, 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tải lại bản mới nhất
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Main Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Header & Stepper */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {ticket.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>Tạo lúc {formatDateTime(ticket.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>Cập nhật {formatDateTime(ticket.updatedAt)}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{ticket.deviceName}</h1>
              <span className={`text-sm font-semibold ${STATUS_META[ticket.status].textColor}`}>
                {STATUS_META[ticket.status].label}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-700">{ticket.issueDescription}</p>

            {/* Metadata grid */}
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Thương hiệu</p>
                <p className="mt-0.5 text-sm font-medium text-slate-900">{ticket.brand}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Serial / IMEI</p>
                <p className="mt-0.5 truncate font-mono text-sm font-medium text-slate-900">
                  {ticket.serialImei}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Khách hàng</p>
                <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                  {ticket.customerName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Liên hệ</p>
                <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                  {ticket.customerPhone || ticket.customerEmail}
                </p>
              </div>
            </div>

            {/* Progress Stepper */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              {ticket.status === 'CANCELLED' ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Phiếu đã hủy.
                    {ticket.rejectionReason ? ` Lý do: ${ticket.rejectionReason}` : ''}
                  </span>
                </div>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <div className="grid min-w-[600px] grid-cols-8 gap-1.5">
                    {ORDERED_STATUS_FLOW.map((code, idx) => {
                      const currentIdx = STATUS_META[ticket.status].stepIndex;
                      const done = idx < currentIdx;
                      const active = idx === currentIdx;
                      return (
                        <div key={code}>
                          <div className="flex items-center gap-1">
                            <div
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
                                done
                                  ? 'bg-emerald-600 text-white'
                                  : active
                                  ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {done ? <Check className="h-3 w-3" /> : idx + 1}
                            </div>
                            {idx < ORDERED_STATUS_FLOW.length - 1 ? (
                              <div
                                className={`h-0.5 flex-1 ${
                                  done ? 'bg-emerald-500' : 'bg-slate-200'
                                }`}
                              />
                            ) : null}
                          </div>
                          <div
                            className={`mt-1.5 text-[11px] leading-tight ${
                              active
                                ? 'font-semibold text-blue-700'
                                : done
                                ? 'text-slate-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {STATUS_META[code].shortLabel}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Quote & Approval Panel */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Báo giá sửa chữa</h2>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span>
                  Báo giá:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {formatVnd(ticket.quotedAmountVnd)}
                  </strong>
                </span>
                <span>
                  Chốt (FinalAmount):{' '}
                  <strong className="font-mono text-emerald-700 tabular-nums">
                    {formatVnd(ticket.finalAmountVnd)}
                  </strong>
                </span>
              </div>
            </div>

            {ticket.quoteNote ? (
              <p className="mt-2.5 text-sm text-slate-600">{ticket.quoteNote}</p>
            ) : null}

            {/* Staff Quote Input */}
            {isStaff && ['DIAGNOSING', 'WAITING_APPROVAL'].includes(ticket.status) ? (
              <form
                onSubmit={handleQuoteSubmit}
                className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700">
                    Số tiền báo giá (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    value={quoteAmount}
                    onChange={(e) => setQuoteAmount(e.target.value)}
                    placeholder="VD: 1450000"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-xs font-medium text-slate-700">
                    Hạng mục & bảo hành
                  </label>
                  <input
                    type="text"
                    value={quoteNote}
                    onChange={(e) => setQuoteNote(e.target.value)}
                    placeholder="Thay linh kiện, bảo hành..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="flex items-end sm:col-span-3">
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
                  >
                    {ticket.status === 'WAITING_APPROVAL' ? 'Cập nhật báo giá' : 'Gửi báo giá'}
                  </button>
                </div>
              </form>
            ) : null}

            {/* Customer Approve / Reject Controls (Spec F16) */}
            {isOwner && ticket.status === 'WAITING_APPROVAL' ? (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <p className="text-sm font-medium text-slate-800">
                  Vui lòng xác nhận báo giá{' '}
                  <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                    {formatVnd(ticket.quotedAmountVnd)}
                  </span>{' '}
                  để kỹ thuật viên tiến hành sửa chữa.
                </p>

                {!showRejectBox ? (
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCustomerDecision('APPROVE')}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                    >
                      Đồng ý & duyệt báo giá
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(true)}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                      Từ chối báo giá
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Nhập lý do từ chối báo giá (bắt buộc)..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleCustomerDecision('REJECT')}
                        className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Xác nhận từ chối & hủy phiếu
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRejectBox(false)}
                        className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {!isStaff && !(isOwner && ticket.status === 'WAITING_APPROVAL') && !ticket.quotedAmountVnd ? (
              <p className="mt-3 text-sm text-slate-500">
                Kỹ thuật viên sẽ gửi báo giá sau khi hoàn tất bước kiểm tra thiết bị.
              </p>
            ) : null}
          </section>

          {/* Staff State Machine Transition Panel */}
          {isStaff ? (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <GitCommitHorizontal className="h-4 w-4 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Cập nhật tiến độ theo State Machine
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Chỉ hiển thị các bước chuyển hợp lệ từ trạng thái "{STATUS_META[ticket.status].label}".
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Ghi chú công khai (hiển thị trên trang QR)
                  </label>
                  <input
                    type="text"
                    value={publicNote}
                    onChange={(e) => setPublicNote(e.target.value)}
                    placeholder="Tự động ẩn số tiền & SĐT nếu có"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Ghi chú nội bộ (ẩn khỏi trang QR công khai)
                  </label>
                  <input
                    type="text"
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Ghi chú kỹ thuật, mã linh kiện..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {validStepButtons.map((target) => {
                  const isCancel = target === 'CANCELLED';
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => handleStatusTransition(target)}
                      className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isCancel
                          ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      Chuyển sang: {STATUS_META[target].label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleAddNoteOnly}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Chỉ thêm ghi chú
                </button>
              </div>
            </section>
          ) : null}

          {/* Linked Spare Parts Usage (Optional Extension) */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Linh kiện đã gắn vào phiếu
              </h2>
              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                Tổng vật tư: {formatVnd(partsTotal)}
              </span>
            </div>

            {ticket.partsUsed.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Chưa có linh kiện nào được xuất cho phiếu này.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="py-2 pr-4 font-medium">SKU</th>
                      <th className="py-2 pr-4 font-medium">Tên linh kiện</th>
                      <th className="py-2 pr-4 text-right font-medium">SL</th>
                      <th className="py-2 text-right font-medium">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ticket.partsUsed.map((part) => (
                      <tr key={part.id}>
                        <td className="py-2.5 pr-4 font-mono text-slate-600">{part.sku}</td>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{part.name}</td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                          {part.quantity}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-800">
                          {formatVnd(part.quantity * part.unitPriceVnd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {isStaff && !['CANCELLED', 'DELIVERED'].includes(ticket.status) ? (
              <form
                onSubmit={handleAttachPart}
                className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row"
              >
                <select
                  value={selectedPartId}
                  onChange={(e) => setSelectedPartId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {store.inventory.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.sku} — {inv.name} (tồn: {inv.quantity})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={partQty}
                  onChange={(e) => setPartQty(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Xuất gắn phiếu
                </button>
              </form>
            ) : null}
          </section>

          {/* Full RepairEvents Timeline */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Nhật ký lịch sử xử lý ({ticketEvents.length})
            </h2>
            <div className="mt-4 divide-y divide-slate-100">
              {ticketEvents.map((ev) => (
                <div key={ev.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold text-slate-900">{ev.actorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {ev.actorRole === 'system' ? 'Hệ thống' : ROLE_LABEL[ev.actorRole]}
                      </span>
                      {ev.toStatus ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={STATUS_META[ev.toStatus].textColor}>
                            {STATUS_META[ev.toStatus].label}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <span className="font-mono tabular-nums">{formatDateTime(ev.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{ev.publicNote}</p>
                  {ev.internalNote ? (
                    <p className="mt-1.5 rounded bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                      Nội bộ: {ev.internalNote}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Side Column: Technician Assignment & Real QR Card */}
        <div className="space-y-6 lg:col-span-4">
          {/* Technician Assignment (Fixes missing TechnicianUid UI!) */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-slate-700" />
              <h2 className="text-base font-semibold text-slate-900">Kỹ thuật viên phụ trách</h2>
            </div>

            {currentUser.role === 'admin' ? (
              <div className="mt-3">
                <select
                  value={ticket.technicianId ?? ''}
                  onChange={(e) => handleAssignTech(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">— Chưa phân công —</option>
                  {technicians.map((tech) => (
                    <option key={tech.id} value={tech.id}>
                      {tech.fullName} ({tech.email})
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-slate-500">
                  Khi phân công, kỹ thuật viên sẽ thấy phiếu ngay trong bảng điều khiển của mình.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm font-medium text-slate-800">
                {ticket.technicianName || 'Đang chờ quản trị viên phân công kỹ thuật viên'}
              </p>
            )}
          </section>

          {/* QR Code & Public Tracking Link */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Mã QR định danh phiếu</h2>
            <p className="mt-1 text-xs text-slate-500">
              QR chỉ chứa token ngẫu nhiên, không lưu thông tin cá nhân hay báo giá.
            </p>

            <div className="mt-4">
              <QrCodeView
                value={publicUrl}
                ticketCode={ticket.code}
                deviceName={ticket.deviceName}
                size={180}
                showActions
              />
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-medium text-slate-500">QR Token ngẫu nhiên</p>
              <p className="mt-0.5 break-all font-mono text-xs text-slate-800">
                {ticket.qrToken}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleCopyQrLink}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Sao chép link tra cứu
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ page: 'lookup', initialQuery: ticket.qrToken })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Mở trang tra cứu công khai
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
