"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Check, FileText, Flag, ImagePlus, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import CountUp from "@/components/ui/CountUp";
import { supabaseBrowser } from "@/lib/supabase";
import { MAX_MARKS, MAX_PHOTOS, MAX_SCHEME_PHOTOS } from "@/lib/snap";
import { cn } from "@/lib/utils";

type Read = { question: string; answer: string; scheme: string; marks: number | null; unclear: string[] };
type Result = {
  mark: { marks: number; max: number; hit: string[]; missed: string[]; why: string; cached: boolean };
  scheme: string;
  aiScheme: boolean;
  addedToWinBack: number;
};

const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-4 py-3 text-ink outline-none transition-colors focus:border-accent";

/** Shrinks a photo in the browser (longest side 1600px, JPEG) before it's sent. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

function PhotoPicker({ label, hint, photos, max, onChange, capture }: { label: string; hint: string; photos: string[]; max: number; onChange: (p: string[]) => void; capture?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  async function add(files: FileList | null) {
    setError(null);
    if (!files?.length) return;
    try {
      const next = [...photos];
      for (const f of Array.from(files).slice(0, max - photos.length)) next.push(await shrink(f));
      onChange(next);
    } catch {
      setError("That photo couldn't be opened. Use a JPG or PNG.");
    }
    if (input.current) input.current.value = "";
  }
  return (
    <div>
      <div className="text-sm font-medium">{label}</div>
      <p className="text-xs text-graymute">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <div key={i} className="pop-in relative h-28 w-24 overflow-hidden rounded-input border border-grayline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p} alt={`${label} photo ${i + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(photos.filter((_, j) => j !== i))}
              className="press absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-pill bg-ink/70 text-paper"
              aria-label={`Remove ${label.toLowerCase()} photo ${i + 1}`}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
        {photos.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="press lift flex h-28 w-24 flex-col items-center justify-center gap-1 rounded-input border-[1.5px] border-dashed border-control-line text-sm text-graytext hover:bg-paper-2"
          >
            {capture ? <Camera className="h-5 w-5 text-accent" aria-hidden /> : <ImagePlus className="h-5 w-5 text-accent" aria-hidden />}
            {photos.length ? "Add" : capture ? "Take photo" : "Add photo"}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        capture={capture ? "environment" : undefined}
        multiple={max > 1}
        className="sr-only"
        aria-label={label}
        onChange={(e) => add(e.target.files)}
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Snap and mark: photograph a question and your handwritten answer, check
 * what we read, then see every mark won and lost. Lost marks go straight
 * into Win back.
 */
export default function SnapPage() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [schemePhotos, setSchemePhotos] = useState<string[]>([]);
  const [read, setRead] = useState<Read | null>(null);
  const [marks, setMarks] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState<"read" | "mark" | "flag" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flagged, setFlagged] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/snap")
      .then((r) => r.json())
      .then((d) => setEnabled(Boolean(d.enabled)))
      .catch(() => setEnabled(false));
    const sb = supabaseBrowser();
    sb.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await sb.from("subjects").select("id, name").eq("user_id", user.id);
      const list = (data ?? []) as { id: string; name: string }[];
      setSubjects(list);
      setSubjectId((cur) => cur || list[0]?.id || "");
    });
  }, []);

  const subject = subjects.find((s) => s.id === subjectId);
  const scrollTop = () => top.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  async function readPhotos() {
    setBusy("read");
    setError(null);
    const r = await fetch("/api/snap/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photos, schemePhotos }) });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setError(data.error ?? "Couldn't read the photo. Try again.");
    setRead(data.read);
    setMarks(data.read.marks ? String(data.read.marks) : "");
    scrollTop();
  }

  async function mark() {
    if (!read) return;
    setBusy("mark");
    setError(null);
    const r = await fetch("/api/snap/mark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: subject?.name ?? "General", subjectId: subject?.id ?? null, question: read.question, answer: read.answer, scheme: read.scheme, maxMarks: Number(marks) }),
    });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setError(data.error ?? "Couldn't mark it. Try again.");
    setResult(data);
    scrollTop();
  }

  async function flag() {
    if (!read || !result) return;
    setBusy("flag");
    const r = await fetch("/api/marks/flag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: read.question, scheme: result.scheme, answer: read.answer, marks: result.mark.marks, max: result.mark.max, note: "Snap and mark" }),
    });
    setBusy(null);
    if (r.ok) setFlagged(true);
  }

  function again() {
    setPhotos([]);
    setSchemePhotos([]);
    setRead(null);
    setResult(null);
    setError(null);
    setFlagged(false);
    setMarks("");
    scrollTop();
  }

  const step = result ? 3 : read ? 2 : 1;

  return (
    <AppLayout title="Snap and mark">
      <div ref={top} className="scroll-mt-24">
        <p className="max-w-[62ch] text-graytext">
          Photograph a question and your handwritten answer. Check what we read, then see every mark you won and lost. Lost marks go straight into Win back.
        </p>
        <ol className="mt-6 flex flex-wrap gap-2 text-sm" aria-label="Steps">
          {["Snap", "Check", "Marked"].map((s, i) => (
            <li
              key={s}
              aria-current={step === i + 1 ? "step" : undefined}
              className={cn("rounded-pill border px-3 py-1 font-medium", step === i + 1 ? "border-accent bg-accent text-on-accent" : step > i + 1 ? "border-accent/40 text-accent" : "border-grayline text-graymute")}
            >
              {step > i + 1 && <Check className="-mt-0.5 mr-1 inline h-3.5 w-3.5" aria-hidden />}
              {i + 1}. {s}
            </li>
          ))}
        </ol>
      </div>

      {enabled === false && (
        <p className="mt-6 rounded-object border border-grayline bg-paper-2 p-4 text-sm text-graytext">
          Snap and mark isn&apos;t switched on yet. It&apos;s coming soon.
        </p>
      )}

      {enabled && step === 1 && (
        <section className="rise-in mt-6 max-w-2xl rounded-object border border-grayline bg-paper p-5" aria-labelledby="snap-title">
          <h2 id="snap-title" className="text-title font-semibold">
            Snap your answer
          </h2>
          {subjects.length > 0 && (
            <label className="mt-4 block text-sm font-medium">
              Subject
              <select className={INPUT} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="mt-5 space-y-5">
            <PhotoPicker label="Question and answer" hint="The question and your working on one page, or up to 3 photos." photos={photos} max={MAX_PHOTOS} onChange={setPhotos} capture />
            <PhotoPicker
              label="Official mark scheme (optional)"
              hint="Add it for exact marking. Without it, our AI writes a scheme first and says so."
              photos={schemePhotos}
              max={MAX_SCHEME_PHOTOS}
              onChange={setSchemePhotos}
            />
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs text-graytext">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
            Photos are read and then thrown away: we never store them, and they only go to AI providers that don&apos;t keep or train on them. Cover your name before you snap.
          </p>
          {error && (
            <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-5">
            <Button onClick={readPhotos} loading={busy === "read"} disabledReason={photos.length ? undefined : "Add a photo of your answer first."}>
              <Sparkles className="h-4 w-4" aria-hidden /> Read my answer
            </Button>
          </div>
        </section>
      )}

      {enabled && step === 2 && read && (
        <section className="rise-in mt-6 max-w-2xl rounded-object border border-grayline bg-paper p-5" aria-labelledby="check-title">
          <h2 id="check-title" className="text-title font-semibold">
            Check what we read
          </h2>
          <p className="mt-1 text-sm text-graytext">Fix anything we misread before marking. Don&apos;t improve your answer: you&apos;re marked on what you wrote.</p>
          {read.unclear.length > 0 && (
            <p className="mt-3 rounded-input bg-study-tint p-3 text-sm">
              We couldn&apos;t read {read.unclear.length === 1 ? "one bit" : `${read.unclear.length} bits`}, shown as <strong>[?]</strong>. Fill them in from your page.
            </p>
          )}
          <label className="mt-4 block text-sm font-medium">
            Question
            <textarea className={cn(INPUT, "min-h-[96px]")} value={read.question} onChange={(e) => setRead({ ...read, question: e.target.value })} />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Your answer
            <textarea className={cn(INPUT, "min-h-[140px] font-mono text-sm")} value={read.answer} onChange={(e) => setRead({ ...read, answer: e.target.value })} />
          </label>
          {read.scheme && (
            <label className="mt-4 block text-sm font-medium">
              Mark scheme (from your photo)
              <textarea className={cn(INPUT, "min-h-[96px] text-sm")} value={read.scheme} onChange={(e) => setRead({ ...read, scheme: e.target.value })} />
            </label>
          )}
          <label className="mt-4 block w-40 text-sm font-medium">
            Total marks
            <input className={INPUT} inputMode="numeric" value={marks} onChange={(e) => setMarks(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder={`1–${MAX_MARKS}`} />
          </label>
          {error && (
            <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={mark} loading={busy === "mark"}>
              <FileText className="h-4 w-4" aria-hidden /> Mark it
            </Button>
            <Button variant="quiet" onClick={again}>
              Start again
            </Button>
          </div>
        </section>
      )}

      {enabled && step === 3 && result && (
        <section className="rise-in mt-6 max-w-2xl" aria-labelledby="result-title">
          <div className="rounded-object border border-grayline bg-paper p-6">
            <h2 id="result-title" className="text-sm font-medium text-graytext">
              {subject?.name ?? "Your answer"}
            </h2>
            <p className="mt-1 font-display text-hero font-semibold leading-none tabular-nums">
              <CountUp value={result.mark.marks} />
              <span className="text-graymute">/{result.mark.max}</span>
            </p>
            {result.mark.why && <p className="mt-3 text-graytext">{result.mark.why}</p>}
            <p className="mt-3 text-xs text-graymute">
              {result.aiScheme
                ? "Marked against a mark scheme our AI wrote, because no official scheme was given. Treat it as an estimate; add the official scheme for exact marking."
                : "Marked against the mark scheme from your photo."}{" "}
              Same answer, same mark: marking it again gives the same result.
            </p>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-object border border-grayline bg-paper p-5">
              <h3 className="font-semibold">Marks you got</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {result.mark.hit.length ? (
                  result.mark.hit.map((h, i) => (
                    <li key={i} className="rise-in flex gap-2" style={{ "--delay": `${i * 60}ms` } as React.CSSProperties}>
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden /> {h}
                    </li>
                  ))
                ) : (
                  <li className="text-graytext">None this time.</li>
                )}
              </ul>
            </div>
            <div className="rounded-object border border-grayline bg-paper p-5">
              <h3 className="font-semibold">Marks you missed</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {result.mark.missed.length ? (
                  result.mark.missed.map((m, i) => (
                    <li key={i} className="rise-in flex gap-2" style={{ "--delay": `${i * 60}ms` } as React.CSSProperties}>
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden /> {m}
                    </li>
                  ))
                ) : (
                  <li className="text-graytext">Full marks.</li>
                )}
              </ul>
            </div>
          </div>

          {result.addedToWinBack > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-object bg-study-tint p-4">
              <p className="font-medium">
                {result.addedToWinBack} {result.addedToWinBack === 1 ? "mark" : "marks"} added to Win back. Try this question again tomorrow.
              </p>
              <Button href="/fix" variant="secondary">
                Open Win back
              </Button>
            </div>
          )}

          <details className="mt-4 rounded-object border border-grayline p-4 text-sm">
            <summary className="cursor-pointer font-semibold">The mark scheme used</summary>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-graytext">{result.scheme}</pre>
          </details>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button onClick={again}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Snap another
            </Button>
            <Button variant="quiet" onClick={flag} loading={busy === "flag"} disabledReason={flagged ? "Thanks: a person will check this mark." : undefined}>
              <Flag className="h-4 w-4" aria-hidden /> Flag this mark
            </Button>
          </div>
          <p className="mt-4 text-sm text-graytext">
            <Link href="/stats" className="font-semibold text-accent underline-offset-4 hover:underline">
              See your progress
            </Link>
          </p>
        </section>
      )}
    </AppLayout>
  );
}
