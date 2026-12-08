import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.fn().mockResolvedValue({});
vi.mock("./supabase", () => ({
  getSupabase: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: "tok" } } }), signOut } }),
}));

import { api, ApiError, API_URL, errorText, setAuthFailureHandler } from "./api";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fetchMock = vi.fn();
const handler = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  handler.mockReset();
  signOut.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  setAuthFailureHandler(handler);
});

describe("admin api client", () => {
  it("sends Bearer token, query and JSON body to the BE", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { items: [], nextCursor: null }));
    await api.applications("pending", "c1");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${API_URL}/admin/store-applications?status=pending&cursor=c1`);
    expect(init.headers.Authorization).toBe("Bearer tok");

    fetchMock.mockResolvedValueOnce(json(200, {}));
    await api.approveApplication("a1", { commissionBps: 1000 });
    const [url2, init2] = fetchMock.mock.calls[1]!;
    expect(url2).toBe(`${API_URL}/admin/store-applications/a1/approve`);
    expect(init2).toMatchObject({ method: "POST", body: '{"commissionBps":1000}' });
    expect(init2.headers["Content-Type"]).toBe("application/json");
  });

  it("401 signs out and sends the user back to login", async () => {
    fetchMock.mockResolvedValueOnce(json(401, { code: "UNAUTHENTICATED", message: "x" }));
    await expect(api.issues()).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });
    expect(signOut).toHaveBeenCalled();
    expect(handler).toHaveBeenCalledWith("login");
  });

  it("403 FORBIDDEN and MFA_REQUIRED are routed separately", async () => {
    fetchMock.mockResolvedValueOnce(json(403, { code: "FORBIDDEN", message: "admin only" }));
    const e = await api.stores().catch((x: unknown) => x);
    expect(handler).toHaveBeenLastCalledWith("forbidden");
    expect(errorText(e)).toBe("Tài khoản không có quyền admin");

    fetchMock.mockResolvedValueOnce(json(403, { error: { code: "MFA_REQUIRED", message: "mfa" } }));
    await api.stores().catch(() => {});
    expect(handler).toHaveBeenLastCalledWith("mfa");
    expect(signOut).not.toHaveBeenCalled();
  });

  it("maps other errors and network failure", async () => {
    fetchMock.mockResolvedValueOnce(json(409, { code: "NOT_PENDING", message: "x" }));
    const e = await api.rejectApplication("a", "n").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(errorText(e)).toBe("Hồ sơ này đã được xử lý trước đó");
    expect(handler).not.toHaveBeenCalled();

    fetchMock.mockRejectedValueOnce(new TypeError("fail"));
    await expect(api.balance("s")).rejects.toMatchObject({ code: "NETWORK" });
  });
});
