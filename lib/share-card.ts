/**
 * Share card: pure helpers. The card shows a student's own real numbers,
 * never anyone else's, and no name unless they choose to add it.
 */
export type CardFormat = "square" | "story";

export const CARD_SIZES: Record<CardFormat, { width: number; height: number }> = {
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
};

export interface CardNumbers {
  wonBackAll: number;
  wonBackWeek: number;
  streak: number;
  mocksMonth: number;
}

/** The share link carries a campaign tag, so sign-ups show in /admin/marketing. */
export const shareUrl = (site: string) => `${site}/?utm_source=share_card&utm_medium=social&utm_campaign=marks_won_back`;

/** The headline: this week's marks if there are any, else all-time, else the streak. */
export function headline(n: CardNumbers): { big: string; label: string } | null {
  if (n.wonBackWeek > 0) return { big: String(n.wonBackWeek), label: n.wonBackWeek === 1 ? "mark won back this week" : "marks won back this week" };
  if (n.wonBackAll > 0) return { big: String(n.wonBackAll), label: n.wonBackAll === 1 ? "mark won back so far" : "marks won back so far" };
  if (n.streak > 1) return { big: String(n.streak), label: "days in a row studying" };
  if (n.mocksMonth > 0) return { big: String(n.mocksMonth), label: n.mocksMonth === 1 ? "mock marked this month" : "mocks marked this month" };
  return null;
}

export function shareText(n: CardNumbers): string {
  const h = headline(n);
  return h ? `${h.big} ${h.label} on StudyRavenAI. Marked against the real mark scheme.` : "I'm revising with StudyRavenAI.";
}

export const cleanName = (raw: string | null | undefined) => (raw ?? "").trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{M}'-]/gu, "").slice(0, 18) ?? "";
