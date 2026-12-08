import { createFileRoute } from "@tanstack/react-router";
import { AdminLogin } from "@/components/admin/login";

export const Route = createFileRoute("/admin/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Đăng nhập Quản trị — Vừa Ngon Vừa Hời" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLogin,
});
