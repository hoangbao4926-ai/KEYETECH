import { useState, type FormEvent } from 'react';
import { ArrowRight, Lock, QrCode, Search, ShieldCheck, Wrench } from 'lucide-react';
import {
  STATUS_META,
  formatDateTime,
  type AppView,
  type RepairTicket,
  type UserAccount,
} from '../../types/keyetech';
import { PublicHeader } from './PublicHeader';

interface HomePageProps {
  tickets: RepairTicket[];
  currentUser: UserAccount | null;
  onNavigate: (view: AppView) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_repair_lab_1797924110383.jpg';
const QR_IMAGE = '/src/assets/images/qr_tracking_device_1797924111235.jpg';
const BENCH_IMAGE = '/src/assets/images/tech_diagnostics_bench_1797924111871.jpg';

export function HomePage({ tickets, currentUser, onNavigate }: HomePageProps) {
  const [lookupInput, setLookupInput] = useState('');

  const totalCount = tickets.length;
  const pendingCount = tickets.filter((t) => t.status === 'PENDING').length;
  const activeCount = tickets.filter((t) =>
    ['RECEIVED', 'DIAGNOSING', 'WAITING_APPROVAL', 'APPROVED', 'IN_REPAIR'].includes(t.status)
  ).length;
  const doneCount = tickets.filter((t) =>
    ['COMPLETED', 'DELIVERED'].includes(t.status)
  ).length;

  // Spec F08 + Privacy fix: 6 latest tickets with customer PII strictly anonymized
  const recentSix = [...tickets]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  function handleLookupSubmit(e: FormEvent) {
    e.preventDefault();
    onNavigate({ page: 'lookup', initialQuery: lookupInput.trim() });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicHeader currentUser={currentUser} activePage="home" onNavigate={onNavigate} />

      {/* Split Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-10 px-6 py-14 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium text-blue-600">
              Hệ thống theo dõi sửa chữa thiết bị công nghệ
            </p>
            <h1 className="text-balance mt-3 text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 lg:text-[2.85rem]">
              Quản lý sửa chữa minh bạch bằng mã QR bảo mật
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Mỗi thiết bị được cấp một mã QR chứa token ngẫu nhiên riêng biệt. Khách hàng tra cứu
              tiến độ tức thì mà không lộ thông tin cá nhân, duyệt báo giá rõ ràng và lưu vết lịch sử
              chống ghi đè đồng thời.
            </p>

            {/* Quick Lookup Form */}
            <form
              onSubmit={handleLookupSubmit}
              className="mt-8 flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="Nhập mã phiếu (VD: KT-20261221-8F4A2) hoặc token QR"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <QrCode className="h-4 w-4" />
                Tra cứu ngay
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'lookup' })}
                className="font-medium text-slate-700 underline-offset-4 hover:text-blue-600 hover:underline"
              >
                Quét ảnh QR bằng tệp hoặc camera
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() =>
                  onNavigate(currentUser ? { page: 'dashboard' } : { page: 'register' })
                }
                className="font-medium text-slate-700 underline-offset-4 hover:text-blue-600 hover:underline"
              >
                {currentUser ? 'Mở bảng điều khiển' : 'Đăng ký tài khoản khách hàng'}
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:col-span-6">
            <img
              src={HERO_IMAGE}
              alt="Bàn kỹ thuật sửa chữa thiết bị công nghệ sạch sẽ tại KEYETECH"
              referrerPolicy="no-referrer"
              className="h-72 w-full object-cover lg:h-full"
            />
          </div>
        </div>
      </section>

      {/* Full-width 4-column live KPI strip */}
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-slate-200 px-6 md:grid-cols-4 md:divide-x md:divide-y-0">
          {[
            { label: 'Tổng phiếu ghi nhận', value: totalCount, note: 'Toàn hệ thống' },
            { label: 'Chờ tiếp nhận', value: pendingCount, note: 'Cần xác nhận quầy' },
            { label: 'Đang kiểm tra & sửa', value: activeCount, note: 'Trong quy trình' },
            { label: 'Hoàn thành & bàn giao', value: doneCount, note: 'Đã qua kiểm thử' },
          ].map((stat) => (
            <div key={stat.label} className="px-5 py-7 first:pl-0 last:pr-0">
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{stat.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Latest Tickets (Anonymized — fixes weakness #4) */}
      <section id="recent-tickets" className="mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              6 phiếu sửa chữa cập nhật gần nhất
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Danh sách công khai đã ẩn toàn bộ tên khách hàng, email, số điện thoại và số tiền báo giá.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'lookup' })}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 transition-colors hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            Mở trang tra cứu QR
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-5 py-3">Thiết bị</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Cập nhật gần nhất</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSix.map((ticket) => {
                  const meta = STATUS_META[ticket.status];
                  return (
                    <tr key={ticket.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {ticket.code}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">{ticket.deviceName}</div>
                        <div className="text-xs text-slate-500">{ticket.brand}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap">
                        <span className={meta.textColor}>{meta.label}</span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(ticket.updatedAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ page: 'lookup', initialQuery: ticket.qrToken })
                          }
                          className="text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 hover:underline"
                        >
                          Xem tiến độ
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* QR Security & Differentiator Section */}
      <section id="security-model" className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:col-span-5">
            <img
              src={QR_IMAGE}
              alt="Tem phiếu mã QR đặt cạnh laptop và điện thoại thông minh"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div className="lg:col-span-7">
            <h2 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Phân lớp bảo mật giữa tra cứu công khai và chủ sở hữu
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Khác với phiếu tra cứu thông thường chỉ in ID tuần tự và hiển thị toàn bộ nội dung,
              KEYETECH tách biệt rõ dữ liệu được phép công khai với dữ liệu riêng tư của khách hàng.
            </p>

            <div className="mt-7 grid grid-cols-1 gap-6 border-t border-slate-200 pt-7 sm:grid-cols-2">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <QrCode className="h-4 w-4 text-blue-600" />
                  Khi quét QR công khai
                </div>
                <ul className="mt-2.5 space-y-2 text-sm text-slate-600">
                  <li>Hiển thị mã phiếu, tên thiết bị và hãng sản xuất</li>
                  <li>Hiển thị trạng thái hiện tại và lịch sử đã lọc</li>
                  <li>Ẩn hoàn toàn tên, email, SĐT và số tiền báo giá</li>
                </ul>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Lock className="h-4 w-4 text-slate-800" />
                  Khi đăng nhập đúng vai trò
                </div>
                <ul className="mt-2.5 space-y-2 text-sm text-slate-600">
                  <li>Chủ phiếu xem báo giá chi tiết, duyệt hoặc từ chối</li>
                  <li>Kỹ thuật viên chỉ thấy phiếu được phân công</li>
                  <li>Chống ghi đè đồng thời bằng kiểm tra phiên bản</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Workflow */}
      <section id="workflow" className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Quy trình kiểm soát 9 trạng thái chặt chẽ
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Hệ thống áp dụng State Machine bắt buộc đi đúng thứ tự từng bước, mọi thao tác đều ghi
              vào nhật ký lịch sử bất biến.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {[
                {
                  index: '01. Tạo phiếu & cấp QR',
                  desc: 'Khách hàng khai báo thiết bị và lỗi. Hệ thống tự sinh mã KT-yyyyMMdd-XXXXX và token QR ngẫu nhiên.',
                },
                {
                  index: '02. Tiếp nhận & phân công',
                  desc: 'Quản trị viên gán trực tiếp kỹ thuật viên phụ trách trên giao diện và xác nhận nhận máy.',
                },
                {
                  index: '03. Kiểm tra & báo giá',
                  desc: 'Kỹ thuật viên đo lỗi, gửi chi phí dự kiến và chuyển sang trạng thái chờ duyệt báo giá.',
                },
                {
                  index: '04. Sửa chữa & bàn giao',
                  desc: 'Khách duyệt để khóa giá cuối cùng, kỹ thuật viên tiến hành sửa, kiểm thử và bàn giao máy.',
                },
              ].map((step) => (
                <div key={step.index} className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-slate-900">{step.index}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:col-span-5">
            <img
              src={BENCH_IMAGE}
              alt="Dụng cụ kiểm tra và sửa chữa thiết bị công nghệ chính xác"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-900">KEYETECH</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
              Dữ liệu demo lưu cục bộ trên trình duyệt
            </span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'lookup' })}
              className="hover:text-slate-900"
            >
              Tra cứu QR
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'login' })}
              className="inline-flex items-center gap-1 hover:text-slate-900"
            >
              <Wrench className="h-3.5 w-3.5" />
              Khu vực vận hành
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
