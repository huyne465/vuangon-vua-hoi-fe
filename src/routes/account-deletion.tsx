import { createFileRoute } from "@tanstack/react-router";
import { parseLang } from "@/content/policies";
import { PolicyPage, policyHead } from "@/components/policy/policy-page";

export const Route = createFileRoute("/account-deletion")({
  validateSearch: (s: Record<string, unknown>): { lang?: "en" } => (s["lang"] === "en" ? { lang: "en" } : {}),
  head: ({ match }) => policyHead(parseLang(match.search.lang), "account-deletion"),
  component: function PolicyRoute() {
    return <PolicyPage lang={parseLang(Route.useSearch().lang)} slug="account-deletion" />;
  },
});
