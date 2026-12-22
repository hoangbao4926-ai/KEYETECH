import { createSeedStore, hashPasswordLocal } from '../data/seed';
import {
  ALLOWED_TRANSITIONS,
  STATUS_META,
  type InventoryItem,
  type KeyetechStore,
  type RepairEvent,
  type RepairTicket,
  type TicketStatus,
  type UserAccount,
  type UserRole,
} from '../types/keyetech';

const STORAGE_KEY = 'keyetech_store_v1';
const SESSION_KEY = 'keyetech_session_v1';

export interface SessionInfo {
  userId: string;
  issuedAt: string;
  expiresAt: string;
}

export interface ActionResult<T = KeyetechStore> {
  ok: boolean;
  data?: T;
  error?: string;
  conflict?: boolean;
  ticket?: RepairTicket;
  user?: UserAccount;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function generateRandomQrToken(): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateTicketCode(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(5);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 5; i++) suffix += alphabet[bytes[i] % alphabet.length];
  } else {
    for (let i = 0; i < 5; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `KT-${yyyy}${mm}${dd}-${suffix}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface PasswordValidation {
  lengthOk: boolean;
  upperOk: boolean;
  lowerOk: boolean;
  numberOk: boolean;
  specialOk: boolean;
  valid: boolean;
}

export function validatePasswordStrength(password: string): PasswordValidation {
  const lengthOk = password.length >= 8;
  const upperOk = /[A-Z]/.test(password);
  const lowerOk = /[a-z]/.test(password);
  const numberOk = /[0-9]/.test(password);
  const specialOk = /[^A-Za-z0-9]/.test(password);
  return {
    lengthOk,
    upperOk,
    lowerOk,
    numberOk,
    specialOk,
    valid: lengthOk && upperOk && lowerOk && numberOk && specialOk,
  };
}

/**
 * Strips currency amounts and phone numbers out of public notes to prevent accidental leakage
 * on the unauthenticated QR tracking page.
 */
export function sanitizePublicNote(note: string): string {
  return note
    .replace(/\b\d{1,3}(?:[.,]\d{3})+\s?(?:đ|vnd|vnđ)?\b/gi, '[đã ẩn chi phí]')
    .replace(/\b0\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g, '[đã ẩn liên hệ]')
    .trim();
}

export function buildPublicTrackingUrl(qrToken: string): string {
  if (typeof window === 'undefined') return `?qr=${encodeURIComponent(qrToken)}`;
  const url = new URL(window.location.href);
  url.search = `?qr=${encodeURIComponent(qrToken)}`;
  url.hash = '';
  return url.toString();
}

export function extractTokenFromQrPayload(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const param = parsed.searchParams.get('qr') || parsed.searchParams.get('token');
    if (param) return param.trim();
  } catch {
    // Plain code or token, not a URL
  }
  return trimmed;
}

export function loadStore(): KeyetechStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedStore();
      saveStore(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as KeyetechStore;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.tickets)) {
      const seeded = createSeedStore();
      saveStore(seeded);
      return seeded;
    }
    return parsed;
  } catch {
    const seeded = createSeedStore();
    saveStore(seeded);
    return seeded;
  }
}

export function saveStore(store: KeyetechStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDemoStore(): KeyetechStore {
  const seeded = createSeedStore();
  saveStore(seeded);
  return seeded;
}

export function loadSession(): SessionInfo | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SessionInfo;
    if (!session.userId || !session.expiresAt) return null;
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    // Sliding 8-hour renewal matching spec F03
    const renewed: SessionInfo = {
      userId: session.userId,
      issuedAt: session.issuedAt,
      expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(renewed));
    return renewed;
  } catch {
    return null;
  }
}

export function createSession(userId: string): SessionInfo {
  const session: SessionInfo = {
    userId,
    issuedAt: nowIso(),
    expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function authenticateUser(
  store: KeyetechStore,
  email: string,
  password: string
): ActionResult<UserAccount> {
  const normalized = email.trim().toLowerCase();
  const user = store.users.find((u) => u.email.toLowerCase() === normalized);
  if (!user) {
    return { ok: false, error: 'Email hoặc mật khẩu chưa chính xác.' };
  }
  if (!user.isActive) {
    return { ok: false, error: 'Tài khoản này đang bị khóa. Vui lòng liên hệ quản trị viên.' };
  }
  const hashed = hashPasswordLocal(password);
  if (user.passwordHash !== hashed) {
    return { ok: false, error: 'Email hoặc mật khẩu chưa chính xác.' };
  }
  return { ok: true, data: user, user };
}

export function registerCustomer(
  store: KeyetechStore,
  payload: { fullName: string; email: string; phone?: string; password: string }
): ActionResult {
  const fullName = payload.fullName.trim();
  const email = payload.email.trim().toLowerCase();
  if (!fullName) return { ok: false, error: 'Vui lòng nhập họ và tên.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
  }
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    return { ok: false, error: 'Email này đã được đăng ký trong hệ thống.' };
  }
  if (!validatePasswordStrength(payload.password).valid) {
    return {
      ok: false,
      error: 'Mật khẩu phải từ 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
    };
  }

  const newUser: UserAccount = {
    id: generateId('u'),
    fullName,
    email,
    phone: payload.phone?.trim() || undefined,
    passwordHash: hashPasswordLocal(payload.password),
    role: 'customer', // Spec F01: always customer
    isActive: true,
    createdAt: nowIso(),
  };

  const next: KeyetechStore = {
    ...store,
    users: [newUser, ...store.users],
  };
  saveStore(next);
  return { ok: true, data: next, user: newUser };
}

export function changeUserPassword(
  store: KeyetechStore,
  userId: string,
  oldPassword: string,
  newPassword: string
): ActionResult {
  const user = store.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'Không tìm thấy tài khoản.' };
  if (user.passwordHash !== hashPasswordLocal(oldPassword)) {
    return { ok: false, error: 'Mật khẩu hiện tại chưa chính xác.' };
  }
  if (!validatePasswordStrength(newPassword).valid) {
    return {
      ok: false,
      error: 'Mật khẩu mới phải từ 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
    };
  }
  const next: KeyetechStore = {
    ...store,
    users: store.users.map((u) =>
      u.id === userId ? { ...u, passwordHash: hashPasswordLocal(newPassword) } : u
    ),
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function updateUserRole(
  store: KeyetechStore,
  actor: UserAccount,
  targetUserId: string,
  newRole: UserRole
): ActionResult {
  if (actor.role !== 'admin') return { ok: false, error: 'Bạn không có quyền thực hiện thao tác này.' };
  if (actor.id === targetUserId && newRole !== 'admin') {
    return { ok: false, error: 'Không thể tự hạ quyền quản trị viên đang đăng nhập.' };
  }
  const next: KeyetechStore = {
    ...store,
    users: store.users.map((u) => (u.id === targetUserId ? { ...u, role: newRole } : u)),
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function toggleUserActive(
  store: KeyetechStore,
  actor: UserAccount,
  targetUserId: string
): ActionResult {
  if (actor.role !== 'admin') return { ok: false, error: 'Bạn không có quyền thực hiện thao tác này.' };
  if (actor.id === targetUserId) {
    return { ok: false, error: 'Không thể tự khóa tài khoản đang đăng nhập.' };
  }
  const next: KeyetechStore = {
    ...store,
    users: store.users.map((u) =>
      u.id === targetUserId ? { ...u, isActive: !u.isActive } : u
    ),
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function canViewTicketDetail(user: UserAccount | null, ticket: RepairTicket): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'customer') return ticket.customerId === user.id;
  if (user.role === 'technician') return ticket.technicianId === user.id;
  return false;
}

export function getVisibleTickets(store: KeyetechStore, user: UserAccount): RepairTicket[] {
  const sorted = [...store.tickets].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  if (user.role === 'admin') return sorted.slice(0, 300); // Spec section 1
  if (user.role === 'technician') return sorted.filter((t) => t.technicianId === user.id);
  return sorted.filter((t) => t.customerId === user.id);
}

export function createRepairTicket(
  store: KeyetechStore,
  actor: UserAccount,
  payload: {
    deviceName: string;
    brand: string;
    serialImei: string;
    issueDescription: string;
  }
): ActionResult {
  if (actor.role !== 'customer') {
    return { ok: false, error: 'Chỉ tài khoản khách hàng mới được khởi tạo phiếu mới.' };
  }
  const deviceName = payload.deviceName.trim();
  const issueDescription = payload.issueDescription.trim();
  if (!deviceName) return { ok: false, error: 'Vui lòng nhập tên thiết bị.' };
  if (!issueDescription) return { ok: false, error: 'Vui lòng mô tả tình trạng lỗi.' };

  const timestamp = nowIso();
  let code = generateTicketCode();
  while (store.tickets.some((t) => t.code === code)) {
    code = generateTicketCode();
  }
  let qrToken = generateRandomQrToken();
  while (store.tickets.some((t) => t.qrToken === qrToken)) {
    qrToken = generateRandomQrToken();
  }

  const newTicket: RepairTicket = {
    id: generateId('tk'),
    code,
    qrToken,
    customerId: actor.id,
    customerName: actor.fullName,
    customerEmail: actor.email,
    customerPhone: actor.phone,
    technicianId: null,
    technicianName: null,
    deviceName,
    brand: payload.brand.trim() || 'Khác',
    serialImei: payload.serialImei.trim() || 'Chưa cung cấp',
    issueDescription,
    status: 'PENDING',
    quotedAmountVnd: null,
    finalAmountVnd: null,
    partsUsed: [],
    version: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    slaTargetHours: 24,
  };

  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId: newTicket.id,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: 'CREATED',
    toStatus: 'PENDING',
    publicNote: 'Khởi tạo phiếu sửa chữa và cấp mã QR theo dõi.',
    createdAt: timestamp,
  };

  const next: KeyetechStore = {
    ...store,
    tickets: [newTicket, ...store.tickets],
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next, ticket: newTicket };
}

function checkVersion(ticket: RepairTicket, expectedVersion: number): string | null {
  if (ticket.version !== expectedVersion) {
    return `Xung đột dữ liệu: Phiếu đã được cập nhật lên phiên bản #${ticket.version} bởi người khác. Vui lòng tải lại để xem trạng thái mới nhất.`;
  }
  return null;
}

export function assignTechnician(
  store: KeyetechStore,
  actor: UserAccount,
  ticketId: string,
  technicianId: string | null,
  expectedVersion: number
): ActionResult {
  if (actor.role !== 'admin') {
    return { ok: false, error: 'Chỉ quản trị viên mới có quyền phân công kỹ thuật viên.' };
  }
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) return { ok: false, error: 'Không tìm thấy phiếu sửa chữa.' };
  const conflictMsg = checkVersion(ticket, expectedVersion);
  if (conflictMsg) return { ok: false, conflict: true, error: conflictMsg };

  const tech = technicianId
    ? store.users.find((u) => u.id === technicianId && u.role === 'technician' && u.isActive)
    : null;
  if (technicianId && !tech) {
    return { ok: false, error: 'Kỹ thuật viên được chọn không hợp lệ hoặc đang bị khóa.' };
  }

  const timestamp = nowIso();
  const updated: RepairTicket = {
    ...ticket,
    technicianId: tech ? tech.id : null,
    technicianName: tech ? tech.fullName : null,
    version: ticket.version + 1,
    updatedAt: timestamp,
  };
  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: 'ASSIGNED',
    publicNote: tech
      ? 'Phiếu đã được phân công kỹ thuật viên phụ trách.'
      : 'Đã gỡ phân công kỹ thuật viên, phiếu đang chờ điều phối lại.',
    internalNote: tech ? `Giao kỹ thuật viên: ${tech.fullName}` : 'Gỡ phân công hiện tại.',
    createdAt: timestamp,
  };

  const next: KeyetechStore = {
    ...store,
    tickets: store.tickets.map((t) => (t.id === ticketId ? updated : t)),
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next, ticket: updated };
}

export function transitionTicketStatus(
  store: KeyetechStore,
  actor: UserAccount,
  ticketId: string,
  targetStatus: TicketStatus,
  publicNote: string,
  internalNote: string,
  expectedVersion: number
): ActionResult {
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) return { ok: false, error: 'Không tìm thấy phiếu sửa chữa.' };

  const isAllowedActor =
    actor.role === 'admin' || (actor.role === 'technician' && ticket.technicianId === actor.id);
  if (!isAllowedActor) {
    return { ok: false, error: 'Bạn không có quyền cập nhật trạng thái phiếu này.' };
  }

  const conflictMsg = checkVersion(ticket, expectedVersion);
  if (conflictMsg) return { ok: false, conflict: true, error: conflictMsg };

  const validNext = ALLOWED_TRANSITIONS[ticket.status];
  if (!validNext.includes(targetStatus)) {
    return {
      ok: false,
      error: `Không thể chuyển trực tiếp từ "${STATUS_META[ticket.status].label}" sang "${STATUS_META[targetStatus].label}".`,
    };
  }

  // WAITING_APPROVAL -> APPROVED is restricted to customer quote approval
  if (ticket.status === 'WAITING_APPROVAL' && targetStatus === 'APPROVED') {
    return {
      ok: false,
      error: 'Trạng thái "Đã duyệt báo giá" chỉ được kích hoạt khi khách hàng xác nhận đồng ý báo giá.',
    };
  }
  // Moving to WAITING_APPROVAL should go through submitQuote so price is recorded
  if (targetStatus === 'WAITING_APPROVAL') {
    return {
      ok: false,
      error: 'Vui lòng gửi báo giá ở khu vực "Báo giá sửa chữa" để chuyển sang Chờ duyệt báo giá.',
    };
  }

  const timestamp = nowIso();
  const updated: RepairTicket = {
    ...ticket,
    status: targetStatus,
    version: ticket.version + 1,
    updatedAt: timestamp,
  };

  const cleanPublic =
    sanitizePublicNote(publicNote) ||
    `Cập nhật trạng thái: ${STATUS_META[targetStatus].label}.`;

  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: 'STATUS_CHANGED',
    fromStatus: ticket.status,
    toStatus: targetStatus,
    publicNote: cleanPublic,
    internalNote: internalNote.trim() || undefined,
    createdAt: timestamp,
  };

  const next: KeyetechStore = {
    ...store,
    tickets: store.tickets.map((t) => (t.id === ticketId ? updated : t)),
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next, ticket: updated };
}

export function submitTicketQuote(
  store: KeyetechStore,
  actor: UserAccount,
  ticketId: string,
  amountVnd: number,
  quoteNote: string,
  expectedVersion: number
): ActionResult {
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) return { ok: false, error: 'Không tìm thấy phiếu sửa chữa.' };

  const isAllowedActor =
    actor.role === 'admin' || (actor.role === 'technician' && ticket.technicianId === actor.id);
  if (!isAllowedActor) {
    return { ok: false, error: 'Bạn không có quyền gửi báo giá cho phiếu này.' };
  }
  const conflictMsg = checkVersion(ticket, expectedVersion);
  if (conflictMsg) return { ok: false, conflict: true, error: conflictMsg };

  if (ticket.status === 'CANCELLED' || ticket.status === 'DELIVERED') {
    return { ok: false, error: 'Không thể gửi báo giá cho phiếu đã hủy hoặc đã bàn giao.' };
  }
  if (!['DIAGNOSING', 'WAITING_APPROVAL'].includes(ticket.status)) {
    return {
      ok: false,
      error: 'Chỉ có thể gửi báo giá khi phiếu đang ở trạng thái "Đang kiểm tra" hoặc cập nhật lại khi "Chờ duyệt báo giá".',
    };
  }
  if (!Number.isFinite(amountVnd) || amountVnd < 0) {
    return { ok: false, error: 'Số tiền báo giá phải là số không âm.' };
  }

  const normalizedAmount = Math.round(amountVnd);
  const timestamp = nowIso();
  const updated: RepairTicket = {
    ...ticket,
    status: 'WAITING_APPROVAL',
    quotedAmountVnd: normalizedAmount,
    quoteNote: quoteNote.trim() || undefined,
    version: ticket.version + 1,
    updatedAt: timestamp,
  };

  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: 'QUOTE_SENT',
    fromStatus: ticket.status,
    toStatus: 'WAITING_APPROVAL',
    publicNote: 'Đã hoàn tất kiểm tra và gửi báo giá tới chủ phiếu để chờ xác nhận.',
    internalNote: `Gửi báo giá ${normalizedAmount.toLocaleString('vi-VN')}đ${quoteNote.trim() ? ` — ${quoteNote.trim()}` : ''}`,
    createdAt: timestamp,
  };

  const next: KeyetechStore = {
    ...store,
    tickets: store.tickets.map((t) => (t.id === ticketId ? updated : t)),
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next, ticket: updated };
}

export function respondToTicketQuote(
  store: KeyetechStore,
  actor: UserAccount,
  ticketId: string,
  decision: 'APPROVE' | 'REJECT',
  rejectionReason: string,
  expectedVersion: number
): ActionResult {
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) return { ok: false, error: 'Không tìm thấy phiếu sửa chữa.' };
  if (actor.id !== ticket.customerId) {
    return { ok: false, error: 'Chỉ chủ phiếu mới có quyền duyệt hoặc từ chối báo giá.' };
  }
  const conflictMsg = checkVersion(ticket, expectedVersion);
  if (conflictMsg) return { ok: false, conflict: true, error: conflictMsg };
  if (ticket.status !== 'WAITING_APPROVAL') {
    return { ok: false, error: 'Phiếu hiện không ở trạng thái chờ duyệt báo giá.' };
  }
  if (decision === 'REJECT' && !rejectionReason.trim()) {
    return { ok: false, error: 'Vui lòng nhập lý do từ chối báo giá.' };
  }

  const timestamp = nowIso();
  const nextStatus: TicketStatus = decision === 'APPROVE' ? 'APPROVED' : 'CANCELLED';
  const updated: RepairTicket = {
    ...ticket,
    status: nextStatus,
    finalAmountVnd: decision === 'APPROVE' ? ticket.quotedAmountVnd : null,
    rejectionReason: decision === 'REJECT' ? rejectionReason.trim() : undefined,
    version: ticket.version + 1,
    updatedAt: timestamp,
  };

  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: decision === 'APPROVE' ? 'QUOTE_APPROVED' : 'QUOTE_REJECTED',
    fromStatus: 'WAITING_APPROVAL',
    toStatus: nextStatus,
    publicNote:
      decision === 'APPROVE'
        ? 'Chủ phiếu đã đồng ý phương án sửa chữa.'
        : 'Chủ phiếu đã từ chối báo giá và yêu cầu đóng phiếu.',
    internalNote:
      decision === 'APPROVE'
        ? `Chốt chi phí FinalAmount: ${(ticket.quotedAmountVnd ?? 0).toLocaleString('vi-VN')}đ`
        : `Lý do từ chối: ${rejectionReason.trim()}`,
    createdAt: timestamp,
  };

  const next: KeyetechStore = {
    ...store,
    tickets: store.tickets.map((t) => (t.id === ticketId ? updated : t)),
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next, ticket: updated };
}

export function addTicketNote(
  store: KeyetechStore,
  actor: UserAccount,
  ticketId: string,
  publicNote: string,
  internalNote: string
): ActionResult {
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) return { ok: false, error: 'Không tìm thấy phiếu sửa chữa.' };
  if (!canViewTicketDetail(actor, ticket)) {
    return { ok: false, error: 'Bạn không có quyền thêm ghi chú cho phiếu này.' };
  }
  const cleanPub = sanitizePublicNote(publicNote);
  const cleanInt = internalNote.trim();
  if (!cleanPub && !cleanInt) {
    return { ok: false, error: 'Vui lòng nhập nội dung ghi chú.' };
  }

  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: 'NOTE_ADDED',
    publicNote: cleanPub || 'Cập nhật ghi chú xử lý nội bộ.',
    internalNote: actor.role === 'customer' ? undefined : cleanInt || undefined,
    createdAt: nowIso(),
  };

  const next: KeyetechStore = {
    ...store,
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next };
}

/**
 * Simulates an external update incrementing ticket.version to demonstrate
 * Optimistic Concurrency Control (rowversion) live during demo.
 */
export function bumpTicketVersionForDemo(
  store: KeyetechStore,
  ticketId: string
): KeyetechStore {
  const next: KeyetechStore = {
    ...store,
    tickets: store.tickets.map((t) =>
      t.id === ticketId ? { ...t, version: t.version + 1, updatedAt: nowIso() } : t
    ),
  };
  saveStore(next);
  return next;
}

export function addInventoryItem(
  store: KeyetechStore,
  actor: UserAccount,
  payload: {
    sku: string;
    name: string;
    category: string;
    quantity: number;
    minQuantity: number;
    unitPriceVnd: number;
  }
): ActionResult {
  if (actor.role !== 'admin') return { ok: false, error: 'Chỉ quản trị viên mới quản lý kho.' };
  const sku = payload.sku.trim().toUpperCase();
  const name = payload.name.trim();
  if (!sku || !name) return { ok: false, error: 'Vui lòng nhập mã SKU và tên linh kiện.' };
  if (store.inventory.some((i) => i.sku.toUpperCase() === sku)) {
    return { ok: false, error: `Mã SKU "${sku}" đã tồn tại trong kho.` };
  }
  if (payload.quantity < 0 || payload.minQuantity < 0 || payload.unitPriceVnd < 0) {
    return { ok: false, error: 'Số lượng, mức tối thiểu và đơn giá không được âm.' };
  }

  const newItem: InventoryItem = {
    id: generateId('inv'),
    sku,
    name,
    category: payload.category.trim() || 'Khác',
    quantity: Math.floor(payload.quantity),
    minQuantity: Math.floor(payload.minQuantity),
    unitPriceVnd: Math.round(payload.unitPriceVnd),
    updatedAt: nowIso(),
  };

  const next: KeyetechStore = {
    ...store,
    inventory: [newItem, ...store.inventory],
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function updateInventoryItem(
  store: KeyetechStore,
  actor: UserAccount,
  itemId: string,
  payload: {
    sku: string;
    name: string;
    category: string;
    minQuantity: number;
    unitPriceVnd: number;
  }
): ActionResult {
  if (actor.role !== 'admin') return { ok: false, error: 'Chỉ quản trị viên mới quản lý kho.' };
  const sku = payload.sku.trim().toUpperCase();
  if (store.inventory.some((i) => i.id !== itemId && i.sku.toUpperCase() === sku)) {
    return { ok: false, error: `Mã SKU "${sku}" đã được dùng bởi linh kiện khác.` };
  }
  if (payload.minQuantity < 0 || payload.unitPriceVnd < 0) {
    return { ok: false, error: 'Mức tồn tối thiểu và đơn giá không được âm.' };
  }
  const next: KeyetechStore = {
    ...store,
    inventory: store.inventory.map((i) =>
      i.id === itemId
        ? {
            ...i,
            sku,
            name: payload.name.trim(),
            category: payload.category.trim() || 'Khác',
            minQuantity: Math.floor(payload.minQuantity),
            unitPriceVnd: Math.round(payload.unitPriceVnd),
            updatedAt: nowIso(),
          }
        : i
    ),
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function adjustInventoryStock(
  store: KeyetechStore,
  actor: UserAccount,
  itemId: string,
  delta: number
): ActionResult {
  if (actor.role !== 'admin') return { ok: false, error: 'Chỉ quản trị viên mới điều chỉnh tồn kho.' };
  const item = store.inventory.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: 'Không tìm thấy linh kiện.' };
  const nextQty = item.quantity + Math.trunc(delta);
  if (nextQty < 0) {
    return { ok: false, error: 'Không thể điều chỉnh làm tồn kho bị âm.' };
  }
  const next: KeyetechStore = {
    ...store,
    inventory: store.inventory.map((i) =>
      i.id === itemId ? { ...i, quantity: nextQty, updatedAt: nowIso() } : i
    ),
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function deleteInventoryItem(
  store: KeyetechStore,
  actor: UserAccount,
  itemId: string
): ActionResult {
  if (actor.role !== 'admin') return { ok: false, error: 'Chỉ quản trị viên mới xóa linh kiện.' };
  const next: KeyetechStore = {
    ...store,
    inventory: store.inventory.filter((i) => i.id !== itemId),
  };
  saveStore(next);
  return { ok: true, data: next };
}

export function attachPartToTicket(
  store: KeyetechStore,
  actor: UserAccount,
  ticketId: string,
  inventoryId: string,
  quantity: number,
  expectedVersion: number
): ActionResult {
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) return { ok: false, error: 'Không tìm thấy phiếu sửa chữa.' };
  const isAllowed =
    actor.role === 'admin' || (actor.role === 'technician' && ticket.technicianId === actor.id);
  if (!isAllowed) return { ok: false, error: 'Bạn không có quyền gắn linh kiện vào phiếu này.' };
  const conflictMsg = checkVersion(ticket, expectedVersion);
  if (conflictMsg) return { ok: false, conflict: true, error: conflictMsg };
  if (ticket.status === 'CANCELLED' || ticket.status === 'DELIVERED') {
    return { ok: false, error: 'Không thể gắn linh kiện vào phiếu đã hủy hoặc đã bàn giao.' };
  }
  const inv = store.inventory.find((i) => i.id === inventoryId);
  if (!inv) return { ok: false, error: 'Không tìm thấy linh kiện trong kho.' };
  const qty = Math.floor(quantity);
  if (qty <= 0) return { ok: false, error: 'Số lượng linh kiện phải lớn hơn 0.' };
  if (inv.quantity < qty) {
    return { ok: false, error: `Kho chỉ còn ${inv.quantity} đơn vị ${inv.sku}, không đủ xuất ${qty}.` };
  }

  const timestamp = nowIso();
  const updatedTicket: RepairTicket = {
    ...ticket,
    partsUsed: [
      ...ticket.partsUsed,
      {
        id: generateId('pu'),
        inventoryId: inv.id,
        sku: inv.sku,
        name: inv.name,
        quantity: qty,
        unitPriceVnd: inv.unitPriceVnd,
        addedAt: timestamp,
        addedByName: actor.fullName,
      },
    ],
    version: ticket.version + 1,
    updatedAt: timestamp,
  };
  const event: RepairEvent = {
    id: generateId('ev'),
    ticketId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    type: 'PART_ATTACHED',
    publicNote: 'Kỹ thuật viên đã xuất linh kiện thay thế từ kho.',
    internalNote: `Xuất ${qty} × ${inv.sku} (${inv.name}) — ${(qty * inv.unitPriceVnd).toLocaleString('vi-VN')}đ`,
    createdAt: timestamp,
  };

  const next: KeyetechStore = {
    ...store,
    tickets: store.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
    inventory: store.inventory.map((i) =>
      i.id === inventoryId ? { ...i, quantity: i.quantity - qty, updatedAt: timestamp } : i
    ),
    events: [...store.events, event],
  };
  saveStore(next);
  return { ok: true, data: next, ticket: updatedTicket };
}

export function isSlaAtRisk(ticket: RepairTicket): boolean {
  if (['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(ticket.status)) return false;
  const elapsedHours = (Date.now() - new Date(ticket.updatedAt).getTime()) / 3600000;
  return elapsedHours >= ticket.slaTargetHours;
}

export function elapsedHoursLabel(iso: string): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays} ngày trước`;
}
