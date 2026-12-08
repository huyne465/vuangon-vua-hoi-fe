import { getSupabase } from "./supabase";

export const API_URL = (import.meta.env.VITE_API_URL || "https://api.vnvh.huybuu.site").replace(/\/$/, "");

export type AuthFailure = "login" | "forbidden" | "mfa";
let onAuthFailure: (kind: AuthFailure) => void = () => {};
/** The admin shell registers how to react to 401/403 (back to login, "no admin rights", TOTP step). */
export function setAuthFailureHandler(fn: (kind: AuthFailure) => void) {
  onAuthFailure = fn;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const CODE_TEXT: Record<string, string> = {
  FORBIDDEN: "Tài khoản không có quyền admin",
  MFA_REQUIRED: "Cần xác thực hai lớp (TOTP) để tiếp tục",
  UNAUTHENTICATED: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại",
  NOT_PENDING: "Hồ sơ này đã được xử lý trước đó",
  ISSUE_RESOLVED: "Báo lỗi này đã được xử lý trước đó",
  NOT_FOUND: "Không tìm thấy dữ liệu",
  BAD_REQUEST: "Dữ liệu chưa hợp lệ",
  RATE_LIMITED: "Thao tác quá nhanh, vui lòng thử lại sau",
};

/** Vietnamese text for any thrown value. */
export const errorText = (e: unknown) =>
  e instanceof ApiError
    ? e.code === "BAD_REQUEST" && e.message
      ? `${CODE_TEXT["BAD_REQUEST"]}: ${e.message}`
      : (CODE_TEXT[e.code] ?? (e.status >= 500 ? "Máy chủ đang lỗi, thử lại sau" : e.message))
    : "Không kết nối được máy chủ";

async function request<T>(
  method: string,
  path: string,
  opts: { query?: Record<string, string | undefined>; body?: unknown } = {},
): Promise<T> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v) qs.set(k, v);
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}${qs.size ? `?${qs}` : ""}`, {
      method,
      headers,
      ...(opts.body !== undefined && { body: JSON.stringify(opts.body) }),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Không kết nối được máy chủ");
  }
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;

  // BE sends flat {code,message}; also accept {error:{code,message}}.
  const raw = (await res.json().catch(() => null)) as { code?: unknown; message?: unknown; error?: { code?: unknown; message?: unknown } } | null;
  const body = raw?.error ?? raw;
  const code = typeof body?.code === "string" ? body.code : res.status === 401 ? "UNAUTHENTICATED" : "ERROR";
  const err = new ApiError(res.status, code, typeof body?.message === "string" ? body.message : res.statusText);

  if (res.status === 401) {
    await getSupabase().auth.signOut().catch(() => {});
    onAuthFailure("login");
  } else if (res.status === 403) {
    if (code === "MFA_REQUIRED") onAuthFailure("mfa");
    else if (code === "FORBIDDEN") onAuthFailure("forbidden");
  }
  throw err;
}

// ---- types (see tasks/plan-seller-signup.md and BE controllers) ----
export type AppStatus = "pending" | "approved" | "rejected";
export interface StoreApplication {
  id: string;
  status: AppStatus;
  name: string;
  category: string;
  address: string;
  district: string | null;
  phone: string;
  description: string | null;
  taxCode: string;
  photoUrls: string[];
  adminNote: string | null;
  storeId: string | null;
  createdAt: string;
  reviewedAt: string | null;
  applicant: { id: string; email: string | null; fullName: string | null };
}
export interface Issue {
  id: string;
  status: AppStatus;
  description: string;
  adminNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  photoUrl: string | null;
  reservation: {
    id: string;
    code: string;
    status: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    paidVnd: number;
    pickedUpAt: string | null;
    bagName: string;
  };
  store: { id: string; name: string };
  user: { id: string; email: string | null };
}
export type StoreStatus = "DRAFT" | "ACTIVE" | "INACTIVE";
export interface AdminStore {
  id: string;
  slug: string;
  name: string;
  category: string;
  address: string;
  district: string | null;
  status: StoreStatus;
  commissionBps: number;
}
export interface Member {
  userId: string;
  role: string;
  email: string | null;
  fullName: string | null;
  createdAt: string;
}
export interface Balance {
  sellerPayableVnd: number;
  paidOutVnd: number;
  balanceVnd: number;
  availableVnd: number;
}
export interface ReconRow {
  store: { id: string; name: string; commissionBps: number };
  pickedUp: { tickets: number; bags: number; collectedVnd: number };
  unsettled: { tickets: number; bags: number; collectedVnd: number; commissionVnd: number };
  noShows: { tickets: number; bags: number };
}

export const api = {
  applications: (status: AppStatus, cursor?: string) =>
    request<{ items: StoreApplication[]; nextCursor: string | null }>("GET", "/admin/store-applications", {
      query: { status, cursor },
    }),
  approveApplication: (id: string, body: { lat?: number; lng?: number; commissionBps?: number }) =>
    request<{ application: StoreApplication; store: { id: string; slug: string; name: string; status: string } }>(
      "POST",
      `/admin/store-applications/${id}/approve`,
      { body },
    ),
  rejectApplication: (id: string, note: string) =>
    request<StoreApplication>("POST", `/admin/store-applications/${id}/reject`, { body: { note } }),

  issues: (status?: AppStatus) => request<{ items: Issue[] }>("GET", "/admin/issues", { query: { status } }),
  approveIssue: (id: string) => request<{ id: string; status: AppStatus }>("POST", `/admin/issues/${id}/approve`, { body: {} }),
  rejectIssue: (id: string, note: string) =>
    request<{ id: string; status: AppStatus }>("POST", `/admin/issues/${id}/reject`, { body: { note } }),

  stores: (q?: string, status?: StoreStatus) =>
    request<{ items: AdminStore[] }>("GET", "/admin/stores", { query: { q, status } }),
  patchStore: (id: string, body: { status?: StoreStatus; commissionBps?: number }) =>
    request<AdminStore>("PATCH", `/admin/stores/${id}`, { body }),
  members: (id: string) => request<{ items: Member[] }>("GET", `/admin/stores/${id}/members`),

  balance: (id: string) => request<Balance>("GET", `/admin/stores/${id}/balance`),
  reconciliation: (from?: string, to?: string) =>
    request<{ from: string; to: string; items: ReconRow[] }>("GET", "/admin/reconciliation", { query: { from, to } }),
};
