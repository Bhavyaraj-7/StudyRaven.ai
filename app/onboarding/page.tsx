"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Search, X } from "lucide-react";
import LogoMark from "@/components/brand/LogoMark";
import CrewSays from "@/components/crew/CrewSays";
import type { Pose } from "@/components/crew/types";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { BOARDS, EMPTY_DRAFT, GRADES, MAX_SUBJECTS, STEPS, TARGETS, daysUntil, parseDraft, rowsFor, stepError, subjectsFor, switchBoard, type Draft } from "@/lib/onboarding";
import { cn } from "@/lib/utils";

const DRAFT_KEY = "sr-onboarding-draft";
const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-4 py-3 text-ink outline-none transition-colors focus:border-accent";
const todayIst = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

const ROOK: { pose: Pose; line: (d: Draft) => string }[] = [
  { pose: "wave", line: () => "Hi, I'm Rook. Let's set you up: about a minute." },
  { pose: "point", line: (d) => `Nice to meet you${d.name.trim() ? `, ${d.name.trim().split(/\s+/)[0]}` : ""}. Which exams are you sitting?` },
  { pose: "think", line: () => "Pick every subject you're taking. You can change them later." },
  { pose: "point", line: () => "Exam dates power your countdowns and your plan. Skip any you don't know yet." },
  { pose: "cheer", line: () => "Last one. What are you aiming for?" },
];

const TITLES = ["About you", "Your exam board", "Your subjects", "Exam dates", "Your goal"];

/**
 * Onboarding (master prompt 1b.2): five short steps hosted by Rook. Only a
 * first name and one subject are required. The draft is kept on this device
 * until it's saved, so a refresh never loses answers.
 */
export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [d, setD] = useState<Draft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const today = todayIst();

  useEffect(() => {
    let draft = EMPTY_DRAFT;
    try {
      draft = parseDraft(window.localStorage.getItem(DRAFT_KEY));
    } catch {
      // storage blocked: start fresh
    }
    setD(draft);
    // A name given earlier (e.g. when asking a parent's permission) fills step 1.
    if (!draft.name) {
      const sb = supabaseBrowser();
      sb.auth
        .getUser()
        .then(async ({ data: { user } }) => {
          if (!user) return;
          const { data } = await sb.from("profiles").select("name").eq("id", user.id).maybeSingle();
          const known = (data?.name as string | undefined)?.trim();
          if (known) setD((cur) => (cur.name ? cur : { ...cur, name: known.slice(0, 60) }));
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      // storage blocked: answers last for this visit
    }
  }, [d]);

  // Move focus to the new step's heading so screen readers announce it.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const list = useMemo(() => subjectsFor(d.board), [d.board]);
  const shown = list.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const set = (patch: Partial<Draft>) => {
    setError(null);
    setD((cur) => ({ ...cur, ...patch }));
  };

  function next(e?: React.FormEvent) {
    e?.preventDefault();
    const problem = stepError(step, d, today);
    if (problem) return setError(problem);
    setError(null);
    if (step < STEPS) setStep(step + 1);
    else finish();
  }

  function toggleSubject(name: string) {
    setError(null);
    setD((cur) => {
      if (cur.subjects.includes(name)) {
        const dates = { ...cur.dates };
        delete dates[name];
        return { ...cur, subjects: cur.subjects.filter((s) => s !== name), dates };
      }
      if (cur.subjects.length >= MAX_SUBJECTS) return cur;
      return { ...cur, subjects: [...cur.subjects, name] };
    });
  }

  async function finish() {
    setSaving(true);
    setError(null);
    const sb = supabaseBrowser();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) {
      router.push("/login?redirect=/onboarding");
      return;
    }
    const rows = rowsFor(d, user.id);
    const p = await sb.from("profiles").update(rows.profile).eq("id", user.id);
    // A subject saved before (an earlier attempt, or added in Subjects) is
    // updated with the new code and date instead of being added twice.
    const existing = await sb.from("subjects").select("id, name").eq("user_id", user.id);
    const byName = new Map((existing.data ?? []).map((r) => [r.name as string, r.id as string]));
    const fresh = rows.subjects.filter((x) => !byName.has(x.name));
    await Promise.all(
      rows.subjects
        .filter((x) => byName.has(x.name) && (x.code || x.exam_date))
        .map((x) =>
          sb
            .from("subjects")
            .update({ ...(x.code ? { code: x.code } : {}), ...(x.exam_date ? { exam_date: x.exam_date } : {}) })
            .eq("id", byName.get(x.name)!),
        ),
    );
    const s = fresh.length ? await sb.from("subjects").insert(fresh) : { error: null };
    if (p.error || s.error) {
      setSaving(false);
      return setError("Couldn't save your answers. Check your connection and press Finish again.");
    }
    await sb.from("notes").insert(rows.note);
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // storage blocked
    }
    // Fire-and-forget: must never block the redirect the student is waiting on.
    fetch("/api/welcome-email", { method: "POST" }).catch(() => {});
    // ?welcome=1 plays the welcome film once (components/welcome/WelcomeGate).
    router.push("/studio?welcome=1");
    router.refresh();
  }

  const rook = ROOK[step - 1];

  return (
    <main className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="flex items-center justify-between border-b border-grayline px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2 text-[19px] font-semibold tracking-tight">
          <LogoMark size={32} />
          <span>
            StudyRaven<span className="text-graymute">AI</span>
          </span>
        </div>
        <span className="text-sm text-graytext">
          Step {step} of {STEPS}
        </span>
      </header>

      <div className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <ol className="flex gap-2" aria-label="Progress">
          {TITLES.map((t, i) => (
            <li key={t} className="flex-1">
              <span className="sr-only">
                {t}: {i + 1 < step ? "done" : i + 1 === step ? "current" : "to do"}
              </span>
              <span aria-hidden className="block h-1.5 overflow-hidden rounded-pill bg-grayline">
                <span className={cn("block h-full rounded-pill bg-accent transition-[width] duration-medium", i + 1 <= step ? "w-full" : "w-0")} />
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-8 min-h-[96px]">
          <CrewSays key={step} name="rook" pose={rook.pose} line={rook.line(d)} size={80} className="rise-in" />
        </div>

        <form key={step} onSubmit={next} className="rise-in mt-6" noValidate>
          <h1 ref={heading} tabIndex={-1} className="text-h3 font-semibold outline-none md:text-h2">
            {TITLES[step - 1]}
          </h1>

          {step === 1 && (
            <div className="mt-6 space-y-5">
              <label className="block text-sm font-medium">
                First name
                <input className={INPUT} value={d.name} onChange={(e) => set({ name: e.target.value })} autoComplete="given-name" autoFocus placeholder="Your first name" maxLength={60} />
              </label>
              <fieldset>
                <legend className="text-sm font-medium">Grade</legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {GRADES.map((g) => (
                    <Chip key={g} on={d.grade === g} onClick={() => set({ grade: g })}>
                      Grade {g}
                    </Chip>
                  ))}
                </div>
              </fieldset>
              <label className="block text-sm font-medium">
                Country <span className="font-normal text-graymute">(optional)</span>
                <input className={INPUT} value={d.country} onChange={(e) => set({ country: e.target.value })} autoComplete="country-name" maxLength={60} />
              </label>
            </div>
          )}

          {step === 2 && (
            <fieldset className="mt-6">
              <legend className="sr-only">Exam board</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {BOARDS.map((b) => {
                  const on = d.board === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setError(null);
                        setD((cur) => switchBoard(cur, b.id));
                      }}
                      className={cn(
                        "press lift rounded-object border-[1.5px] p-5 text-left",
                        on ? "border-accent bg-study-tint" : "border-control-line bg-paper hover:bg-paper-2",
                      )}
                    >
                      <span className="flex items-center justify-between font-semibold">
                        {b.label}
                        {on && <Check className="pop-in h-5 w-5 text-accent" aria-hidden />}
                      </span>
                      <span className="mt-1 block text-sm text-graytext">{b.hint}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {step === 3 && (
            <div className="mt-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-graymute" aria-hidden />
                <input
                  className={cn(INPUT, "mt-0 pl-10")}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search subjects"
                  aria-label="Search subjects"
                />
              </div>
              <p className="mt-3 text-sm text-graytext" aria-live="polite">
                {d.subjects.length ? `${d.subjects.length} picked` : "None picked yet"} · up to {MAX_SUBJECTS}
              </p>
              <div className="mt-3 flex max-h-[320px] flex-wrap gap-2 overflow-y-auto pb-1" role="group" aria-label="Subjects">
                {shown.map((s) => (
                  <Chip key={`${s.code}-${s.name}`} on={d.subjects.includes(s.name)} onClick={() => toggleSubject(s.name)}>
                    {s.name}
                  </Chip>
                ))}
                {shown.length === 0 && <p className="text-sm text-graytext">No subject matches &ldquo;{query}&rdquo;.</p>}
              </div>
              {d.board === "edexcel" && <p className="mt-3 text-xs text-graymute">Some Edexcel codes aren&apos;t filled in yet. Add them later in Subjects.</p>}
            </div>
          )}

          {step === 4 && (
            <ul className="mt-6 divide-y divide-grayline rounded-object border border-grayline">
              {d.subjects.map((s) => {
                const date = d.dates[s] ?? "";
                const days = date && date >= today ? daysUntil(date, today) : null;
                return (
                  <li key={s} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <label htmlFor={`date-${s}`} className="min-w-0 flex-1 font-medium">
                      {s}
                      {days !== null && <span className="ml-2 text-sm font-normal text-accent">in {days} {days === 1 ? "day" : "days"}</span>}
                    </label>
                    <input
                      id={`date-${s}`}
                      type="date"
                      min={today}
                      value={date}
                      onChange={(e) => set({ dates: { ...d.dates, [s]: e.target.value } })}
                      className="rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
                    />
                    {date && (
                      <button
                        type="button"
                        onClick={() => {
                          const dates = { ...d.dates };
                          delete dates[s];
                          set({ dates });
                        }}
                        className="press grid h-8 w-8 place-items-center rounded-pill text-graymute hover:bg-paper-2"
                        aria-label={`Clear the ${s} date`}
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {step === 5 && (
            <div className="mt-6 space-y-5">
              <fieldset>
                <legend className="text-sm font-medium">Target grade</legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {TARGETS[d.board].map((t) => (
                    <Chip key={t} on={d.target === t} onClick={() => set({ target: t })}>
                      {t}
                    </Chip>
                  ))}
                </div>
              </fieldset>
              <label className="block text-sm font-medium">
                In your own words <span className="font-normal text-graymute">(optional)</span>
                <textarea
                  className={cn(INPUT, "resize-none")}
                  rows={3}
                  maxLength={500}
                  value={d.goal}
                  onChange={(e) => set({ goal: e.target.value })}
                  placeholder="Keep my A* in maths and physics, and get Chemistry up from a B."
                />
              </label>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="mt-10 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => Math.max(1, s - 1));
              }}
              disabled={step === 1}
              className="press inline-flex items-center gap-2 rounded-pill px-3 py-2 text-graytext hover:text-ink disabled:invisible"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back
            </button>
            <Button type="submit" size="lg" loading={saving}>
              {step < STEPS ? (
                <>
                  Continue <ArrowRight className="h-4 w-4" aria-hidden />
                </>
              ) : (
                "Finish setup"
              )}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "press inline-flex items-center gap-1.5 rounded-pill border-[1.5px] px-4 py-2 text-sm font-medium",
        on ? "border-accent bg-accent text-on-accent" : "border-control-line text-ink hover:bg-paper-2",
      )}
    >
      {on && <Check className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </button>
  );
}
