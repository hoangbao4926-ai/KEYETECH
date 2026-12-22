export type UserRole = 'customer' | 'technician' | 'admin';

export type TicketStatus =
  | 'PENDING'
  | 'RECEIVED'
  | 'DIAGNOSING'
  | 'WAITING_APPROVAL'
  | 'APPROVED'
  | 'IN_REPAIR'
  | 'COMPLETED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface RepairEvent {
  id: string;
  ticketId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  type:
    | 'CREATED'
    | 'STATUS_CHANGED'
    | 'ASSIGNED'
    | 'QUOTE_SENT'
    | 'QUOTE_APPROVED'
    | 'QUOTE_REJECTED'
    | 'PART_ATTACHED'
    | 'NOTE_ADDED';
  fromStatus?: TicketStatus;
  toStatus?: TicketStatus;
  /** Filtered note visible on public QR lookup (must never contain pricing or PII). */
  publicNote: string;
  /** Internal note visible strictly to assigned technician, admin, or (when appropriate) ticket owner. */
  internalNote?: string;
  createdAt: string;
}

export interface TicketPartUsage {
  id: string;
  inventoryId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceVnd: number;
  addedAt: string;
  addedByName: string;
}

export interface RepairTicket {
  id: string;
  /** Format: KT-yyyyMMdd-XXXXX */
  code: string;
  /** Cryptographically random token embedded inside QR code (zero PII, zero sequential ID). */
  qrToken: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  technicianId: string | null;
  technicianName: string | null;
  deviceName: string;
  brand: string;
  serialImei: string;
  issueDescription: string;
  status: TicketStatus;
  /** Integer VND amount (avoids floating-point drift of double vs decimal(18,2)). */
  quotedAmountVnd: number | null;
  /** Locked once customer approves the quote (previously unused FinalAmount). */
  finalAmountVnd: number | null;
  quoteNote?: string;
  rejectionReason?: string;
  partsUsed: TicketPartUsage[];
  /** Optimistic concurrency token (rowversion equivalent). */
  version: number;
  createdAt: string;
  updatedAt: string;
  slaTargetHours: number;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  minQuantity: number;
  /** Exact integer VND amount (consistent decimal precision, no floating-point mismatch). */
  unitPriceVnd: number;
  updatedAt: string;
}

export interface KeyetechStore {
  schemaVersion: number;
  users: UserAccount[];
  tickets: RepairTicket[];
  events: RepairEvent[];
  inventory: InventoryItem[];
}

export type AppView =
  | { page: 'home' }
  | { page: 'lookup'; initialQuery?: string }
  | { page: 'login' }
  | { page: 'register' }
  | { page: 'forbidden' }
  | { page: 'dashboard' }
  | { page: 'tickets' }
  | { page: 'ticket-create' }
  | { page: 'ticket-detail'; ticketId: string }
  | { page: 'users' }
  | { page: 'inventory' }
  | { page: 'password' };

export const ORDERED_STATUS_FLOW: TicketStatus[] = [
  'PENDING',
  'RECEIVED',
  'DIAGNOSING',
  'WAITING_APPROVAL',
  'APPROVED',
  'IN_REPAIR',
  'COMPLETED',
  'DELIVERED',
];

/**
 * Strict State Machine governing valid repair ticket transitions.
 * Note: WAITING_APPROVAL -> APPROVED / CANCELLED is triggered via customer quote response,
 * while admin can also cancel before delivery if needed.
 */
export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  PENDING: ['RECEIVED', 'CANCELLED'],
  RECEIVED: ['DIAGNOSING', 'CANCELLED'],
  DIAGNOSING: ['WAITING_APPROVAL', 'CANCELLED'],
  WAITING_APPROVAL: ['APPROVED', 'CANCELLED'],
  APPROVED: ['IN_REPAIR'],
  IN_REPAIR: ['COMPLETED'],
  COMPLETED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export interface StatusMeta {
  code: TicketStatus;
  label: string;
  shortLabel: string;
  description: string;
  textColor: string;
  barColor: string;
  dotColor: string;
  surfaceClass: string;
  borderClass: string;
  stepIndex: number;
}

export const STATUS_META: Record<TicketStatus, StatusMeta> = {
  PENDING: {
    code: 'PENDING',
    label: 'Chờ tiếp nhận',
    shortLabel: 'Chờ nhận',
    description: 'Phiếu đã khởi tạo, đang chờ quầy tiếp nhận thiết bị.',
    textColor: 'text-amber-800',
    barColor: '#D97706',
    dotColor: 'bg-amber-500',
    surfaceClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    stepIndex: 0,
  },
  RECEIVED: {
    code: 'RECEIVED',
    label: 'Đã tiếp nhận',
    shortLabel: 'Đã nhận',
    description: 'Thiết bị đã có mặt tại trung tâm và được gắn tem QR.',
    textColor: 'text-sky-800',
    barColor: '#0284C7',
    dotColor: 'bg-sky-500',
    surfaceClass: 'bg-sky-50',
    borderClass: 'border-sky-200',
    stepIndex: 1,
  },
  DIAGNOSING: {
    code: 'DIAGNOSING',
    label: 'Đang kiểm tra',
    shortLabel: 'Kiểm tra',
    description: 'Kỹ thuật viên đang đo đạc và xác định nguyên nhân lỗi.',
    textColor: 'text-blue-800',
    barColor: '#2563EB',
    dotColor: 'bg-blue-600',
    surfaceClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
    stepIndex: 2,
  },
  WAITING_APPROVAL: {
    code: 'WAITING_APPROVAL',
    label: 'Chờ duyệt báo giá',
    shortLabel: 'Chờ duyệt',
    description: 'Đã gửi báo giá, đang chờ khách hàng xác nhận.',
    textColor: 'text-indigo-800',
    barColor: '#4F46E5',
    dotColor: 'bg-indigo-600',
    surfaceClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200',
    stepIndex: 3,
  },
  APPROVED: {
    code: 'APPROVED',
    label: 'Đã duyệt báo giá',
    shortLabel: 'Đã duyệt',
    description: 'Khách hàng đã đồng ý chi phí và chốt giá sửa chữa.',
    textColor: 'text-teal-800',
    barColor: '#0D9488',
    dotColor: 'bg-teal-600',
    surfaceClass: 'bg-teal-50',
    borderClass: 'border-teal-200',
    stepIndex: 4,
  },
  IN_REPAIR: {
    code: 'IN_REPAIR',
    label: 'Đang sửa chữa',
    shortLabel: 'Đang sửa',
    description: 'Kỹ thuật viên đang tiến hành thay thế hoặc sửa chữa.',
    textColor: 'text-cyan-800',
    barColor: '#0891B2',
    dotColor: 'bg-cyan-600',
    surfaceClass: 'bg-cyan-50',
    borderClass: 'border-cyan-200',
    stepIndex: 5,
  },
  COMPLETED: {
    code: 'COMPLETED',
    label: 'Hoàn thành',
    shortLabel: 'Hoàn thành',
    description: 'Thiết bị đã sửa xong và vượt qua kiểm tra chức năng.',
    textColor: 'text-emerald-800',
    barColor: '#059669',
    dotColor: 'bg-emerald-600',
    surfaceClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    stepIndex: 6,
  },
  DELIVERED: {
    code: 'DELIVERED',
    label: 'Đã bàn giao',
    shortLabel: 'Bàn giao',
    description: 'Khách hàng đã nhận lại thiết bị và hoàn tất phiếu.',
    textColor: 'text-slate-700',
    barColor: '#475569',
    dotColor: 'bg-slate-600',
    surfaceClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
    stepIndex: 7,
  },
  CANCELLED: {
    code: 'CANCELLED',
    label: 'Đã hủy',
    shortLabel: 'Đã hủy',
    description: 'Phiếu đã dừng xử lý hoặc khách hàng từ chối báo giá.',
    textColor: 'text-rose-800',
    barColor: '#E11D48',
    dotColor: 'bg-rose-600',
    surfaceClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
    stepIndex: -1,
  },
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Quản trị viên',
  technician: 'Kỹ thuật viên',
  customer: 'Khách hàng',
};

export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!name || !domain) return '***';
  const visible = name.slice(0, Math.min(2, name.length));
  return `${visible}***@${domain}`;
}
