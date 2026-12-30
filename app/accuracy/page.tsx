import Link from "next/link";
import { notFound } from "next/navigation";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";
import { supabaseAdmin } from "@/lib/supabase-server";
import { DEFAULT_BAR, pct } from "@/lib/accuracy/metrics";

export const revalidate = 600;
export const metadata = pageMeta({
  title: "Marking accuracy",
  description: "How closely StudyRavenAI's AI marking agrees with teachers marking the same answers blind. Real, measured numbers only.",
  path: "/accuracy",
});

interface Run {
  id: string;
  subject_key: string;
  subject_label: string;
  scripts: number;
  answers: number;
  question_exact: number;
  question_within_1: number;
  total_mae: number;
  grade_within_1: number | null;
  teacher_agreement_within_1: number | null;
  passed: boolean;
  method: string;
  created_at: string;
}

async function latestPublished(): Promise<Run[]> {
  try {
    const { data, error } = await supabaseAdmin()
      .from("accuracy_runs")
      .select("id, subject_key, subject_label, scripts, answers, question_exact, question_within_1, total_mae, grade_within_1, teacher_agreement_within_1, passed, method, created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) return [];
    const seen = new Set<string>();
    return ((data ?? []) as Run[]).filter((r) => (seen.has(r.subject_key) ? false : (seen.add(r.subject_key), true)));
  } catch {
    return [];
  }
}

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default async function AccuracyPage() {
  if (!flag("FLAG_ACCURACY_PAGE")) notFound();
  const runs = await latestPublished();

  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="border-b border-grayline">
        <div className="mx-auto flex h-16 max-w-[960px] items-center px-5">
          <Link href="/" className="text-[18px] font-semibold tracking-tight">
            StudyRaven<span className="text-graymute">AI</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[960px] px-5 py-12 md:py-20">
        <p className="text-sm font-semibold text-accent">Marking accuracy</p>
        <h1 className="mt-3 max-w-[20ch] font-display text-h1 font-semibold">How often does our AI agree with a teacher?</h1>
        <p className="mt-5 max-w-[64ch] text-lg text-graytext">
          Teachers mark real, anonymised answers without seeing the AI&apos;s mark. The AI marks the same answers. These are
          the results, measured, not estimated. A subject shows predicted grades only once it passes the bar below.
        </p>

        <div className="mt-10 rounded-object border border-grayline bg-paper-2 p-6">
          <h2 className="font-semibold">The bar a subject must pass</h2>
          <ul className="mt-3 grid gap-2 text-sm text-graytext sm:grid-cols-3">
            <li>At least {DEFAULT_BAR.minScripts} fully marked scripts</li>
            <li>{pct(DEFAULT_BAR.questionWithin1)} of question marks within 1 mark of the teacher</li>
            <li>{pct(DEFAULT_BAR.gradeWithin1)} of grades within one grade of the teacher&apos;s</li>
          </ul>
        </div>

        {runs.length === 0 ? (
          <div className="mt-12 rounded-object border border-grayline p-8">
            <h2 className="text-title font-semibold">Nothing published yet.</h2>
            <p className="mt-2 max-w-[60ch] text-graytext">
              We publish a subject only after teachers have marked enough real answers. Until then, predicted grades stay
              switched off for it.
            </p>
          </div>
        ) : (
          <div className="mt-12 space-y-6">
            {runs.map((r) => (
              <section key={r.id} aria-labelledby={`run-${r.id}`} className="rounded-object border border-grayline p-6 md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 id={`run-${r.id}`} className="text-title font-semibold">
                      {r.subject_label}
                    </h2>
                    <p className="mt-1 text-sm text-graytext">
                      Measured {date(r.created_at)} from {r.scripts} fully marked scripts
                    </p>
                  </div>
                  <span
                    className={
                      r.passed
                        ? "rounded-pill bg-accent px-3 py-1 text-sm font-semibold text-on-accent"
                        : "rounded-pill border border-control-line px-3 py-1 text-sm font-semibold text-graytext"
                    }
                  >
                    {r.passed ? "Passes the bar" : "Below the bar"}
                  </span>
                </div>
                <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-object border border-grayline bg-grayline md:grid-cols-3">
                  {[
                    { label: "Question marks within 1 mark", value: pct(r.question_within_1) },
                    { label: "Question marks exactly the same", value: pct(r.question_exact) },
                    { label: "Average gap in a script's total", value: `${Number(r.total_mae).toFixed(1)} marks` },
                    { label: "Grades within one grade", value: r.grade_within_1 === null ? "Not measured" : pct(r.grade_within_1) },
                    {
                      label: "Two teachers agree within 1 mark",
                      value: r.teacher_agreement_within_1 === null ? "Not measured" : pct(r.teacher_agreement_within_1),
                    },
                    { label: "Answers compared", value: r.answers.toLocaleString("en-IN") },
                  ].map((s) => (
                    <div key={s.label} className="bg-paper p-4">
                      <dt className="text-sm text-graytext">{s.label}</dt>
                      <dd className="mt-1 font-display text-h3 font-semibold tabular-nums">{s.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-sm text-graytext">{r.method}</p>
              </section>
            ))}
          </div>
        )}

        <section aria-labelledby="limits" className="mt-14">
          <h2 id="limits" className="text-title font-semibold">
            What these numbers don&apos;t tell you
          </h2>
          <ul className="mt-3 max-w-[68ch] list-disc space-y-2 pl-5 text-graytext">
            <li>They come from papers our team wrote in the board&apos;s style, not from official exams.</li>
            <li>Grades use our own estimated boundaries. Real boundaries change every series.</li>
            <li>&ldquo;Two teachers agree&rdquo; shows how much experienced markers differ too. No marker, human or AI, is perfect.</li>
            <li>This is practice marking. Your real exams are marked by the exam board, and StudyRavenAI isn&apos;t affiliated with any board.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
