"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { Check, Keyboard, Layers, Loader2, RotateCcw, Shuffle } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { reduceMotion } from "@/lib/motion";
import SpeakButton from "@/components/ui/SpeakButton";
import Bar from "@/components/ui/Bar";

interface Card {
  id: string;
  front: string;
  back: string;
  mastery_level: number;
}

const MASTERED_AT = 5;

export default function FlashcardsPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionDone, setSessionDone] = useState(0);
  const [masteredTotal, setMasteredTotal] = useState(0);

  useEffect(() => {
    const sb = supabaseBrowser();
    (async () => {
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) {
        setLoading(false);
        return;
      }
      const { data } = await sb
        .from("flashcards")
        .select("id, front, back, mastery_level")
        .eq("user_id", auth.user.id)
        .order("mastery_level", { ascending: true })
        .order("created_at", { ascending: false });
      const all = data ?? [];
      setMasteredTotal(all.filter((c) => c.mastery_level >= MASTERED_AT).length);
      // Review the weakest cards first; mastered cards sit out.
      setCards(all.filter((c) => c.mastery_level < MASTERED_AT));
      setLoading(false);
    })();
  }, []);

  const grade = useCallback(async (knewIt: boolean) => {
    const card = cards[i];
    if (!card) return;
    const next = knewIt ? Math.min(MASTERED_AT, card.mastery_level + 1) : 0;
    const sb = supabaseBrowser();
    await sb.from("flashcards").update({ mastery_level: next }).eq("id", card.id);
    if (next >= MASTERED_AT) setMasteredTotal((m) => m + 1);
    setSessionDone((n) => n + 1);
    setFlipped(false);
    if (i + 1 >= cards.length) {
      setCards([]);
    } else {
      setI(i + 1);
    }
  }, [cards, i]);

  function shuffle() {
    // Fisher–Yates on the cards still to review, from the current one on.
    setCards((cs) => {
      const done = cs.slice(0, i);
      const rest = cs.slice(i);
      for (let k = rest.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        [rest[k], rest[j]] = [rest[j], rest[k]];
      }
      return [...done, ...rest];
    });
    setFlipped(false);
  }

  // Keyboard: Space or Enter flips; 1 or ← = Again; 2 or → = Knew it.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey)) return;
      if (!cards[i]) return;
      if (e.key === " " || e.key === "Enter") {
        if (t?.closest("button, a")) return;
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && (e.key === "1" || e.key === "ArrowLeft")) {
        e.preventDefault();
        grade(false);
      } else if (flipped && (e.key === "2" || e.key === "ArrowRight")) {
        e.preventDefault();
        grade(true);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        document.getElementById("speak-card")?.click();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards, i, flipped, grade]);

  if (loading) {
    return (
      <AppLayout title="Flashcards">
        <div className="flex items-center gap-2 text-graymute">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading your cards…
        </div>
      </AppLayout>
    );
  }

  const card = cards[i];
  const still = reduceMotion();

  return (
    <AppLayout title="Flashcards">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-graytext">Review your saved decks. Cards you miss come back until you master them.</p>
        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap text-sm text-graymute">{masteredTotal} mastered</span>
          {cards.length - i > 1 && (
            <Button variant="secondary" onClick={shuffle}>
              <Shuffle className="h-4 w-4" aria-hidden /> Shuffle
            </Button>
          )}
        </div>
      </div>

      {!card ? (
        <div className="mx-auto mt-16 max-w-md text-center">
          <Layers className="mx-auto h-10 w-10 text-graymute" aria-hidden />
          {sessionDone > 0 ? (
            <>
              <h2 className="mt-4 text-title font-semibold">Session complete</h2>
              <p className="mt-2 text-graytext">
                You reviewed {sessionDone} card{sessionDone === 1 ? "" : "s"}. Come back tomorrow: missed cards will be waiting.
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-title font-semibold">No cards to review</h2>
              <p className="mt-2 text-graytext">Generate flashcards in Studio and press &ldquo;Save deck for review&rdquo; to build your collection.</p>
            </>
          )}
          <div className="mt-6">
            <Button href="/studio">Open Studio</Button>
          </div>
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center">
          <div className="w-full max-w-lg">
            <div className="flex justify-between text-sm text-graymute">
              <span>
                Card {i + 1} of {cards.length}
              </span>
              <span>
                Mastery {card.mastery_level}/{MASTERED_AT}
              </span>
            </div>
            <Bar value={i / cards.length} className="mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={i} aria-label="Cards reviewed" />
          </div>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? "Show the question" : "Show the answer"}
            className="mt-4 h-64 w-full max-w-lg"
            style={{ perspective: "1000px" }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${card.id}-${flipped}`}
                initial={still ? false : { rotateY: 90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                exit={still ? undefined : { rotateY: -90, opacity: 0 }}
                transition={{ duration: still ? 0 : 0.2 }}
                className={`flex h-full w-full flex-col items-center justify-center rounded-object border p-8 text-center shadow-card ${flipped ? "border-accent/40 bg-study-tint" : "border-grayline bg-paper"}`}
              >
                <span className="text-xs font-semibold text-graymute">{flipped ? "Answer" : "Question"}</span>
                <p className="mt-3 text-lg" aria-live="polite">
                  {flipped ? card.back : card.front}
                </p>
              </motion.div>
            </AnimatePresence>
          </button>

          {!flipped ? (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <SpeakButton id="speak-card" text={card.front} label="Read question" />
              <Button variant="secondary" onClick={() => setFlipped(true)}>
                Show answer
              </Button>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <SpeakButton id="speak-card" text={card.back} label="Read answer" />
              <Button variant="secondary" onClick={() => grade(false)}>
                <RotateCcw className="h-4 w-4" aria-hidden /> Again
              </Button>
              <Button onClick={() => grade(true)}>
                <Check className="h-4 w-4" aria-hidden /> Knew it
              </Button>
            </div>
          )}
          <p className="mt-5 hidden items-center gap-2 text-xs text-graymute md:flex">
            <Keyboard className="h-3.5 w-3.5" aria-hidden /> Space to flip · 1 or ← Again · 2 or → Knew it · R reads aloud
          </p>
        </div>
      )}
    </AppLayout>
  );
}
