import { Link } from "@tanstack/react-router";
import { docs, SLUGS, ui, type Lang } from "@/content/policies";
import { PolicyShell, searchFor } from "./policy-page";

export function PolicyLanding({ lang }: { lang: Lang }) {
  const d = docs[lang];
  const pitch = d.sections[1]!.blocks.find((b) => b.t === "p") as { text: string };
  const contact = d.sections[3]!.blocks.find((b) => b.t === "ul") as { items: string[] };
  return (
    <PolicyShell lang={lang}>
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-[#C3441B]">{ui[lang].home}</h1>
        <p className="mt-4 text-lg leading-8">{pitch.text}</p>
        <p className="mt-4 inline-block rounded-full bg-[#FFF0E6] px-4 py-2 text-sm font-semibold text-[#A63612]">{ui[lang].soon}</p>
        <h2 className="mt-10 font-display text-xl font-bold">{ui[lang].policies}</h2>
        <ul className="mt-3 space-y-1">
          {SLUGS.map((s, i) => (
            <li key={s}>
              <Link to={`/${s}` as never} search={searchFor(lang) as never} className="inline-flex min-h-[44px] items-center text-[#C3441B] underline underline-offset-2 hover:text-[#A63612]">
                {d.sections[i]!.title}
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="mt-8 font-display text-xl font-bold">{ui[lang].support}</h2>
        <ul className="mt-3 space-y-1 leading-7">
          {contact.items.slice(0, 2).map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p className="mt-6 text-sm">
          <Link to="/" search={searchFor(lang === "vi" ? "en" : "vi") as never} className="font-semibold text-[#C3441B] underline">{lang === "vi" ? "EN" : "VI"}</Link>
        </p>
      </main>
    </PolicyShell>
  );
}
