import { createHash } from "node:crypto";
import { z } from "zod";
import { chatJson, type Usage } from "@/lib/ai/client";
import { supabaseAdmin } from "@/lib/supabase-server";

/**
 * Same answer, same mark. Marks one answer against a free-text mark scheme
 * (how mock papers store theirs), at temperature 0, and remembers the
 * verdict under a fingerprint of the question, scheme and answer. Asking
 * again returns the stored verdict, so a mark never changes on a re-mark.
 *
 * Bump SCHEME_MARKER_VERSION whenever the prompt or rules change, so old
 * verdicts aren't reused for a different marker.
 */
export const SCHEME_MARKER_VERSION = "scheme-v1";

export interface SchemeQuestion {
  questionText: string;
  maxMarks: number;
  schemeAnswer: string;
  answer: string;
}

export interface SchemeMark {
  marks: number;
  max: number;
  /** Mark-scheme points the answer earned. */
  hit: string[];
  /** Mark-scheme points it missed. */
  missed: string[];
  /** One sentence on why marks were lost ("" for full marks). */
  why: string;
}

export interface MarkCache {
  get(key: string): Promise<SchemeMark | null>;
  set(key: string, value: SchemeMark, model: string): Promise<void>;
}

const Reply = z.object({
  marks: z.coerce.number().catch(0),
  hit: z.array(z.string().max(300)).max(12).catch([]),
  missed: z.array(z.string().max(300)).max(12).catch([]),
  why: z.string().max(400).catch(""),
});

const SYSTEM = `You are a strict, fair IGCSE examiner marking ONE answer against its mark scheme.
First split the mark scheme into its separate creditworthy points. Then decide which points the answer clearly makes, even if the wording differs.
Do not credit vague, contradicted or merely implied points. Ignore spelling unless it changes the meaning. Never invent points the scheme doesn't contain.
Reply as JSON:
{ "marks": <whole number of marks earned, never above the question's total>,
  "hit": ["<short paraphrase of each scheme point earned>"],
  "missed": ["<short paraphrase of each scheme point missed>"],
  "why": "<one sentence on the main reason marks were lost, or empty if full marks>" }`;

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Extra spaces and line breaks don't change the fingerprint; anything else
 * does, including letter case (CO and Co are different answers in
 * chemistry).
 */
export function cacheKey(q: SchemeQuestion): string {
  return createHash("sha256")
    .update([SCHEME_MARKER_VERSION, squash(q.questionText), squash(q.schemeAnswer), String(q.maxMarks), squash(q.answer)].join("␞"))
    .digest("hex");
}

export function clampMarks(marks: number, max: number): number {
  if (!Number.isFinite(marks)) return 0;
  return Math.min(max, Math.max(0, Math.round(marks)));
}

/** A blank answer scores nothing, with no AI call. */
export function blankMark(q: SchemeQuestion): SchemeMark {
  return { marks: 0, max: q.maxMarks, hit: [], missed: [squash(q.schemeAnswer)].filter(Boolean), why: "No answer was given." };
}

/** Stored verdicts in Supabase. Fails open: if the table is missing, it just doesn't remember. */
export function supabaseMarkCache(): MarkCache {
  const admin = supabaseAdmin();
  return {
    async get(key) {
      const { data, error } = await admin.from("mark_cache").select("result").eq("key", key).maybeSingle();
      if (error || !data) return null;
      return data.result as SchemeMark;
    },
    async set(key, value, model) {
      await admin
        .from("mark_cache")
        .upsert({ key, marker_version: SCHEME_MARKER_VERSION, result: value, model }, { onConflict: "key", ignoreDuplicates: true });
    },
  };
}

type Chat = typeof chatJson;

export async function markAgainstScheme(
  q: SchemeQuestion,
  deps: { cache?: MarkCache; chat?: Chat } = {},
): Promise<SchemeMark & { cached: boolean; usage: Usage }> {
  const none: Usage = { promptTokens: 0, completionTokens: 0 };
  if (!squash(q.answer)) return { ...blankMark(q), cached: false, usage: none };

  const cache = deps.cache;
  const key = cacheKey(q);
  const stored = cache ? await cache.get(key).catch(() => null) : null;
  if (stored) return { ...stored, cached: true, usage: none };

  const chat = deps.chat ?? chatJson;
  const user = `QUESTION (${q.maxMarks} mark${q.maxMarks === 1 ? "" : "s"}):\n${q.questionText.slice(0, 4_000)}\n\nMARK SCHEME:\n${q.schemeAnswer.slice(0, 4_000)}\n\nSTUDENT ANSWER:\n"""\n${q.answer.slice(0, 6_000)}\n"""`;
  const { data, model, usage } = await chat(Reply, SYSTEM, user, { task: "marking", temperature: 0 });

  const marks = clampMarks(data.marks, q.maxMarks);
  const result: SchemeMark = {
    marks,
    max: q.maxMarks,
    hit: data.hit.map(squash).filter(Boolean),
    missed: marks >= q.maxMarks ? [] : data.missed.map(squash).filter(Boolean),
    why: marks >= q.maxMarks ? "" : squash(data.why),
  };
  if (cache) await cache.set(key, result, model).catch(() => {});
  return { ...result, cached: false, usage };
}

/** Run fn over items with at most `limit` in flight, keeping order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
