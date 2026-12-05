"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { DELETE_CONFIRMATION, exportFilename } from "@/lib/account-data";
import { SITE } from "@/lib/site";

const ROW = "flex min-h-[56px] flex-wrap items-center justify-between gap-4 px-5 py-3";

/** Settings › Privacy: download everything, correct something, or delete the account (§1.2). */
export default function DataControls() {
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function download() {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't prepare your data. Try again.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = exportFilename();
      a.click();
      URL.revokeObjectURL(url);
      setDone("Downloaded. It's a JSON file with everything we hold about you.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDownloading(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: typed.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't delete your account. Try again.");
      await supabaseBrowser().auth.signOut();
      router.push("/?account=deleted");
    } catch (e) {
      setError((e as Error).message);
      setDeleting(false);
    }
  }

  return (
    <div>
      <ul className="divide-y divide-grayline rounded-object border border-grayline">
        <li className={ROW}>
          <span>
            <span className="block text-sm font-medium">Download my data</span>
            <span className="text-sm text-graytext">Everything we hold about you, as one file.</span>
          </span>
          <Button variant="secondary" onClick={download} loading={downloading}>
            Download
          </Button>
        </li>
        <li>
          <a
            href={`mailto:${SITE.contactEmail}?subject=${encodeURIComponent("Data request: correction")}`}
            className={`${ROW} text-sm font-medium transition-colors hover:bg-paper-2`}
          >
            Correct something about me
            <span aria-hidden className="text-graymute">
              →
            </span>
          </a>
        </li>
        <li className={ROW}>
          <span>
            <span className="block text-sm font-medium">Delete my account</span>
            <span className="text-sm text-graytext">Removes your account and everything in it. This can&apos;t be undone.</span>
          </span>
          {!open && (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Delete…
            </Button>
          )}
        </li>
      </ul>

      {open && (
        <div className="rise-in mt-4 rounded-object border border-danger/30 bg-danger/5 p-5">
          <p className="font-semibold text-danger">Delete your account for good?</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-graytext">
            <li>Your mocks, marks, plans, flashcards, notes, uploaded papers and college work are deleted.</li>
            <li>Any parent getting your weekly summary stops getting it.</li>
            <li>If you have Pro, cancel it first in Plan above.</li>
            <li>Download your data first if you want a copy.</li>
          </ul>
          <label className="mt-4 block text-sm">
            <span className="block font-medium text-graytext">Type {DELETE_CONFIRMATION} to confirm</span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="mt-1.5 w-full max-w-[240px] rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2 font-mono text-ink outline-none focus:border-danger"
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={remove} loading={deleting} disabledReason={typed.trim() === DELETE_CONFIRMATION ? undefined : `Type ${DELETE_CONFIRMATION} first`}>
              Delete my account
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setOpen(false);
                setTyped("");
              }}
            >
              Keep my account
            </Button>
          </div>
        </div>
      )}

      {done && (
        <p role="status" className="mt-3 text-sm font-medium text-graytext">
          {done}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      <p className="mt-3 text-sm text-graytext">
        Read the{" "}
        <Link href="/privacy" className="font-medium text-ink underline underline-offset-4">
          privacy policy
        </Link>{" "}
        for what we keep and why.
      </p>
    </div>
  );
}
