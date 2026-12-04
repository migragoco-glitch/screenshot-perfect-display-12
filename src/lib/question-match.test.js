import { describe, expect, test } from "bun:test";
import { normalize, matchQuestions } from "./question-match";
import { QUESTION_BANK } from "./question-bank";

const item = (id, kw, question = "") => ({ id, layer: "U", stepId: null, city: false, ngo: false, sources: [], checked: "2026-12-03", q: { en: question, fa: "" }, a: { en: "", fa: "" }, kw: { en: kw, fa: [] } });

describe("approved question matching rules", () => {
  test("unifies letters, marks, joiners, digits, punctuation and whitespace", () => {
    expect(normalize(" ي ك ة أ إ آ ـَُِ حساب‌بانکی‍ ۱۲٣٤! ABC ")).toBe("ی ک ه ا ا ا حساب بانکی 1234 abc");
  });
  test("empty and whitespace queries return no items", () => {
    expect(matchQuestions("", QUESTION_BANK)).toEqual([]);
    expect(matchQuestions("   ", QUESTION_BANK)).toEqual([]);
  });
  test("multiword keywords score 4, single words 3, question words 1", () => {
    expect(matchQuestions("bank account", [item(1, ["bank"]), item(2, ["bank account"]), item(3, ["bank"], "account")]).map((entry) => entry.id)).toEqual([2, 3, 1]);
  });
  test("requires minimum score 3", () => {
    expect(matchQuestions("alpha beta", [item(1, [], "alpha beta")])).toEqual([]);
    expect(matchQuestions("alpha beta gamma", [item(1, [], "alpha beta gamma")]).map((entry) => entry.id)).toEqual([1]);
  });
  test("excludes stopwords and words shorter than 3", () => {
    expect(matchQuestions("the how can to", [item(1, [], "the how can to")])).toEqual([]);
  });
  test("ties sort by ascending id and results are capped at 3", () => {
    expect(matchQuestions("bank", [4, 2, 3, 1].map((id) => item(id, ["bank"]))).map((entry) => entry.id)).toEqual([1, 2, 3]);
  });
  test("matches English and Persian regardless of UI language", () => {
    expect(matchQuestions("حساب بانكي", QUESTION_BANK).some((entry) => entry.id === 10)).toBe(true);
    expect(matchQuestions("bank account", QUESTION_BANK).some((entry) => entry.id === 10)).toBe(true);
  });
  test("caps queries at 120 characters", () => {
    expect(matchQuestions(`${" ".repeat(120)}bank`, QUESTION_BANK)).toEqual([]);
  });
  test("prevents mid-word substring matches and matches standalone keywords", () => {
    expect(matchQuestions("می خوام برم", QUESTION_BANK)).toEqual([]);
    const loanResults = matchQuestions("وام", QUESTION_BANK);
    expect(loanResults.length).toBe(1);
    expect(loanResults[0].id).toBe(37);
  });
  test("family query matches item 20 within top 3, while empty and loan queries hold", () => {
    const familyResults = matchQuestions("همسرم بیاد فنلاند", QUESTION_BANK);
    expect(familyResults.slice(0, 3).some((entry) => entry.id === 20)).toBe(true);
    expect(matchQuestions("می خوام برم", QUESTION_BANK)).toEqual([]);
    const loanResults = matchQuestions("وام", QUESTION_BANK);
    expect(loanResults.length).toBe(1);
    expect(loanResults[0].id).toBe(37);
  });
});