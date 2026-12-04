import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { HelpCircle } from "lucide-react";
import { AppHeader, SiteFooter } from "@/components/BrandHeader";
import { SupportChannels } from "@/components/SupportChannels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n, type TKey } from "@/lib/i18n";
import { formatCheckedDate, TITLE_OVERRIDES } from "@/lib/area-flow";
import { KNOWLEDGE_TABLE } from "@/lib/roadmap";
import { QUESTION_BANK, type BankItem } from "@/lib/question-bank";
import { matchQuestions } from "@/lib/question-match";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ — MigraGo" },
      {
        name: "description",
        content:
          "Answers about MigraGo's Finland integration assessment, scoring, pricing, data handling and the step-by-step roadmap.",
      },
      { property: "og:title", content: "FAQ — MigraGo" },
      {
        property: "og:description",
        content: "Common questions about the assessment, scoring, pricing and your data.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FaqPage,
});

const ITEMS = Array.from({ length: 15 }, (_, i) => i + 1);

const PRIMARY_BTN = "start-primary inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:opacity-50";
const GHOST_BTN = "start-secondary inline-flex items-center justify-center gap-2 rounded-full border bg-transparent px-5 py-3 text-sm font-semibold";
const EXAMPLES = [10, 30, 7, 20, 32].flatMap((id) => {
  const item = QUESTION_BANK.find((entry) => entry.id === id);
  return item ? [item] : [];
});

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
    <section className="mt-8" dir={dir} aria-labelledby="faq-finder-title">
      <h2 id="faq-finder-title" className="text-xl font-bold">{t("faq.finder.title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("faq.finder.subtitle")}</p>
      <form className="mt-5" onSubmit={(event) => { event.preventDefault(); search(query); }}>
        <label className="sr-only" htmlFor="faq-finder-input">{t("faq.finder.inputlabel")}</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input id="faq-finder-input" className="h-auto min-w-0 flex-1 py-3 text-start" value={query} maxLength={120} placeholder={t("faq.finder.placeholder")} aria-describedby="faq-finder-privacy" onChange={(event) => setQuery(event.target.value.slice(0, 120))} />
          <Button type="submit" variant="secondary" className={`${PRIMARY_BTN} h-auto`}>{t("faq.finder.button")}</Button>
        </div>
        <p id="faq-finder-privacy" className="mt-2 text-xs text-muted-foreground">{t("faq.finder.privacy")}</p>
      </form>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t("faq.finder.side")}</p>
      <p className="mt-5 text-sm font-semibold">{t("faq.finder.examples")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {EXAMPLES.map((item) => (
          <Button key={item.id} type="button" variant="outline" className={`${GHOST_BTN} h-auto max-w-full whitespace-normal text-start text-xs`} onClick={() => { const text = pick(item.q).slice(0, 120); setQuery(text); search(text); }}>{pick(item.q)}</Button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true" className="mt-5 space-y-3">
        {searched && <h3 className="text-sm font-bold">{t("faq.finder.results")}</h3>}
        {searched && results.length === 0 && <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.finder.noresult")}</p>}
        {results.map((item) => {
          const title = stepTitle(item.stepId);
          return (
            <article key={item.id} className="glass-card rounded-3xl p-5">
              <h4 className="text-sm font-bold">{pick(item.q)}</h4>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{pick(item.a)}</p>
              {(item.city || item.ngo) && <div className="mt-3 flex flex-wrap gap-2">
                {item.city && <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{t("faq.finder.city")}</span>}
                {item.ngo && <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{t("faq.finder.ngo")}</span>}
              </div>}
              {item.sources.map((source, index) => <p key={`${item.id}-${index}`} className="mt-3 break-words text-xs leading-relaxed">
                {t("faq.finder.source")} {" "}
                <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-secondary font-semibold underline underline-offset-4 hover:opacity-80">{"key" in source.a ? t(`start.authority.${source.a.key}` as TKey) : pick(source.a)}</a>
              </p>)}
              <p className="mt-3 text-xs text-muted-foreground">{t("faq.finder.checked")} {formatCheckedDate(item.checked, lang)}</p>
              {title && <p className="mt-3 text-xs leading-relaxed">{t("faq.finder.step")} {title}</p>}
              <Button asChild variant="outline" className={`${GHOST_BTN} mt-4 h-auto max-w-full whitespace-normal text-start`}><Link to="/start">{t("faq.finder.cta")}</Link></Button>
            </article>
          );
        })}
      </div>
      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">{t("faq.finder.legal")}</p>
      <p className="mt-2 text-xs text-muted-foreground">{t("faq.finder.pilot")}</p>
    </section>
  );
}

function FaqPage() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="visual-page visual-faq mx-auto w-full max-w-3xl flex-1 px-4 py-14 md:px-8">
        <HelpCircle className="size-7 text-secondary" aria-hidden />
        <h1 className="mt-5 text-3xl">{t("faq.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("faq.sub")}</p>

        <QuestionFinder />

        <div className="mt-8 space-y-3">
          {ITEMS.map((n) => (
            <details
              key={n}
              className="group glass-card rounded-3xl p-5"
            >
              <summary className="cursor-pointer list-none text-sm font-semibold marker:hidden">
                {t(`faq.q${n}` as never)}
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {t(`faq.a${n}` as never)}
              </p>
            </details>
          ))}
        </div>

        <h2 className="visual-label mt-10 text-xs font-bold uppercase tracking-wider">
          {t("support.channels")}
        </h2>
        <div className="mt-3">
          <SupportChannels compact />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
