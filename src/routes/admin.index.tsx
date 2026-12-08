import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/workspace";
import { mfaState } from "@/lib/admin/supabase";

export const Route = createFileRoute("/admin/")({
  ssr: false,
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    if ((await mfaState().catch(() => "none")) !== "aal2") throw redirect({ to: "/admin/login" });
  },
  head: () => ({
    meta: [
      { title: "Quản trị — Vừa Ngon Vừa Hời" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminWorkspace,
});
