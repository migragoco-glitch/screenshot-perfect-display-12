import type { BankItem } from "./question-bank";

const STOPWORDS = new Set([
  "the", "and", "for", "with", "how", "what", "when", "where", "can", "does", "should", "have", "get", "are", "you", "your", "from", "that", "this",
  "است", "هست", "برای", "چطور", "چگونه", "کجا", "چه", "آیا", "باید", "کنم", "خود", "این", "آن", "شود", "دارم",
].map((word) => normalize(word)));

export function normalize(text: string): string {
  return text.toLowerCase()
    .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه").replace(/[أإآ]/g, "ا")
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, " ")
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ").trim();
}

export function matchQuestions(query: string, items: readonly BankItem[]): BankItem[] {
  const normalized = normalize(query.slice(0, 120));
  if (!normalized) return [];
  const words = normalized.split(" ").filter((word) => word.length >= 3 && !STOPWORDS.has(word));
  return items.map((item) => {
    const question = normalize(`${item.q.en} ${item.q.fa}`);
    const keywordScore = [...item.kw.en, ...item.kw.fa].reduce((score, keyword) => {
      const normalizedKeyword = normalize(keyword);
      return score + (normalizedKeyword && normalized.includes(normalizedKeyword)
        ? normalizedKeyword.includes(" ") ? 4 : 3 : 0);
    }, 0);
    const score = keywordScore + words.filter((word) => question.includes(word)).length;
    return { item, score };
  }).filter(({ score }) => score >= 3)
    .sort((a, b) => b.score - a.score || a.item.id - b.item.id)
    .slice(0, 3).map(({ item }) => item);
}