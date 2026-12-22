import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  Lock,
  QrCode,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  ORDERED_STATUS_FLOW,
  STATUS_META,
  formatDateTime,
  formatVnd,
  type AppView,
  type KeyetechStore,
  type RepairTicket,
  type UserAccount,
} from '../../types/keyetech';
import {
  canViewTicketDetail,
  extractTokenFromQrPayload,
  sanitizePublicNote,
} from '../../lib/storage';
import { PublicHeader } from './PublicHeader';

interface QrLookupPageProps {
  store: KeyetechStore;
  currentUser: UserAccount | null;
  initialQuery?: string;
  onNavigate: (view: AppView) => void;
}

export function QrLookupPage({
  store,
  currentUser,
  initialQuery = '',
  onNavigate,
}: QrLookupPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [searchedQuery, setSearchedQuery] = useState(initialQuery);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setSearchedQuery(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function findTicket(raw: string): RepairTicket | null {
    const cleaned = extractTokenFromQrPayload(raw).toLowerCase();
    if (!cleaned) return null;
    return (
      store.tickets.find(
        (t) => t.qrToken.toLowerCase() === cleaned || t.code.toLowerCase() === cleaned
      ) ?? null
    );
  }

  const matchedTicket = searchedQuery ? findTicket(searchedQuery) : null;
  const authorizedToViewFull =
    matchedTicket !== null && canViewTicketDetail(currentUser, matchedTicket);

  const ticketEvents = matchedTicket
    ? [...store.events]
        .filter((e) => e.ticketId === matchedTicket.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setScanError(null);
    setSearchedQuery(query.trim());
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Không thể khởi tạo bộ đọc ảnh.');
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);
      if (!decoded?.data) {
        setScanError('Không phát hiện được mã QR rõ ràng trong ảnh. Hãy thử ảnh sắc nét hơn.');
        return;
      }
      const token = extractTokenFromQrPayload(decoded.data);
      setQuery(token);
      setSearchedQuery(token);
    } catch {
      setScanError('Không thể đọc tệp ảnh này. Vui lòng chọn ảnh PNG hoặc JPG hợp lệ.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function stopCamera() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setScanError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScanError('Trình duyệt hiện tại không hỗ trợ quét camera trực tiếp.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanFrame();
        }
      }, 100);
    } catch {
      setScanError(
        'Không thể truy cập camera. Bạn vẫn có thể tải ảnh QR lên hoặc nhập mã phiếu thủ công.'
      );
      stopCamera();
    }
  }

  function scanFrame() {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data) {
          const token = extractTokenFromQrPayload(decoded.data);
          setQuery(token);
          setSearchedQuery(token);
          stopCamera();
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }

  const demoPicks = store.tickets.slice(0, 3);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicHeader currentUser={currentUser} activePage="lookup" onNavigate={onNavigate} />

      <main className="kt-enter mx-auto max-w-4xl px-6 py-10">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Về trang chủ
        </button>

        <div className="mt-4">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Tra cứu tiến độ bằng mã QR
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Nhập mã phiếu, token QR, hoặc tải ảnh tem QR để kiểm tra trạng thái sửa chữa công khai.
            Số tiền báo giá và thông tin liên hệ được bảo vệ cho đến khi bạn đăng nhập đúng chủ phiếu.
          </p>
        </div>

        {/* Search & Scan Panel */}
        <section className="mt-7 rounded-xl border border-slate-200 bg-white p-6">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nhập mã phiếu (KT-...) hoặc token QR ngẫu nhiên"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Tra cứu
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Tải ảnh QR để quét
            </button>
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              {cameraActive ? (
                <>
                  <CameraOff className="h-3.5 w-3.5 text-rose-600" />
                  Tắt camera
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5" />
                  Quét bằng camera
                </>
              )}
            </button>
          </div>

          {scanError ? (
            <p className="mt-3 text-xs font-medium text-rose-600">{scanError}</p>
          ) : null}

          {cameraActive ? (
            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
              <video
                ref={videoRef}
                muted
                playsInline
                className="mx-auto max-h-72 w-full object-cover"
              />
              <p className="py-2 text-center text-xs text-slate-300">
                Đưa mã QR vào khung hình để tự động tra cứu
              </p>
            </div>
          ) : null}

          {/* Quick Demo Codes */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
            <span>Thử nhanh:</span>
            {demoPicks.map((tk) => (
              <button
                key={tk.id}
                type="button"
                onClick={() => {
                  setQuery(tk.qrToken);
                  setSearchedQuery(tk.qrToken);
                  setScanError(null);
                }}
                className="font-mono text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-blue-600 hover:decoration-blue-600"
              >
                {tk.code}
              </button>
            ))}
          </div>
        </section>

        {/* Results */}
        {searchedQuery && !matchedTicket ? (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-10 text-center">
            <QrCode className="mx-auto h-9 w-9 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              Không tìm thấy phiếu sửa chữa phù hợp
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Kiểm tra lại mã phiếu hoặc token QR. Nếu phiếu vừa được tạo trên thiết bị khác, dữ liệu
              hiện chỉ lưu cục bộ trong trình duyệt này.
            </p>
          </section>
        ) : null}

        {matchedTicket ? (
          <div className="mt-6 space-y-6">
            {/* Ticket Summary Header */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {matchedTicket.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{matchedTicket.brand}</span>
                    <span aria-hidden="true">·</span>
                    <span>Cập nhật {formatDateTime(matchedTicket.updatedAt)}</span>
                  </div>
                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    {matchedTicket.deviceName}
                  </h2>
                  <p className="mt-1 text-sm font-medium">
                    <span className={STATUS_META[matchedTicket.status].textColor}>
                      {STATUS_META[matchedTicket.status].label}
                    </span>
                    <span className="ml-2 font-normal text-slate-500">
                      — {STATUS_META[matchedTicket.status].description}
                    </span>
                  </p>
                </div>

                {authorizedToViewFull ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ page: 'ticket-detail', ticketId: matchedTicket.id })
                    }
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                  >
                    Mở chi tiết & xử lý
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'login' })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Đăng nhập để xem báo giá
                  </button>
                )}
              </div>

              {/* Stepper */}
              <div className="mt-7 border-t border-slate-100 pt-6">
                {matchedTicket.status === 'CANCELLED' ? (
                  <div className="flex items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                    <span>
                      Phiếu sửa chữa đã dừng xử lý (Đã hủy).
                      {authorizedToViewFull && matchedTicket.rejectionReason
                        ? ` Lý do: ${matchedTicket.rejectionReason}`
                        : ''}
                    </span>
                  </div>
                ) : (
                  <div className="overflow-x-auto pb-2">
                    <div className="grid min-w-[680px] grid-cols-8 gap-2">
                      {ORDERED_STATUS_FLOW.map((statusCode, idx) => {
                        const currentIdx = STATUS_META[matchedTicket.status].stepIndex;
                        const isDone = idx < currentIdx;
                        const isCurrent = idx === currentIdx;
                        return (
                          <div key={statusCode} className="flex flex-col items-start">
                            <div className="flex w-full items-center gap-1.5">
                              <div
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                                  isDone
                                    ? 'bg-emerald-600 text-white'
                                    : isCurrent
                                    ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                                    : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                              </div>
                              {idx < ORDERED_STATUS_FLOW.length - 1 ? (
                                <div
                                  className={`h-0.5 flex-1 ${
                                    isDone ? 'bg-emerald-500' : 'bg-slate-200'
                                  }`}
                                />
                              ) : null}
                            </div>
                            <span
                              className={`mt-2 text-[11px] leading-tight ${
                                isCurrent
                                  ? 'font-semibold text-blue-700'
                                  : isDone
                                  ? 'font-medium text-slate-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {STATUS_META[statusCode].shortLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Privacy notice vs authorized pricing */}
              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Serial / IMEI</p>
                  <p className="mt-1 font-mono text-sm font-medium text-slate-900">
                    {authorizedToViewFull
                      ? matchedTicket.serialImei
                      : `••••${matchedTicket.serialImei.slice(-4)}`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Báo giá sửa chữa</p>
                  <p className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                    {authorizedToViewFull
                      ? formatVnd(matchedTicket.finalAmountVnd ?? matchedTicket.quotedAmountVnd)
                      : 'Đã ẩn (chỉ chủ phiếu)'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Phiên bản dữ liệu</p>
                  <p className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                    #{matchedTicket.version}
                  </p>
                </div>
              </div>
            </section>

            {/* Filtered Public Timeline */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-base font-semibold text-slate-900">
                  Lịch sử cập nhật {authorizedToViewFull ? '(đầy đủ)' : '(đã lọc công khai)'}
                </h3>
                {!authorizedToViewFull ? (
                  <span className="text-xs text-slate-500">
                    Đã loại bỏ ghi chú nội bộ và chi phí báo giá
                  </span>
                ) : null}
              </div>

              <div className="mt-5 divide-y divide-slate-100">
                {ticketEvents.map((ev) => (
                  <div key={ev.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-800">
                        {ev.toStatus ? STATUS_META[ev.toStatus].label : 'Cập nhật tiến độ'}
                      </span>
                      <span className="font-mono tabular-nums">{formatDateTime(ev.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">
                      {sanitizePublicNote(ev.publicNote)}
                    </p>
                    {authorizedToViewFull && ev.internalNote ? (
                      <p className="mt-1.5 rounded bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                        Ghi chú nội bộ: {ev.internalNote}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
