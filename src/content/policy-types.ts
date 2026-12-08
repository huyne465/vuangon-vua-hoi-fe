export type PolicyBlock =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "faq"; items: { q: string; a: string }[] };
export type PolicySection = { id: string; title: string; blocks: PolicyBlock[] };
export type PolicyDoc = { title: string; sections: PolicySection[] };
