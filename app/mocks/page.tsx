"use client";

import { useEffect, useState } from "react";
import { Play, Timer, Upload } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import LibraryTab from "@/components/papers/LibraryTab";
import MarkedScore from "@/components/mocks/MarkedScore";
import QuestionReceipts, { type Receipt } from "@/components/mocks/QuestionReceipts";
import Button from "@/components/ui/Button";
import Celebrate from "@/components/ui/Celebrate";
import PenLoader from "@/components/ui/PenLoader";
import Progress from "@/components/ui/Progress";
import Reveal from "@/components/ui/Reveal";
import { supabaseBrowser } from "@/lib/supabase";
import { extractPdfText } from "@/lib/pdf";
import CrewSays from "@/components/crew/CrewSays";
import AskRook from "@/components/sidekick/AskRook";
import { crewLine } from "@/lib/crew";

type Phase = "setup" | "running" | "results";

interface Question {
  q: number;
  text: string;
  marks: number;
}

interface MarkSchemeItem {
  q: number;
  answer: string;
  marks: number;
}

interface Result {
  score: number;
  max_score: number;
  predicted_grade: string | null;
  /** Set when the accuracy gate hides the predicted grade. */
  predicted_grade_note?: string | null;
  feedback: string;
  topic_breakdown: { topic: string; correct: number; total: number; comment: string }[];
  /** Per-question receipts from the consistent marker (absent from older servers). */
  questions?: Receipt[];
  mock_test_id?: string | null;
}

export default function MocksPage() {
  const [phase, setPhase] = useState<Phase>("setup");
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [subjectId, setSubjectId] = useState<string>("");
  const [subjectName, setSubjectName] = useState<string>("Mathematics");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [topic, setTopic] = useState("");
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [markScheme, setMarkScheme] = useState<MarkSchemeItem[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(3600);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  // M22: the confetti is kept for the first mock someone ever finishes.
  const [firstMock, setFirstMock] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlSubject = params.get("subject");
    // ?topic= comes from Rook ("Set up a mock on Electricity").
    const urlTopic = params.get("topic");
    if (urlTopic) setTopic(urlTopic.slice(0, 80));

    supabaseBrowser()
      .from("subjects")
      .select("id, name")
      .then(({ data }) => {
        setSubjects(data ?? []);
        const match = urlSubject
          ? data?.find((s) => s.name.toLowerCase() === urlSubject.toLowerCase())
          : null;
        if (match) {
          setSubjectId(match.id);
          setSubjectName(match.name);
        } else if (urlSubject) {
          setSubjectName(urlSubject);
        } else if (data && data[0]) {
          setSubjectId(data[0].id);
          setSubjectName(data[0].name);
        }
      });

    // Handoff from Papers → "Take this paper as a timed mock".
    if (params.get("fromPaper") === "1") {
      try {
        const raw = sessionStorage.getItem("sr-mock-paper");
        if (raw) {
          const p = JSON.parse(raw) as {
            subject?: string;
            questions?: Question[];
            mark_scheme?: MarkSchemeItem[];
          };
          if (p.subject) setSubjectName(p.subject);
          if (p.questions?.length) {
            setQuestions(p.questions);
            setMarkScheme(p.mark_scheme ?? []);
            setAnswers({});
            setSecondsLeft(3600);
            setPhase("running");
            recordAttemptStart(p.subject || subjectName);
          }
        }
        sessionStorage.removeItem("sr-mock-paper");
      } catch {
        // Corrupt handoff data — fall through to normal setup.
      }
    }
  }, []);

  useEffect(() => {
    if (phase !== "running") return;
    if (secondsLeft <= 0) {
      submit();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, secondsLeft]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    setError(null);
    try {
      if (f.name.toLowerCase().endsWith(".pdf") || f.type === "application/pdf") {
        setFileName(`${f.name} (reading...)`);
        const text = await extractPdfText(f);
        if (!text.trim()) {
          setError("Could not extract text from this PDF — it may be a scanned image. Try a searchable PDF.");
          setSource("");
          setFileName(f.name);
          return;
        }
        setSource(text);
        setFileName(f.name);
      } else if (
        f.type.startsWith("text/") ||
        f.name.endsWith(".md") ||
        f.name.endsWith(".txt")
      ) {
        const text = await f.text();
        setSource(text.slice(0, 30000));
      } else {
        setError("Unsupported file type. Please upload a PDF, TXT, or MD file.");
        setFileName(null);
      }
    } catch (err) {
      setError(`Could not read file: ${(err as Error).message}`);
      setFileName(f.name);
    }
  }

  async function recordAttemptStart(subjectNameArg: string, subjectIdArg?: string) {
    const sb = supabaseBrowser();
    const { data: auth } = await sb.auth.getUser();
    if (!auth.user) return;
    const { data } = await sb
      .from("mock_attempts")
      .insert({
        user_id: auth.user.id,
        subject_id: subjectIdArg || null,
        subject_name: subjectNameArg,
      })
      .select("id")
      .single();
    if (data) setAttemptId(data.id);
  }

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai-paper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: subjectName, difficulty, topic, source }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setQuestions(data.questions || []);
      setMarkScheme(data.mark_scheme || []);
      setAnswers({});
      setSecondsLeft(3600);
      setPhase("running");
      await recordAttemptStart(subjectName, subjectId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: subjectId,
          subject: subjectName,
          questions,
          mark_scheme: markScheme,
          answers,
          attempt_id: attemptId,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setResult(data);
      setPhase("results");
      window.scrollTo({ top: 0 });
      const { count } = await supabaseBrowser()
        .from("mock_tests")
        .select("id", { count: "exact", head: true });
      setFirstMock(count === 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppLayout title="Mock tests">
      {phase === "setup" && (
        <div>
          <p className="text-graytext">
            Take a timed mock. StudyRavenAI writes the paper, you type your answers, and it marks them against the mark scheme.
          </p>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
            <label className="block">
              <span className="text-sm text-graytext">Subject</span>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  const s = subjects.find((x) => x.id === e.target.value);
                  if (s) setSubjectName(s.name);
                }}
                className="mt-1 w-full rounded-lg border border-grayline px-4 py-3 outline-none focus:border-ink bg-paper"
              >
                {subjects.length === 0 && (
                  <option value="">(no subjects — add via onboarding)</option>
                )}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm text-graytext">Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="mt-1 w-full rounded-lg border border-grayline px-4 py-3 outline-none focus:border-ink bg-paper"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          </div>
          <label className="mt-4 block max-w-2xl">
            <span className="text-sm text-graytext">What do you want to be tested on?</span>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Trigonometry — sine, cosine, tangent rules"
              className="mt-1 w-full rounded-lg border border-grayline px-4 py-3 outline-none focus:border-ink"
            />
          </label>
          <label className="mt-4 block max-w-2xl">
            <span className="text-sm text-graytext">
              Upload a past paper or notes (PDF or text) — optional but recommended
            </span>
            <label className="mt-1 rounded-lg border border-dashed border-grayline px-4 py-3 flex items-center gap-2 cursor-pointer hover:border-ink">
              <Upload className="w-4 h-4 text-graytext" />
              <span className="text-sm text-graytext truncate">
                {fileName ?? "Drag a file here or click to choose — PDF, TXT, or MD"}
              </span>
              <input
                type="file"
                onChange={onFile}
                className="hidden"
                accept=".pdf,.txt,.md"
              />
            </label>
          </label>
          {error && (
            <div role="alert" className="mt-4 text-sm text-danger border border-danger/30 bg-danger/5 rounded-lg p-3 max-w-2xl">
              {error}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button onClick={start} loading={loading} size="lg">
              {!loading && <Play className="h-4 w-4" aria-hidden />}
              Start 1-hour mock
            </Button>
            {loading && <PenLoader label="Writing your paper" />}
          </div>

          {/* My library — your own uploaded papers, taken as mocks */}
          <section className="mt-14 border-t border-grayline pt-8 max-w-3xl">
            <h2 className="text-lg font-semibold">Your uploaded papers</h2>
            <p className="text-sm text-graymute mt-1 mb-4">
              Upload your own past papers to keep them here and sit them as timed
              mocks whenever you want.
            </p>
            <LibraryTab mode="papers" />
          </section>
        </div>
      )}

      {phase === "running" && (
        <div>
          <div className="sticky top-[72px] z-10 bg-paper py-3 mb-4 flex items-center justify-between border-b border-grayline">
            <div className="inline-flex items-center gap-2 text-lg font-semibold tabular-nums">
              <Timer className="w-5 h-5" aria-hidden />
              {formatTime(secondsLeft)}
            </div>
            <div className="flex items-center gap-4">
              {loading && (
                <span className="hidden sm:inline-flex">
                  <PenLoader label="Marking your answers" />
                </span>
              )}
              <Button onClick={submit} loading={loading}>
                {loading ? "Marking" : "Submit"}
              </Button>
            </div>
          </div>
          {error && (
            <div role="alert" className="mb-4 text-sm text-danger border border-danger/30 bg-danger/5 rounded-lg p-3">
              {error}
            </div>
          )}

          <ol className="space-y-6">
            {questions.map((q, i) => (
              <li
                key={q.q}
                className="rise-in rounded-object border border-grayline p-5"
                style={{ "--delay": `${Math.min(i, 8) * 50}ms` } as React.CSSProperties}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="text-sm text-graymute">Question {q.q} · {q.marks} marks</div>
                    <div className="mt-1">{q.text}</div>
                  </div>
                </div>
                <textarea
                  value={answers[q.q] ?? ""}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, [q.q]: e.target.value }))
                  }
                  rows={4}
                  placeholder="Your answer..."
                  className="mt-3 w-full rounded-lg border border-grayline px-3 py-2 outline-none focus:border-ink resize-none"
                />
              </li>
            ))}
          </ol>
        </div>
      )}

      <Celebrate fire={phase === "results" && firstMock} />
      {phase === "results" && result && (
        <div className="page-in">
          {firstMock && (
            <p className="mb-4 font-medium text-accent">Your first marked mock. Well done.</p>
          )}
          <CrewSays
            name="rook"
            pose={moodFor(result.score, result.max_score).pose}
            line={crewLine("rook", moodFor(result.score, result.max_score).moment, result.score)}
            className="mb-4"
          />
          <MarkedScore
            score={result.score}
            maxScore={result.max_score}
            predictedGrade={result.predicted_grade}
            predictedGradeNote={result.predicted_grade_note}
            feedback={result.feedback}
          />

          {result.questions && result.questions.length > 0 && (
            <QuestionReceipts
              receipts={result.questions}
              questions={questions}
              scheme={markScheme}
              answers={answers}
              mockTestId={result.mock_test_id}
            />
          )}

          {result.topic_breakdown?.length > 0 && (
            <>
              <h3 className="mt-12 mb-4 text-title font-semibold">Topic breakdown</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {result.topic_breakdown.map((t, i) => {
                  const pct = t.total ? Math.round((t.correct / t.total) * 100) : 0;
                  return (
                    <Reveal key={i} delayMs={Math.min(i, 6) * 60}>
                      <div className="h-full rounded-object border border-grayline p-4">
                        <Progress value={pct} label={t.topic} />
                        <div className="mt-3 flex items-start justify-between gap-4 text-sm">
                          <span className="text-graytext">{t.comment}</span>
                          <span className="shrink-0 tabular-nums text-graymute">
                            {t.correct}/{t.total}
                          </span>
                        </div>
                        {pct < 70 && (
                          <AskRook
                            className="mt-3"
                            message={`I got ${t.correct}/${t.total} on ${t.topic} in my ${subjectName} mock. What am I missing? Explain it simply, then quiz me.`}
                            label={`Ask Rook about ${t.topic}`}
                          />
                        )}
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-10">
            <Button
              variant="secondary"
              onClick={() => {
                setPhase("setup");
                setResult(null);
                setAttemptId(null);
                setFirstMock(false);
              }}
            >
              Take another mock
            </Button>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

/** Rook's reaction: cheer at 70%+, steady from 40%, kind below. Never shames. */
function moodFor(score: number, max: number): { pose: "cheer" | "idle" | "oops"; moment: "cheer" | "steady" | "oops" } {
  const pct = max > 0 ? score / max : 0;
  if (pct >= 0.7) return { pose: "cheer", moment: "cheer" };
  if (pct >= 0.4) return { pose: "idle", moment: "steady" };
  return { pose: "oops", moment: "oops" };
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
}
