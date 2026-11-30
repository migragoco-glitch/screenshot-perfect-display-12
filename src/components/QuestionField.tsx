import { useI18n, localizeNumber } from "@/lib/i18n";
import {
  COUNTRIES,
  detailInRange,
  subAnswerIndex,
  subAnswerIndexes,
  type AnswerValue,
  type Question,
} from "@/lib/questions";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

type Props = {
  question: Question;
  index: number;
  answer: AnswerValue | undefined;
  onChange?: (value: AnswerValue) => void;
  levelColor: string;
  /** Fill the selected option with the level color (Quick Check only). */
  fillSelected?: boolean;
  hideNumber?: boolean;
  /** Tint the selected option with the level color (/start only). */
  accentSelected?: boolean;
  unanswered?: boolean;
  /** Submitted rounds render read-only. */
  readOnly?: boolean;
  sharedFromStart?: boolean;
};

export function QuestionField({ question: q, index, answer, onChange, levelColor, fillSelected = false, hideNumber = false, accentSelected = false, unanswered = false, readOnly: submittedReadOnly = false, sharedFromStart = false }: Props) {
  const { lang, t } = useI18n();
  const readOnly = submittedReadOnly || sharedFromStart;
  const selected = answer?.value;
  const fillStyle = fillSelected
    ? ({ backgroundColor: levelColor, borderColor: levelColor, color: "#fff" } as React.CSSProperties)
    : accentSelected
      ? ({ borderColor: levelColor, background: `color-mix(in srgb, ${levelColor} 14%, var(--card))`, boxShadow: `0 0 0 3px color-mix(in srgb, ${levelColor} 20%, transparent)`, color: "var(--foreground)" } as React.CSSProperties)
      : undefined;
  const showDetail = q.detailOn !== undefined && selected === q.detailOn;
  const isBracket = q.id === 17 || q.id === 21;
  const subSelected = subAnswerIndex(q, answer);
  const subSelections = subAnswerIndexes(q, answer);
  const showSub = q.sub && (q.sub.showOn === undefined || selected === q.sub.showOn);

  return (
    <div>
    <fieldset
      disabled={readOnly}
      className={cn(
        "assessment-question-card rounded-2xl border p-5 shadow-[var(--shadow-card)] backdrop-blur-sm md:p-6",
        q.showIf && "conditional-reveal",
        readOnly && "[&_button]:opacity-100 [&_input]:text-foreground [&_textarea]:text-foreground [&_select]:text-foreground [&_input]:[-webkit-text-fill-color:var(--foreground)]",
      )}
      style={{ "--assessment-level-color": levelColor } as React.CSSProperties}
    >
      <legend className="sr-only">{q.label[lang]}</legend>
      <div className="flex items-start gap-3">
        {!hideNumber ? <span className="assessment-question-number mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
          {localizeNumber(index, lang)}
        </span> : null}
        <p className="text-[15px] font-semibold leading-relaxed">{q.label[lang]}{unanswered ? (
          <span className="ms-2 inline-flex items-center rounded-full border border-border bg-muted/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {t("start.unanswered")}
          </span>
        ) : null}</p>
      </div>

      {isBracket ? (
        <p className="mt-2 ms-10 text-xs text-muted-foreground">{t("q.bracketNote")}</p>
      ) : null}

      {q.hint ? (
        <p className="mt-2 ms-10 text-xs text-muted-foreground">{q.hint[lang]}</p>
      ) : null}

      <div className="mt-4 ms-0 md:ms-10">
        {q.type === "number" ? (
          <input
            type="number"
            min={16}
            max={99}
            inputMode="numeric"
            value={typeof selected === "number" || typeof selected === "string" ? String(selected) : ""}
            onChange={readOnly ? undefined : (e) => onChange?.({ value: e.target.value === "" ? undefined : Number(e.target.value) })}
            className="w-32 rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        ) : null}

        {q.type === "text" ? (
          <textarea
            rows={3}
            value={typeof selected === "string" ? selected : ""}
            onChange={readOnly ? undefined : (e) => onChange?.({ value: e.target.value })}
            className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        ) : null}

        {q.type === "country" ? (
          <select
            value={typeof selected === "string" ? selected : ""}
            onChange={readOnly ? undefined : (e) => onChange?.({ value: e.target.value })}
            className="w-full max-w-sm rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">{t("q.selectCountry")}</option>
            {COUNTRIES.map((c) => (
              <option key={c.en} value={c.en}>
                {c[lang]}
              </option>
            ))}
          </select>
        ) : null}

        {q.type === "single" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options?.map((opt, i) => (
              <button
                key={opt.en}
                type="button"
                aria-pressed={selected === i}
                onClick={readOnly ? undefined : () => onChange?.({ value: i })}
                style={selected === i ? fillStyle : undefined}
                className={cn(
                  "depth-tile rounded-2xl border px-4 py-3 text-start text-sm font-medium shadow-[inset_0_1px_2px_rgba(11,37,69,0.05)] transition-all duration-200 ease-out enabled:hover:shadow-[0_0_0_3px_rgba(42,144,143,0.14),inset_0_1px_2px_rgba(11,37,69,0.05)]",
                  selected === i
                    ? "border-secondary bg-secondary/12 text-foreground ring-1 ring-secondary/40"
                    : "border-border bg-background enabled:hover:border-secondary/40",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span className={cn("option-check", selected === i && "option-check-active")} aria-hidden>
                    {selected === i ? <Check className="size-3.5" strokeWidth={3} /> : null}
                  </span>
                  <span>{opt[lang]}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {q.type === "multi" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options?.map((opt, i) => {
              const arr = Array.isArray(selected) ? selected : [];
              const isNone = q.noneIndex === i;
              const noneSelected = q.noneIndex !== undefined && arr.includes(q.noneIndex);
              const exclusive = q.exclusiveIndexes ?? [];
              const exclusiveSelected = exclusive.some((index) => arr.includes(index));
              const active = arr.includes(i);
              const disabled =
                (noneSelected && !isNone) || (exclusiveSelected && !exclusive.includes(i));
              return (
                <button
                  key={opt.en}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  style={active ? fillStyle : undefined}
                  onClick={readOnly ? undefined : () => {
                    if (isNone) {
                      onChange?.({ value: active ? [] : [i] });
                      return;
                    }
                    if (exclusive.includes(i)) {
                      onChange?.({ value: active ? [] : [i] });
                      return;
                    }
                    const next = active
                      ? arr.filter((x) => x !== i)
                      : [...arr.filter((x) => !exclusive.includes(x)), i];
                    onChange?.({ value: next });
                  }}
                  className={cn(
                    "depth-tile rounded-2xl border px-4 py-3 text-start text-sm font-medium shadow-[inset_0_1px_2px_rgba(11,37,69,0.05)] transition-all duration-200 ease-out enabled:hover:shadow-[0_0_0_3px_rgba(42,144,143,0.14),inset_0_1px_2px_rgba(11,37,69,0.05)]",
                    active
                      ? "border-secondary bg-secondary/12 ring-1 ring-secondary/40"
                      : "border-border bg-background enabled:hover:border-secondary/40",
                    disabled && !readOnly && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={cn("option-check", active && "option-check-active")} aria-hidden>
                      {active ? <Check className="size-3.5" strokeWidth={3} /> : null}
                    </span>
                    <span>{opt[lang]}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {q.type === "scale" ? (
          <div>
            <div className="flex items-stretch gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={selected === n}
                  onClick={readOnly ? undefined : () => onChange?.({ value: n })}
                  style={selected === n ? fillStyle : undefined}
                  className={cn(
                    "depth-pill flex-1 rounded-2xl border py-3 text-sm font-bold tabular-nums shadow-[inset_0_1px_2px_rgba(11,37,69,0.05)] transition-all duration-200 ease-out enabled:hover:shadow-[0_0_0_3px_rgba(42,144,143,0.14)]",
                    selected === n
                      ? "border-secondary bg-secondary text-secondary-foreground"
                      : "border-border bg-background enabled:hover:border-secondary/40",
                  )}
                >
                  <span className="flex items-center justify-center gap-1.5">
                    <span>{localizeNumber(n, lang)}</span>
                    {selected === n ? <Check className="check-pop size-3.5" strokeWidth={3} aria-hidden /> : null}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-between gap-4 text-[11px] leading-snug text-muted-foreground">
              <span className="max-w-[45%]">
                {localizeNumber(1, lang)} = {q.anchors?.low[lang]}
              </span>
              <span className="max-w-[45%] text-end">
                {localizeNumber(5, lang)} = {q.anchors?.high[lang]}
              </span>
            </div>
          </div>
        ) : null}

        {showSub && q.sub ? (
          <div className="conditional-reveal mt-5">
            <p className="text-[15px] font-semibold leading-relaxed">{q.sub.label[lang]}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {q.sub.options.map((opt, i) => {
                const active = q.sub?.multi ? subSelections.includes(i) : subSelected === i;
                return (
                  <button
                    key={opt.en}
                    type="button"
                    aria-pressed={active}
                    style={active && accentSelected ? fillStyle : undefined}
                    onClick={readOnly ? undefined : () => {
                      if (q.sub?.multi) {
                        const next = active
                          ? subSelections.filter((value) => value !== i)
                          : [...subSelections, i].sort((a, b) => a - b);
                        onChange?.({ value: selected, subValue: next });
                        return;
                      }
                      onChange?.({ value: selected, detail: String(i) });
                    }}
                    className={cn(
                      "depth-tile rounded-2xl border px-4 py-3 text-start text-sm font-medium shadow-[inset_0_1px_2px_rgba(11,37,69,0.05)] transition-all duration-200 ease-out enabled:hover:shadow-[0_0_0_3px_rgba(42,144,143,0.14),inset_0_1px_2px_rgba(11,37,69,0.05)]",
                      active
                        ? "border-secondary bg-secondary/12 text-foreground ring-1 ring-secondary/40"
                        : "border-border bg-background enabled:hover:border-secondary/40",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={cn("option-check", active && "option-check-active")} aria-hidden>
                        {active ? <Check className="size-3.5" strokeWidth={3} /> : null}
                      </span>
                      <span>{opt[lang]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}


        {showDetail ? (
          <div className="conditional-reveal mt-3">
            <label className="block text-xs font-semibold text-muted-foreground">
              {q.detailLabel?.[lang] ?? t("q.detail")}
            </label>
            <input
              type={q.detailType === "number" ? "number" : "text"}
              min={q.detailType === "number" ? 1 : undefined}
              value={answer?.detail ?? ""}
              onChange={readOnly ? undefined : (e) => {
                const detail = e.target.value;
                if (q.detailType === "number" && detail !== "" && Number(detail) < 1) return;
                onChange?.({ value: selected, detail });
              }}
              className="mt-1.5 w-full max-w-sm rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            {q.detailType === "number" && (q.id === 7 || q.id === 39) && answer?.detail !== undefined && answer.detail !== "" && !detailInRange(q, answer.detail) ? (
              <p role="alert" className="mt-2 text-xs font-semibold text-destructive">
                {t(q.id === 7 ? "q.range.children" : "q.range.managed")}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </fieldset>
    {sharedFromStart ? <div className="mt-2 rounded-lg border border-border bg-muted p-3">
      <p className="text-xs leading-relaxed text-muted-foreground">{t("q.sharedFromStartNote")}</p>
      <Button asChild variant="link" className="mt-1 h-auto whitespace-normal px-0 text-start text-xs">
        <Link to="/start" search={{ stage: "questions" }}>{t("q.sharedFromStartAction")}</Link>
      </Button>
    </div> : null}
    </div>
  );
}
