import type { AreaId } from "./area-flow";

/** Roadmap area for each question-bank item id (approved website grouping). */
export const QUESTION_AREA: Record<number, AreaId> = {
  1: "status", 2: "status", 3: "status", 4: "status", 5: "status", 6: "status", 9: "status",
  7: "id", 8: "id",
  10: "bank", 11: "bank",
  13: "housing", 14: "housing", 15: "housing",
  12: "kela", 16: "kela", 17: "kela", 18: "kela", 19: "kela",
  20: "family", 21: "family", 22: "family", 23: "family", 24: "family",
  25: "work", 30: "work", 31: "work", 32: "work", 33: "work",
  26: "language", 27: "language", 28: "language", 29: "language",
  34: "comm", 35: "comm", 36: "comm", 37: "comm", 38: "comm", 39: "comm", 40: "comm",
};
