import { Link } from "@tanstack/react-router";
import { docs, SLUGS, ui, type Lang, type PolicySlug } from "@/content/policies";
import type { PolicyBlock } from "@/content/policy-types";

const linkCls = "text-[#C3441B] underline underline-offset-2 hover:text-[#A63612] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E55A2B]";

export function searchFor(lang: Lang) {
  return lang === "en" ? { lang: "en" as const } : {};
}

// Turns bare URLs and emails in verbatim text into links without altering the text.
function Linkify({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s]+?(?=[.,;)]?(?:\s|$))|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g).map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : (
          <a key={i} className={linkCls} href={part.includes("@") ? `mailto:${part}` : part}>
            {part}
          </a>
        ),
      )}
    </>
  );
}

function Block({ b }: { b: PolicyBlock }) {
  if (b.t === "p") return <p className="mt-3 leading-7"><Linkify text={b.text} /></p>;
  if (b.t === "ul")
    return (
      <ul className="mt-3 list-disc space-y-2 pl-6 leading-7 marker:text-[#C3441B]">
        {b.items.map((x, i) => <li key={i}><Linkify text={x} /></li>)}
      </ul>
    );
  if (b.t === "faq")
    return (
      <div className="mt-3 space-y-3">
        {b.items.map((x, i) => (
          <details key={i} className="rounded-[12px] border border-[#D4D8D6] bg-white p-4 open:bg-[#FFF8F4]">
            <summary className="cursor-pointer font-semibold">{x.q}</summary>
            <p className="mt-2 leading-7"><Linkify text={x.a} /></p>
          </details>
        ))}
      </div>
    );
  return null;
}

export function PolicyShell({ lang, path, children }: { lang: Lang; path?: string; children: React.ReactNode }) {
  const d = docs[lang];
  return (
    <div lang={lang} className="min-h-screen bg-white font-sans text-[#182420]">
      <header className="border-b border-[#E8E8E8]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" search={searchFor(lang) as never} className="font-display text-lg font-bold text-[#C3441B]">
            {ui[lang].home}
          </Link>
          {path && (
            <nav aria-label={ui[lang].lang} className="flex items-center gap-1 text-sm font-semibold">
              {(["vi", "en"] as const).map((l, i) => (
                <span key={l} className="flex items-center gap-1">
                  {i > 0 && <span aria-hidden className="text-[#54625E]">|</span>}
                  <Link
                    to={path as never}
                    search={searchFor(l) as never}
                    aria-current={l === lang ? "true" : undefined}
                    hrefLang={l}
                    className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] ${l === lang ? "bg-[#C3441B] text-white" : "text-[#182420] hover:bg-[#FFF0E6]"}`}
                  >
                    {l.toUpperCase()}
                  </Link>
                </span>
              ))}
            </nav>
          )}
        </div>
      </header>
      {children}
      <footer className="mt-12 border-t border-[#E8E8E8] bg-[#F7F8F7]">
        <nav aria-label={ui[lang].policies} className="mx-auto flex max-w-3xl flex-wrap gap-x-5 gap-y-1 px-4 py-6 text-sm">
          {SLUGS.map((s, i) => (
            <Link key={s} to={`/${s}` as never} search={searchFor(lang) as never} className={`${linkCls} inline-flex min-h-[44px] items-center`}>
              {d.sections[i]!.title}
            </Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}

export function PolicyPage({ lang, slug }: { lang: Lang; slug: PolicySlug }) {
  const section = docs[lang].sections[SLUGS.indexOf(slug)]!;
  const toc = section.blocks.flatMap((b, i) => (b.t === "h" ? [{ id: `${slug}-${i}`, text: b.text }] : []));
  return (
    <PolicyShell lang={lang} path={`/${slug}`}>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 id={slug} className="font-display text-3xl font-bold tracking-[-0.02em]">{section.title}</h1>
        {toc.length > 3 && (
          <nav aria-label={ui[lang].toc} className="mt-6 rounded-[16px] border border-[#E8E8E8] bg-[#F7F8F7] p-4">
            <p className="font-semibold">{ui[lang].toc}</p>
            <ol className="mt-2 space-y-1 text-sm">
              {toc.map((t) => (
                <li key={t.id}><a className={linkCls} href={`#${t.id}`}>{t.text}</a></li>
              ))}
            </ol>
          </nav>
        )}
        {section.blocks.map((b, i) =>
          b.t === "h" ? (
            <h2 key={i} id={`${slug}-${i}`} className="mt-8 scroll-mt-4 font-display text-xl font-bold">
              <a href={`#${slug}-${i}`} className="hover:underline">{b.text}</a>
            </h2>
          ) : (
            <Block key={i} b={b} />
          ),
        )}
      </main>
    </PolicyShell>
  );
}

export function policyHead(lang: Lang, slug: PolicySlug) {
  const section = docs[lang].sections[SLUGS.indexOf(slug)]!;
  const first = section.blocks.find((b) => b.t === "p") as { text: string } | undefined;
  const desc = (first?.text ?? section.title).slice(0, 160);
  const title = `${section.title} — Vừa Ngon Vừa Hời`;
  return { meta: [{ title }, { name: "description", content: desc }, { property: "og:title", content: title }, { property: "og:description", content: desc }] };
}
