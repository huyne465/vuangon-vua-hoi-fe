import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/admin/supabase", () => ({
  getSupabase: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: "tok" } } }), signOut: vi.fn() } }),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { ApplicationsTab } from "./applications-tab";
import { IssuesTab } from "./issues-tab";

const app = {
  id: "a1", status: "pending", name: "Tiệm Bánh Mơ", category: "bakery", address: "1 Lê Lợi", district: "Q1", phone: "0901234567",
  description: null, taxCode: "0312345678", photoUrls: ["https://img/1.webp"], adminNote: null, storeId: null,
  createdAt: "2026-12-01T00:00:00Z", reviewedAt: null, applicant: { id: "u1", email: "mo@x.vn", fullName: null },
};
const issue = {
  id: "i1", status: "pending", description: "Túi bị hỏng", adminNote: null, createdAt: "2026-12-01T00:00:00Z", resolvedAt: null,
  photoUrl: "https://img/i.webp",
  reservation: { id: "r1", code: "ABC123", status: "picked_up", quantity: 1, unitPrice: 50000, totalPrice: 50000, paidVnd: 0, pickedUpAt: null, bagName: "Túi bánh" },
  store: { id: "s1", name: "Tiệm Bánh Mơ" }, user: { id: "u1", email: "b@x.vn" },
};

const fetchMock = vi.fn();
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => {
  fetchMock.mockReset();
  toast.success.mockClear();
  toast.error.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

describe("applications tab", () => {
  it("approves with commission as basis points and refreshes the list", async () => {
    let listed = 0;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes("/approve")) return json(200, { application: app, store: { id: "s", slug: "x", name: "Tiệm Bánh Mơ", status: "ACTIVE" } });
      listed++;
      return json(200, { items: listed === 1 ? [app] : [], nextCursor: null });
    });
    wrap(<ApplicationsTab />);
    fireEvent.click(await screen.findByRole("button", { name: /Tiệm Bánh Mơ/ }));
    expect(screen.getByText("0312345678")).toBeInTheDocument();
    expect(screen.getByAltText(/Ảnh món/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));
    const dlg = await screen.findByRole("dialog");
    fireEvent.change(within(dlg).getByLabelText("Hoa hồng (%)"), { target: { value: "12.5" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Xác nhận duyệt" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const post = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/approve"))!;
    expect(JSON.parse(post[1].body)).toEqual({ commissionBps: 1250 });
    await screen.findByText(/Không có hồ sơ nào/);
  });

  it("requires a note to reject, then posts it", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/reject") ? json(200, { ...app, status: "rejected" }) : json(200, { items: [app], nextCursor: null }),
    );
    wrap(<ApplicationsTab />);
    fireEvent.click(await screen.findByRole("button", { name: /Tiệm Bánh Mơ/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Từ chối" }).at(-1)!);
    const dlg = await screen.findByRole("dialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Xác nhận từ chối" }));
    expect(await within(dlg).findByText("Vui lòng nhập lý do")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/reject"))).toBe(false);

    fireEvent.change(within(dlg).getByLabelText("Lý do từ chối"), { target: { value: "Ảnh mờ" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Xác nhận từ chối" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Đã từ chối hồ sơ"));
    const post = fetchMock.mock.calls.find(([u]) => String(u).includes("/reject"))!;
    expect(JSON.parse(post[1].body)).toEqual({ note: "Ảnh mờ" });
  });

  it("shows a toast when the application was already handled (409)", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/approve") ? json(409, { code: "NOT_PENDING", message: "no" }) : json(200, { items: [app], nextCursor: null }),
    );
    wrap(<ApplicationsTab />);
    fireEvent.click(await screen.findByRole("button", { name: /Tiệm Bánh Mơ/ }));
    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Xác nhận duyệt" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Hồ sơ này đã được xử lý trước đó"));
  });
});

describe("issues tab", () => {
  it("rejects with a required note", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/reject") ? json(200, { id: "i1", status: "rejected" }) : json(200, { items: [issue] }),
    );
    wrap(<IssuesTab />);
    expect(await screen.findByText("Túi bị hỏng")).toBeInTheDocument();
    expect(screen.getByAltText("Ảnh báo lỗi 1")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Từ chối" }).at(-1)!);
    const dlg = await screen.findByRole("dialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Xác nhận từ chối" }));
    expect(await within(dlg).findByText("Vui lòng nhập lý do")).toBeInTheDocument();
    fireEvent.change(within(dlg).getByLabelText("Lý do từ chối"), { target: { value: "Không đủ bằng chứng" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Xác nhận từ chối" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const post = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/i1/reject"))!;
    expect(JSON.parse(post[1].body)).toEqual({ note: "Không đủ bằng chứng" });
  });

  it("approves (refund) without a note", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/approve") ? json(200, { id: "i1", status: "approved" }) : json(200, { items: [issue] }),
    );
    wrap(<IssuesTab />);
    await screen.findByText("Túi bị hỏng");
    fireEvent.click(screen.getByRole("button", { name: "Duyệt (hoàn tiền)" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Xác nhận hoàn tiền" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(fetchMock.mock.calls.some(([u, i]) => String(u).endsWith("/i1/approve") && i.method === "POST")).toBe(true);
  });
});
