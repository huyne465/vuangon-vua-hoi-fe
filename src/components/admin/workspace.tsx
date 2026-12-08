import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BrandLogo } from "@/components/marketplace-lite/brand-logo";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { setAuthFailureHandler } from "@/lib/admin/api";
import { getSupabase } from "@/lib/admin/supabase";
import { ApplicationsTab } from "./applications-tab";
import { IssuesTab } from "./issues-tab";
import { ReconciliationTab } from "./reconciliation-tab";
import { StoresTab } from "./stores-tab";
import { Btn } from "./ui";

const TABS = [
  ["applications", "Hồ sơ đăng ký", ApplicationsTab],
  ["issues", "Báo lỗi túi", IssuesTab],
  ["stores", "Quán", StoresTab],
  ["reconciliation", "Đối soát", ReconciliationTab],
] as const;

export function AdminWorkspace() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    setAuthFailureHandler((kind) => {
      if (kind === "forbidden") setForbidden(true);
      else void navigate({ to: "/admin/login", replace: true });
    });
    return () => setAuthFailureHandler(() => {});
  }, [navigate]);

  const signOut = async () => {
    await getSupabase().auth.signOut().catch(() => {});
    qc.clear();
    void navigate({ to: "/admin/login", replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#182420]">
      <header className="border-b border-[#E8E8E8] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2 font-display text-lg font-bold">
            <BrandLogo variant="admin-header" />
            Quản trị Vừa Ngon Vừa Hời
          </div>
          <Btn type="button" tone="plain" onClick={() => void signOut()}>Đăng xuất</Btn>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {forbidden ? (
          <div role="alert" className="rounded-[8px] border border-[#A3281B] bg-white p-6">
            <h1 className="text-lg font-bold text-[#A3281B]">Tài khoản không có quyền admin</h1>
            <p className="mt-1 text-sm text-[#54625E]">Hãy đăng xuất và đăng nhập bằng tài khoản quản trị.</p>
          </div>
        ) : (
          <Tabs defaultValue="applications">
            <TabsList aria-label="Khu vực quản trị" className="mb-4 h-auto flex-wrap justify-start gap-1 bg-white p-1">
              {TABS.map(([v, label]) => (
                <TabsTrigger key={v} value={v} className="data-[state=active]:bg-[#182420] data-[state=active]:text-white px-4 py-2 text-[#182420]">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            {TABS.map(([v, , Tab]) => (
              <TabsContent key={v} value={v}>
                <Tab />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </main>
    </div>
  );
}
