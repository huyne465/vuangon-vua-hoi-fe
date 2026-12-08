import { createFileRoute } from "@tanstack/react-router";
import { parseLang } from "@/content/policies";
import { PolicyLanding } from "@/components/policy/landing";
import { Marketplace } from "@/components/marketplace-lite/marketplace";

const POLICY_HOME = import.meta.env.VITE_POLICY_HOME === "true";
const title = "Túi ngon hôm nay — Vừa Ngon Vừa Hời";
const description = "Xem danh mục túi cơm, bánh và món chay cuối ngày ở TP. Hồ Chí Minh.";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { bag?: string | undefined; lang?: "en" } => {
    const bagParam = search["bag"];
    return {
      bag: typeof bagParam === "string" ? bagParam : undefined,
      ...(search["lang"] === "en" ? { lang: "en" as const } : {}),
    };
  },
  head: () =>
    POLICY_HOME
      ? { meta: [{ title: "Vừa Ngon Vừa Hời" }, { name: "description", content: "VNVH là nền tảng kết nối cửa hàng có thực phẩm còn dư trong ngày với người mua." }] }
      : {
          meta: [
            { title },
            { name: "description", content: description },
            { property: "og:title", content: title },
            { property: "og:description", content: description },
          ],
        },
  component: function IndexRoute() {
    if (POLICY_HOME) return <PolicyLanding lang={parseLang(Route.useSearch().lang)} />;
    return <Marketplace embeddedDinnerEdition={true} />;
  },
});
