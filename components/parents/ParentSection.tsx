"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type Status = "invited" | "active" | "declined" | "stopped";
interface ParentLink {
  id: string;
  parent_email: string;
  parent_name: string | null;
  status: Status;
  invited_at: string;
}

const LABEL: Record<Status, string> = {
  invited: "Waiting for them to agree",
  active: "Gets your weekly summary",
  declined: "Said no thanks",
  stopped: "Stopped the summaries",
};

const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-4 py-3 text-ink outline-none transition-colors focus:border-accent";

/** Settings › Parent or guardian: invite, see status, resend, remove. */
export default function ParentSection() {
  const [links, setLinks] = useState<ParentLink[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/parents")
      .then(async (r) => {
        if (r.status === 503) return setUnavailable(true);
        const d = await r.json();
        setLinks(d.links ?? []);
      })
      .catch(() => setUnavailable(true));
  }, []);

  async function invite(target: { email: string; name?: string }, id?: string) {
    setBusy(id ?? "new");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/parents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(target),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Couldn't send the invite.");
      setLinks((prev) => [...(prev ?? []).filter((l) => l.id !== d.link.id), d.link]);
      setNotice(`Invite sent to ${d.link.parent_email}. Nothing is shared until they agree.`);
      if (!id) {
        setEmail("");
        setName("");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove(link: ParentLink) {
    if (!window.confirm(`Stop sharing with ${link.parent_email}? We'll delete their email address.`)) return;
    setBusy(link.id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/parents?id=${link.id}`, { method: "DELETE" });
    setBusy(null);
    if (!res.ok) return setError("Couldn't remove it. Try again.");
    setLinks((prev) => (prev ?? []).filter((l) => l.id !== link.id));
    setNotice(`Removed ${link.parent_email}.`);
  }

  if (unavailable) {
    return <p className="text-sm text-graytext">Parent summaries are coming soon.</p>;
  }

  const canAdd = (links?.length ?? 0) < 2;

  return (
    <div>
      {links && links.length > 0 && (
        <ul className="mb-6 divide-y divide-grayline rounded-object border border-grayline">
          {links.map((l) => {
            const resendable = l.status === "invited" && Date.now() - new Date(l.invited_at).getTime() > 3 * 86_400_000;
            return (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="break-all font-medium">{l.parent_name ? `${l.parent_name} · ${l.parent_email}` : l.parent_email}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm text-graytext">
                    <span
                      aria-hidden
                      className={cn("h-2 w-2 rounded-pill", l.status === "active" ? "bg-accent" : "bg-grayline")}
                    />
                    {LABEL[l.status]}
                  </p>
                </div>
                <div className="flex gap-2">
                  {resendable && (
                    <Button variant="quiet" onClick={() => invite({ email: l.parent_email }, l.id)} loading={busy === l.id}>
                      Resend
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => remove(l)} loading={busy === l.id && !resendable}>
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canAdd ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            invite({ email, name });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-graytext">Their email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
                className={INPUT}
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-graytext">Their name (optional)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" className={INPUT} />
            </label>
          </div>
          <div className="mt-5">
            <Button type="submit" loading={busy === "new"}>
              Send invite
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-graytext">You&apos;ve linked two people, the most allowed. Remove one to add someone else.</p>
      )}

      {notice && (
        <p role="status" className="mt-4 text-sm font-medium text-graytext">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
