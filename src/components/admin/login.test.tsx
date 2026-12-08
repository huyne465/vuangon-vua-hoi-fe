import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const auth = vi.hoisted(() => ({
  signInWithOtp: vi.fn(async () => ({ error: null })),
  verifyOtp: vi.fn(async () => ({ error: { status: 403, message: "Token has expired or is invalid" } })),
}));
vi.mock("@/lib/admin/supabase", () => ({ getSupabase: () => ({ auth }), mfaState: async () => "none" }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/components/marketplace-lite/brand-logo", () => ({ BrandLogo: () => null }));

import { AdminLogin } from "./login";

describe("admin login", () => {
  // Regression: the project sends 8-digit email codes; the field used to cut them to 6.
  it("sends the whole email code, not just the first 6 digits", async () => {
    render(<AdminLogin />);
    fireEvent.change(await screen.findByLabelText("Email quản trị"), { target: { value: "admin@x.vn" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đăng nhập" }));
    const field = await screen.findByLabelText("Mã từ email");
    fireEvent.change(field, { target: { value: "12345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));
    await waitFor(() => expect(auth.verifyOtp).toHaveBeenCalledWith({ email: "admin@x.vn", token: "12345678", type: "email" }));
  });

  it("tells how long to wait when a new code is asked too soon", async () => {
    auth.signInWithOtp.mockResolvedValueOnce({
      error: { status: 429, message: "For security purposes, you can only request this after 14 seconds." },
    } as never);
    render(<AdminLogin />);
    fireEvent.change(await screen.findByLabelText("Email quản trị"), { target: { value: "admin@x.vn" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đăng nhập" }));
    expect(await screen.findByText(/Chờ 14 giây rồi gửi lại/)).toBeTruthy();
  });
});
