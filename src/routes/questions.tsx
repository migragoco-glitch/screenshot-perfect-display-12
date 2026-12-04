import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircleQuestion, MessageSquare } from "lucide-react";
import { AppHeader, SiteFooter } from "@/components/BrandHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n, type TKey } from "@/lib/i18n";
import { AREA_COLORS, AREA_ICONS, formatCheckedDate, TITLE_OVERRIDES } from "@/lib/area-flow";
import { KNOWLEDGE_TABLE } from "@/lib/roadmap";
import { QUESTION_BANK, type BankItem } from "@/lib/question-bank";
import { matchQuestions } from "@/lib/question-match";
import { QUESTION_AREA } from "@/lib/question-area";

export const Route = createFileRoute("/questions")({
  head: () => ({
    meta: [
      { title: "Common questions from migrants — MigraGo" },
      {
        name: "description",
        content:
          "Short answers to common questions from migrants about residence, personal identity code, banking, housing, health, education and work, with the official source of each answer (Finland pilot).",
      },
      { property: "og:title", content: "Common questions from migrants — MigraGo" },
      {
        property: "og:description",
        content: "Short answers to common questions from migrants, each with its official source and the date it was last checked. Finland pilot.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuestionsPage,
});

const EXAMPLES = [10, 30, 7, 20, 32].flatMap((id) => {
  const item = QUESTION_BANK.find((entry) => entry.id === id);
  return item ? [item] : [];
});

const NEWEST_DATE = QUESTION_BANK.reduce<string | null>(
  (max, item) => (max === null || item.checked > max ? item.checked : max),
  null,
);

function QuestionFinder() {
  const { lang, dir, t, pick } = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BankItem[]>([]);
  const [searched, setSearched] = useState(false);

  function search(text: string) {
    setResults(matchQuestions(text, QUESTION_BANK));
    setSearched(true);
  }

  function stepTitle(id: string | null) {
    if (!id) return undefined;
    const override = TITLE_OVERRIDES[id];
    if (override) return pick(override);
    const entry = KNOWLEDGE_TABLE.find((step) => step.id === id);
    if (entry) return pick(entry.title);
    return t(`start.step.${id}.title` as TKey);
  }

  return (
    <section dir={dir} aria-labelledby="faq-finder-title">
      {/* Stacked card: teal plate behind, static navy card in front */}
      <div className="relative isolate">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 rounded-[20px] bg-[var(--navigator-teal)] translate-y-[10px] ltr:translate-x-[10px] rtl:-translate-x-[10px]"
        />
        <div
          className="visual-preserve relative z-10 overflow-hidden rounded-[24px] p-6 text-white md:p-9"
          style={{
            background: "linear-gradient(160deg, var(--q-navy), var(--q-navy-soft))",
            boxShadow: "0 2px 6px rgba(2,28,59,.06), 0 30px 60px -28px rgba(2,28,59,.3)",
          }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute bottom-3 end-4 flex items-end gap-1 text-white opacity-[0.09]">
            <MessageSquare className="size-14" />
            <MessageCircleQuestion className="-mb-1 size-20" />
          </div>
          <div className="relative">
            <h2 id="faq-finder-title" className="text-xl font-bold text-white">{t("faq.finder.title")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/85">{t("faq.finder.subtitle")}</p>
            <form className="mt-5" onSubmit={(event) => { event.preventDefault(); search(query); }}>
              <label className="sr-only" htmlFor="faq-finder-input">{t("faq.finder.inputlabel")}</label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Input
                  id="faq-finder-input"
                  className="h-auto min-w-0 flex-1 rounded-xl border-0 bg-white py-3 text-start text-[var(--navy)] shadow-none placeholder:text-muted-foreground"
                  value={query}
                  maxLength={120}
                  placeholder={t("faq.finder.placeholder")}
                  aria-describedby="faq-finder-privacy"
                  onChange={(event) => setQuery(event.target.value.slice(0, 120))}
                />
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--q-gold)] px-6 py-3 text-sm font-bold text-[var(--q-navy)] shadow-none transition-colors duration-150 hover:bg-white hover:text-[var(--q-navy)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
                >
                  {t("faq.finder.button")}
                </button>
              </div>
              <p id="faq-finder-privacy" className="mt-2 text-xs text-white/70">{t("faq.finder.privacy")}</p>
            </form>
            <p className="mt-4 text-sm leading-relaxed text-white/85">{t("faq.finder.side")}</p>
            <p className="mt-5 text-sm font-semibold text-white">{t("faq.finder.examples")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="inline-flex max-w-full cursor-pointer items-center justify-center whitespace-normal rounded-full border border-[var(--q-gold)] bg-transparent px-[14px] py-[6px] text-start text-[0.88rem] font-semibold text-[var(--q-gold)] shadow-none transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--q-gold)_14%,transparent)] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  onClick={() => { const text = pick(item.q).slice(0, 120); setQuery(text); search(text); }}
                >
                  {pick(item.q)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Results, legal and pilot lines stay below the card on the page background */}
      <div aria-live="polite" aria-atomic="true" className="mt-8 space-y-3">
        {searched && <h3 className="text-sm font-bold">{t("faq.finder.results")}</h3>}
        {searched && results.length === 0 && <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.finder.noresult")}</p>}
        {results.map((item) => {
          const title = stepTitle(item.stepId);
          const area = QUESTION_AREA[item.id] ?? "comm";
          const areaColor = AREA_COLORS[area];
          const AreaIcon = AREA_ICONS[area];
          const onTeal = areaColor === "var(--navigator-teal)";
          return (
            <article key={item.id} className="depth-tile rounded-[18px] p-5" style={{ "--start-area-color": areaColor } as React.CSSProperties}>
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full ${onTeal ? "text-white" : "text-[var(--navigator-navy)]"}`}
                  style={{ backgroundColor: areaColor }}
                >
                  <AreaIcon className="size-4" />
                </span>
                <h4 className="min-w-0 flex-1 pt-1 text-sm font-bold">{pick(item.q)}</h4>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{pick(item.a)}</p>
              {(item.city || item.ngo) && <div className="mt-3 flex flex-wrap gap-2">
                {item.city && <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{t("faq.finder.city")}</span>}
                {item.ngo && <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{t("faq.finder.ngo")}</span>}
              </div>}
              {item.sources.map((source, index) => <p key={`${item.id}-${index}`} className="mt-3 break-words text-xs leading-relaxed">
                {t("faq.finder.source")} {" "}
                <a href={source.url} target="_blank" rel="noopener noreferrer" className="q-source-link font-semibold underline underline-offset-4">{"key" in source.a ? t(`start.authority.${source.a.key}` as TKey) : pick(source.a)}</a>
              </p>)}
              <p className="mt-3 text-xs text-muted-foreground">{t("faq.finder.checked")} {formatCheckedDate(item.checked, lang)}</p>
              {title && <p className="mt-3 text-xs leading-relaxed">{t("faq.finder.step")} {title}</p>}
              <Button asChild className="mt-4 h-auto max-w-full whitespace-normal rounded-full border-0 bg-[var(--q-gold)] px-5 py-2.5 text-start text-sm font-bold text-[var(--q-navy)] shadow-none transition-colors duration-150 hover:bg-[var(--q-navy)] hover:text-white">
                <Link to="/start" className="q-cta">{t("faq.finder.cta")}</Link>
              </Button>
            </article>
          );
        })}
      </div>
      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">{t("faq.finder.legal")}</p>
      <p className="mt-2 text-xs text-muted-foreground">{t("faq.finder.pilot")}</p>
    </section>
  );
}

function QuestionsPage() {
  const { lang, t } = useI18n();
  const pill = "inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1 text-xs text-[var(--navigator-navy)]";

  return (
    <div className="q-page flex min-h-screen flex-col">
      <AppHeader />
      <section
        className="relative overflow-hidden border-b border-border"
        style={{ background: "linear-gradient(160deg, var(--background) 0%, color-mix(in srgb, var(--navigator-teal) 11%, var(--background)) 100%)" }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 mx-auto hidden w-full max-w-7xl items-center justify-end px-4 md:px-8 xl:flex">
          <svg width="260" height="260" viewBox="0 0 200 200" className="opacity-[.55]">
            <g fill="none" stroke="var(--q-gold)" strokeWidth="1">
              <circle cx="100" cy="100" r="34" />
              <circle cx="100" cy="100" r="62" />
              <circle cx="100" cy="100" r="90" strokeDasharray="1 5.6" />
            </g>
            <g transform="rotate(38 100 100)">
              <path d="M100 28 L110 100 L100 100 Z" fill="var(--q-gold)" />
              <path d="M100 28 L90 100 L100 100 Z" fill="color-mix(in srgb, var(--q-gold) 55%, white)" />
              <path d="M100 172 L110 100 L100 100 Z" fill="var(--teal)" opacity=".55" />
              <path d="M100 172 L90 100 L100 100 Z" fill="color-mix(in srgb, var(--teal) 55%, white)" opacity=".55" />
            </g>
            <circle cx="100" cy="100" r="3.2" fill="var(--q-gold)" />
          </svg>
        </div>
        <div className="relative mx-auto w-full max-w-3xl px-5 py-12 md:py-16">
          <h1 className="text-3xl text-[var(--navigator-navy)] md:text-4xl">{t("questions.title")}</h1>
          <div aria-hidden="true" className="mt-4 h-[2px] w-12 bg-[var(--q-gold)]" />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">{t("questions.lede")}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className={pill}><span aria-hidden="true" className="size-2 rounded-full bg-[var(--navigator-teal)]" />{t("questions.trust")}</span>
            {NEWEST_DATE && <span className={pill}><span aria-hidden="true" className="size-2 rounded-full bg-[var(--navigator-teal)]" />{t("faq.finder.checked")} {formatCheckedDate(NEWEST_DATE, lang)}</span>}
            <span className={pill}><span aria-hidden="true" className="size-2 rounded-full bg-[var(--q-gold)]" />{t("faq.finder.pilot")}</span>
          </div>
        </div>
      </section>
      <main className="visual-page q-page mx-auto w-full max-w-3xl flex-1 px-5 pt-10 pb-20 md:pt-12 md:pb-24">
        <QuestionFinder />
      </main>
      <SiteFooter />
    </div>
  );
}
