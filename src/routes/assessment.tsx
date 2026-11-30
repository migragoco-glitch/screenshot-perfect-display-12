import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Gavel,
  HeartHandshake,
  Info,
  Compass,
  Save,
  ScrollText,
  Sparkles,
  Star,
  Wallet,
} from "lucide-react";
import { AppHeader } from "@/components/BrandHeader";
import { QuestionField } from "@/components/QuestionField";
import { LiveProgressPanel } from "@/components/LiveProgressPanel";
import { AssessmentGuideMoment } from "@/components/AssessmentGuideMoment";
import { PenguinLoader } from "@/components/PenguinLoader";
import { FoundersCircleModal } from "@/components/FeedbackWidgets";
import { Button } from "@/components/ui/button";
import { localizeNumber, useI18n } from "@/lib/i18n";
import {
  COUNTRIES,
  QUESTIONS,
  SECTIONS,
  SECTION_DIMENSION,
  assessmentProgress,
  detailInRange,
  isAnswered,
  questionsForSection,
  type Answers,
} from "@/lib/questions";
import { BUCKETS, computeProfile } from "@/lib/scoring";
import { assessmentQuestionNumbers, assessmentView, hasNavigatorAccess, startAnswerIds, storedAnswersAreConsistent, trackEvent, useAppState } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/assessment")({
  validateSearch: (search: Record<string, unknown>): { view?: "recorded"; reassess?: "confirm" } => ({
    ...(search["view"] === "recorded" ? { view: "recorded" as const } : {}),
    ...(search["reassess"] === "confirm" ? { reassess: "confirm" as const } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Integration readiness assessment — MigraGo" },
      {
        name: "description",
        content:
          "An assessment covering legal status, career, finances, psychological readiness and your Finland strategy.",
      },
      { property: "og:title", content: "Integration readiness assessment — MigraGo" },
      {
        property: "og:description",
        content: "A full assessment, autosaved, 9–12 minutes. Build your readiness profile.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Assessment,
});

const SECTION_ICONS = [Gavel, Briefcase, Wallet, HeartHandshake, ScrollText, Compass, Star] as const;
const COMPANION_AFTER_SECTION = { mid: 2, near: 5 } as const;

const DIMENSION_KEY = {
  legal: "dash.dim1",
  professional: "dash.dim2",
  psychological: "dash.dim3",
  bonus: "dash.bonus",
} as const;

const LEVEL_DESCRIPTION_KEYS = [
  "q.levelDescription.1",
  "q.levelDescription.2",
  "q.levelDescription.3",
  "q.levelDescription.4",
  "q.levelDescription.5",
  "q.levelDescription.6",
  "q.levelDescription.7",
] as const;

const LEVEL_COLORS = [
  "var(--navigator-light-teal)",
  "var(--navigator-teal)",
  "var(--navigator-dark-teal)",
  "var(--navigator-olive)",
  "var(--navigator-navy)",
  "var(--navigator-olive-gold)",
  "var(--navigator-gold)",
] as const;

type GuidedView = "companion" | "intro" | "questions" | "complete";

const DIMENSION_PROGRESS_COLORS = [
  "var(--navigator-teal)",
  "var(--navigator-light-teal)",
  "var(--navigator-gold)",
] as const;

function dimensionCompletion(ids: readonly number[], answers: Answers) {
  const applicable = QUESTIONS.filter((question) => ids.includes(question.id) && (!question.showIf || question.showIf(answers)));
  if (!applicable.length) return 0;
  return applicable.filter((question) => isAnswered(question, answers[question.id])).length / applicable.length;
}

function CompactProgressRing({ pct, answers }: { pct: number; answers: Answers }) {
  const size = 54;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = 3;
  const segmentLength = (circumference - gap * 3) / 3;
  const dimensionProgress = [
    dimensionCompletion(BUCKETS.legal.ids, answers),
    dimensionCompletion(BUCKETS.professional.ids, answers),
    dimensionCompletion(BUCKETS.psychological.ids, answers),
  ];
  return (
    <svg width={size} height={size} role="img" aria-label={`${pct}%`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
      {dimensionProgress.map((completion, index) => {
        const paintedLength = segmentLength * completion;
        const segmentOffset = index * (segmentLength + gap);
        return (
          <circle
            key={DIMENSION_PROGRESS_COLORS[index]}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={DIMENSION_PROGRESS_COLORS[index]}
            strokeWidth={stroke}
            strokeLinecap={completion > 0 ? "round" : "butt"}
            strokeDasharray={`${paintedLength} ${circumference - paintedLength}`}
            strokeDashoffset={-segmentOffset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="transition-[stroke-dasharray] duration-500 ease-out"
          />
        );
      })}
      <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" className="fill-foreground text-[11px] font-bold">
        {pct}%
      </text>
    </svg>
  );
}

function Assessment() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated, setAnswer, update, submitAssessment, resetAnswers, startReassessment, cancelReassessment } = useAppState();
  const [section, setSection] = useState(1);
  const [analyzing, setAnalyzing] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [showRequired, setShowRequired] = useState(false);
  const [corrupted, setCorrupted] = useState(false);
  const [inconsistencyDismissed, setInconsistencyDismissed] = useState(false);
  const [reassessConfirm, setReassessConfirm] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const search = Route.useSearch();
  const [guidedView, setGuidedView] = useState<GuidedView>("companion");
  const [companionMoment, setCompanionMoment] = useState<"start" | "mid" | "near">("start");
  const seenLevels = useRef(new Set<number>());
  // Opt-in gate for the Founder & Talent questions (Q39–41). Derived straight from
  // the (already sanitized) stored state so it is final before Step 7 first renders.
  const viewState = assessmentView(state, search.view);
  const editing = viewState.mode === "editing";
  const readOnly = viewState.readOnly;
  const displayAnswers = readOnly ? (state.submittedAnswers ?? state.answers) : state.answers;
  const founderTrack = (readOnly ? state.submittedFounderTrack : state.founderTrack) ?? null;
  const section7Skipped = (readOnly ? state.submittedSection7Skipped : state.section7Skipped) === true;
  const latestSnapshot = state.history[state.history.length - 1];
  const snapshotDate = latestSnapshot ? new Date(latestSnapshot.at).toLocaleDateString(lang === "fa" ? "fa-IR" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const questionNumbers = assessmentQuestionNumbers(displayAnswers, { founderTrack }, section7Skipped);
  const sharedIds = startAnswerIds(state.startAnsweredIds);

  useEffect(() => {
    if (!hydrated || search.reassess !== "confirm") return;
    if (viewState.mode === "submitted" && hasNavigatorAccess(state.tier)) setReassessConfirm(true);
    void navigate({ to: "/assessment", search: search.view === "recorded" ? { view: "recorded" } : {}, replace: true });
  }, [hydrated, search.reassess, search.view, viewState.mode, state.tier, navigate]);

  useEffect(() => {
    if (hydrated && !state.consent) void navigate({ to: "/consent", search: { next: "assessment" } });
  }, [hydrated, state.consent, navigate]);

  // Validate stored answers whenever Step 7 loads; safely reset instead of crashing.
  useEffect(() => {
    if (!hydrated || readOnly || !hasNavigatorAccess(state.tier) || section !== 7) return;
    if (storedAnswersAreConsistent()) return;
    resetAnswers();
    setCorrupted(true);
    setSection(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [hydrated, readOnly, state.tier, section, resetAnswers]);

  const visible = useMemo(
    () => questionsForSection(section, displayAnswers, { founderTrack }),
    [section, displayAnswers, founderTrack],
  );
  const meta = SECTIONS.find((s) => s.id === section);
  // Shared applicable-question counts (skipped Section 7 excluded from totals).
  const counts = assessmentProgress(displayAnswers, { founderTrack }, section7Skipped);
  const answeredCount = counts.answered;
  const progress = counts.total ? Math.round((answeredCount / counts.total) * 100) : 0;
  const rangeInvalid = visible.some(
    (q) =>
      q.detailType === "number" &&
      (q.id === 7 || q.id === 39) &&
      state.answers[q.id]?.detail !== undefined &&
      state.answers[q.id]?.detail !== "" &&
      !detailInRange(q, state.answers[q.id]?.detail),
  );
  const sectionComplete = readOnly
    ? true
    : meta?.optional
      ? true
      : visible.every((q) => isAnswered(q, displayAnswers[q.id])) && !rangeInvalid;

  // Gentle, non-blocking consistency flags shown on Step 7 only. Never alters
  // answers or scores — purely a review prompt for the user.
  const visaInconsistent = displayAnswers[30]?.value === 1 && displayAnswers[31]?.value === 1;
  const childrenInconsistent =
    displayAnswers[7]?.value === 0 &&
    Array.isArray(displayAnswers[8]?.value) &&
    (displayAnswers[8]?.value as number[]).includes(2);

  const dimensionKey = DIMENSION_KEY[SECTION_DIMENSION[section] ?? "legal"];

  const completedLevels = useMemo(
    () =>
      SECTIONS.map((level) => {
        const questions = questionsForSection(level.id, displayAnswers, { founderTrack });
        return questions.length > 0 && questions.every((q) => isAnswered(q, displayAnswers[q.id]));
      }),
    [displayAnswers, founderTrack],
  );

  useEffect(() => {
    if (guidedView !== "companion") return;
    const id = window.setTimeout(() => {
      setGuidedView("intro");
      seenLevels.current.add(section);
    }, 1800);
    return () => window.clearTimeout(id);
  }, [guidedView, section]);

  useEffect(() => {
    if (guidedView !== "complete") return;
    if (section === 7) return;
    const id = window.setTimeout(() => {
      const next = Math.min(7, section + 1);
      setSection(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (section === COMPANION_AFTER_SECTION.mid) {
        setCompanionMoment("mid");
        setGuidedView("companion");
      } else if (section === COMPANION_AFTER_SECTION.near) {
        setCompanionMoment("near");
        setGuidedView("companion");
      } else {
        seenLevels.current.add(next);
        setGuidedView("intro");
      }
    }, 1400);
    return () => window.clearTimeout(id);
  }, [guidedView, section]);

  if (!hydrated || !state.consent) return null;

  if (!hasNavigatorAccess(state.tier)) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <main className="visual-page visual-assessment mx-auto w-full max-w-lg flex-1 px-4 py-14 md:px-8">
          <section className="glass-card rounded-3xl p-7 md:p-9">
            <h1 className="text-2xl">{t("pricing.nav")}</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("pay.sub")}</p>
            <p className="mt-4 text-3xl font-bold text-secondary">{t("pricing.navPrice")}<span className="text-sm font-medium text-muted-foreground">{t("pricing.perMonth")}</span></p>
            <Button variant="secondary" className="visual-solid mt-6 h-auto w-full whitespace-normal rounded-full px-5 py-3 text-sm font-bold" onClick={() => { trackEvent({ type: "upgrade_click" }); setPayModal(true); }}>
              {t("pricing.upgrade")}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </Button>
            <Button variant="link" className="visual-link mt-3 h-auto w-full whitespace-normal text-xs" onClick={() => void navigate({ to: "/quick-check" })}>{t("pricing.freeCta")}</Button>
            <p className="mt-4 text-xs text-muted-foreground">{t("pay.demoNote")}</p>
          </section>
        </main>
        <FoundersCircleModal open={payModal} onClose={() => setPayModal(false)} onJoined={() => { setPayModal(false); void navigate({ to: "/checkout" }); }} />
      </div>
    );
  }

  if (analyzing) {
    return (
      <PenguinLoader messages={[t("loading.analyzing")]} durationMs={2600} fullScreen />
    );
  }

  const submit = () => {
    if (readOnly) return;
    if (!sectionComplete) {
      setShowRequired(true);
      return;
    }
    setGuidedView("complete");
    window.setTimeout(() => {
      setAnalyzing(true);
      const profile = computeProfile(state.answers, founderTrack === true, state.region ?? "undecided");
      const nationality = state.answers[2]?.value;
      const pathwayIndex = state.answers[36]?.value;
      const pathway =
        typeof pathwayIndex === "number"
          ? QUESTIONS.find((q) => q.id === 36)?.options?.[pathwayIndex]?.en
          : undefined;
      trackEvent({
        type: "finish",
        ...(typeof nationality === "string" ? { nationality } : {}),
        ...(pathway ? { pathway } : {}),
      });
      trackEvent({ type: "paywall_view" });
      // Explicit final submit: locks the round and records one dated snapshot.
      submitAssessment({
        overall: profile.overall,
        legal: profile.legal,
        professional: profile.professional,
        psychological: profile.psychological,
      });
      window.setTimeout(() => {
        void navigate({ to: "/dashboard" });
      }, 2600);
    }, 1400);
  };

  const goNext = () => {
    if (readOnly) { moveToSection(Math.min(7, section + 1)); return; }
    if (!sectionComplete) {
      setShowRequired(true);
      return;
    }
    setShowRequired(false);
    setGuidedView("complete");
  };

  const moveToSection = (next: number) => {
    setSection(next);
    setShowRequired(false);
    setGuidedView(seenLevels.current.has(next) ? "questions" : "intro");
    seenLevels.current.add(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen">
      <AppHeader registered={answeredCount > 0} />

      <div className="lg:sticky top-[68px] z-30 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 py-3 md:px-8">
          <div className="hidden flex-wrap items-center justify-between gap-2 text-xs font-semibold text-muted-foreground md:flex">
            <span>
              {t("q.section")} {localizeNumber(section, lang)} {t("q.of")} {localizeNumber(7, lang)} —{" "}
              {meta?.title[lang]}
            </span>
            <span>
              {t("q.estimate")}: {localizeNumber(meta?.minutes ?? 2, lang)} {t("q.min")} —{" "}
              {t("q.progress")} {localizeNumber(progress, lang)}%
            </span>
          </div>
          <div className="flex items-center gap-3 md:hidden">
            <CompactProgressRing pct={progress} answers={displayAnswers} />
            <p className="text-sm font-bold leading-snug">
              {t("q.level")} {localizeNumber(section, lang)} {t("q.of")} {localizeNumber(7, lang)} — {meta?.title[lang]}
            </p>
          </div>
          <ol className="mt-3 flex gap-1.5" aria-label={t("q.levelProgress")}>
            {SECTIONS.map((s) => {
              const Icon = SECTION_ICONS[s.id - 1] ?? Star;
              const status = s.id < section ? "done" : s.id === section ? "current" : "todo";
              const reached = completedLevels[s.id - 1] || status === "current";
              const levelColor = LEVEL_COLORS[s.id - 1] ?? "var(--navigator-teal)";
              return (
                <li key={s.id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => moveToSection(s.id)}
                    aria-current={status === "current" ? "step" : undefined}
                    aria-label={`${t("q.section")} ${s.id}: ${s.title[lang]}`}
                    className="flex w-full flex-col items-center gap-1"
                  >
                    <Icon
                      className="size-3.5 transition-colors duration-200 ease-out"
                      style={{ color: reached ? levelColor : "color-mix(in oklab, var(--muted-foreground) 50%, transparent)" }}
                      aria-hidden
                    />
                    <span
                      className="h-1.5 w-full rounded-full transition-colors duration-200 ease-out"
                      style={{ backgroundColor: reached ? levelColor : "color-mix(in oklab, var(--muted-foreground) 25%, transparent)" }}
                    />
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[11px] font-medium text-muted-foreground">
            {localizeNumber(section - 1, lang)} {t("q.of")} {localizeNumber(7, lang)}{" "}
            {t("q.sectionsDone")}
          </p>
        </div>
      </div>

      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10 md:px-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <main className="visual-page visual-assessment min-w-0">
        <Link
          to="/start"
          className="visual-outline mb-4 inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold transition-colors duration-200 ease-out hover:bg-muted"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {t("q.backToStart")}
        </Link>
        {viewState.topBar === "submitted" ? (
          <div className="mt-4 rounded-2xl border border-border bg-muted/50 p-4">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
              <Check className="size-4 text-secondary" aria-hidden />
              {snapshotDate ? t("assess.recordedBanner").replace("{date}", snapshotDate) : t("assess.locked")}
            </p>
            {reassessConfirm ? (
              <div className="mt-3">
                <p className="text-xs leading-relaxed text-muted-foreground">{t("assess.reassessConfirm")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" className="visual-solid rounded-full" onClick={() => { startReassessment(); setReassessConfirm(false); void navigate({ to: "/assessment", search: {} }); }}>
                    {t("assess.startReassess")}
                  </Button>
                  <Button type="button" variant="outline" className="visual-outline rounded-full" onClick={() => setReassessConfirm(false)}>
                    {t("assess.cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" variant="outline" className="visual-outline mt-3 rounded-full" onClick={() => setReassessConfirm(true)}>
                {t("assess.reassess")}
              </Button>
            )}
          </div>
        ) : null}
        {viewState.topBar === "editing" ? (
          <div className="mt-4 rounded-2xl border border-border bg-muted/50 p-4">
            <p className="mb-3 text-sm font-semibold">{t("assess.editingBanner")}</p>
            {cancelConfirm ? (
              <div>
                <p className="text-sm">{t("assess.cancelReassessConfirm")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" className="visual-solid rounded-full" onClick={() => { cancelReassessment(); setCancelConfirm(false); setShowRequired(false); }}>{t("assess.cancelReassess")}</Button>
                  <Button type="button" variant="outline" className="visual-outline rounded-full" onClick={() => setCancelConfirm(false)}>{t("assess.cancel")}</Button>
                </div>
              </div>
            ) : <Button type="button" variant="outline" className="visual-outline rounded-full" onClick={() => setCancelConfirm(true)}>{t("assess.cancelReassess")}</Button>}
          </div>
        ) : null}
        {guidedView === "companion" ? (
          <AssessmentGuideMoment message={t(`q.companion.${companionMoment}`)} />
        ) : guidedView === "complete" ? (
          <div className="assessment-complete flex min-h-[52vh] items-center justify-center text-center" role="status" aria-live="polite">
            <p className="text-xl font-bold text-secondary md:text-2xl">
              ✓ {meta?.title[lang]} {t("q.levelComplete")}
            </p>
          </div>
        ) : guidedView === "intro" ? (
          <section className="assessment-intro flex min-h-[52vh] flex-col items-center justify-center text-center">
            {(() => {
              const Icon = SECTION_ICONS[section - 1] ?? Star;
               return <Icon className="size-10" style={{ color: LEVEL_COLORS[section - 1] }} strokeWidth={1.7} aria-hidden />;
            })()}
            <p className="mt-5 text-xs font-bold uppercase" style={{ color: LEVEL_COLORS[section - 1] }}>
              {t("q.level")} {localizeNumber(section, lang)} {t("q.of")} {localizeNumber(7, lang)}
            </p>
            <h1 className="mt-2 text-2xl md:text-3xl">{meta?.title[lang]}</h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
              {t(LEVEL_DESCRIPTION_KEYS[section - 1] ?? "q.levelDescription.1")}
            </p>
            <button
              type="button"
              onClick={() => setGuidedView("questions")}
              className="visual-solid mt-7 inline-flex items-center gap-2 rounded-2xl bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground transition-colors duration-200 hover:bg-secondary/90"
            >
              {t("q.beginLevel")}
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </button>
          </section>
        ) : (
        <>
        <h1 className="text-2xl md:text-3xl">{meta?.title[lang]}</h1>
        <p
          className="assessment-info mt-3 inline-flex items-start gap-2 rounded-2xl border border-secondary/25 bg-secondary/8 px-3.5 py-2 text-xs text-muted-foreground"
          title={t("q.feedsInto")}
        >
          <Info className="mt-0.5 size-3.5 shrink-0 text-secondary" aria-hidden />
          <span>
            {SECTION_DIMENSION[section] === "bonus" ? (
              t("q.bonusNote2")
            ) : (
              <>
                {t("q.feedsInto")}{" "}
                <span className="font-semibold text-foreground">{t(dimensionKey)}</span>{" "}
                {t("q.scoreWord")}
              </>
            )}
          </span>
        </p>
        {meta?.optional ? (
          <div className="assessment-notice mt-4 rounded-3xl border border-accent/50 bg-accent/10 p-4">
            <p className="text-sm font-bold">{t("q.optionalSection")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("q.optionalNote")}</p>
            {!readOnly ? (
              <button
                type="button"
                onClick={() => update({ section7Skipped: !section7Skipped })}
                className="visual-outline mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold transition-colors duration-200 ease-out hover:bg-muted"
              >
                {t(section7Skipped ? "q.restoreSection" : "q.skipSection")}
              </button>
            ) : null}
          </div>
        ) : null}
        {!readOnly ? <p className="mt-3 inline-flex items-center gap-2 text-xs text-muted-foreground">
          <Save className="size-3.5" aria-hidden />
          {t("q.saveResume")}
        </p> : null}

        {section === 7 ? (
          <div className="mt-7 rounded-2xl border border-border bg-card p-4">
            <p className="text-[15px] font-semibold leading-relaxed">{t("q.founderTrack")}</p>
            <div className="mt-3 flex gap-2">
              {[
                { label: t("q.founderYes"), value: true },
                { label: t("q.founderNo"), value: false },
              ].map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  aria-pressed={founderTrack === opt.value}
                  disabled={readOnly}
                  onClick={readOnly ? undefined : () => {
                    // One write resolves the opt-in and the pruning of Q39–41 together.
                    update({ founderTrack: opt.value });
                  }}
                  className={cn(
                    "assessment-option depth-tile rounded-2xl border px-5 py-2.5 text-sm font-semibold transition-all duration-200 ease-out",
                    founderTrack === opt.value
                      ? "border-secondary bg-secondary/12 ring-1 ring-secondary/40"
                      : "border-border bg-background enabled:hover:border-secondary/40",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-7 space-y-4">
          {section === 5 && visible.some((q) => q.id === 31) ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{t("assessment.legalNote")}</p>
          ) : null}
          {visible.filter((q) => questionNumbers.has(q.id)).map((q) => (
            <QuestionField
              key={q.id}
              question={q}
              index={questionNumbers.get(q.id) ?? 1}
              hideNumber={q.section === 7}
              answer={displayAnswers[q.id]}
              levelColor={LEVEL_COLORS[section - 1] ?? "var(--navigator-teal)"}
              readOnly={readOnly}
              sharedFromStart={sharedIds.includes(q.id) && displayAnswers[q.id] !== undefined}
              {...(!readOnly && !(sharedIds.includes(q.id) && displayAnswers[q.id] !== undefined) ? { onChange: (v: Parameters<typeof setAnswer>[1]) => {
                setAnswer(q.id, v);
                setShowRequired(false);
              } } : {})}
            />
          ))}
        </div>

        {!readOnly && section === 7 && (visaInconsistent || childrenInconsistent) && !inconsistencyDismissed ? (
          <div className="assessment-notice mt-5 rounded-3xl border border-accent/50 bg-accent/10 p-4">
            {visaInconsistent ? (
              <p className="text-sm font-semibold">{t("q.inconsistencyVisa")}</p>
            ) : null}
            {childrenInconsistent ? (
              <p className={cn("text-sm font-semibold", visaInconsistent ? "mt-2" : undefined)}>
                {t("q.inconsistencyChildren")}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => setInconsistencyDismissed(true)}
              className="mt-3 text-xs font-semibold text-secondary underline underline-offset-4"
            >
              {t("q.inconsistencyOk")}
            </button>
          </div>
        ) : null}

        {corrupted ? (
          <p className="rise-in mt-5 rounded-xl bg-accent/15 p-3 text-sm font-semibold">
            {t("q.corrupted")}
          </p>
        ) : null}

        {showRequired ? (
          <p className="rise-in mt-5 rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
            {t("q.required")}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={section === 1}
            onClick={() => moveToSection(Math.max(1, section - 1))}
            className="visual-outline inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold transition-colors duration-200 ease-out hover:bg-muted disabled:opacity-40"
          >
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            {t("q.prev")}
          </button>

          {section < 7 ? (
            <button
              type="button"
              onClick={goNext}
              className="visual-solid inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-200 ease-out hover:bg-primary/90 hover:shadow-[0_0_0_4px_rgba(42,144,143,0.18),inset_0_1px_0_rgba(255,255,255,0.18)]"
            >
              {t("q.next")}
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </button>
          ) : readOnly ? null : (
            <button
              type="button"
              onClick={submit}
              className="visual-solid inline-flex items-center gap-2 rounded-full bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground transition-colors duration-200 ease-out hover:bg-secondary/90"
            >
              <Sparkles className="size-4" aria-hidden />
              {t(editing && state.completed ? "q.submitReassess" : "q.submit")}
            </button>
          )}
        </div>

        {!readOnly ? <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Check className="size-3.5 text-secondary" aria-hidden />
          {t("q.saved")}{" "}
          {typeof state.answers[2]?.value === "string"
            ? COUNTRIES.find((c) => c.en === state.answers[2]?.value)?.[lang]
            : null}
        </p> : null}
        </>
        )}
        </main>
        <div className="sticky top-[20rem] z-30 order-first lg:static lg:order-none">
          <LiveProgressPanel answers={displayAnswers} />
        </div>
      </div>
    </div>
  );
}
