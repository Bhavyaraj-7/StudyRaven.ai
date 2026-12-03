"use client";

import { useEffect, useState } from "react";
import { Check, Download, Share2 } from "lucide-react";
import Button from "@/components/ui/Button";
import Segmented from "@/components/ui/Segmented";
import Switch from "@/components/ui/Switch";
import { SITE } from "@/lib/site";
import { shareText, shareUrl, type CardNumbers } from "@/lib/share-card";

/**
 * Share your progress: a card of your own real numbers for WhatsApp or
 * Instagram Stories. No name unless you switch it on; the link is tagged
 * so sign-ups it brings show in the admin's marketing page.
 */
export default function ShareProgress() {
  const [numbers, setNumbers] = useState<CardNumbers | null>(null);
  const [has, setHas] = useState<boolean | null>(null);
  const [format, setFormat] = useState("square");
  const [withName, setWithName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/share/card?as=json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setNumbers(d?.numbers ?? null);
        setHas(Boolean(d?.headline));
      })
      .catch(() => setHas(false));
  }, []);

  if (has === null) return null;
  const src = `/api/share/card?format=${format}&name=${withName ? 1 : 0}`;
  const link = shareUrl(SITE.url);

  async function share() {
    setBusy(true);
    setNote(null);
    const text = numbers ? shareText(numbers) : "";
    try {
      const blob = await (await fetch(src, { cache: "no-store" })).blob();
      const file = new File([blob], "studyravenai-progress.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text} ${link}` });
      } else {
        await navigator.clipboard.writeText(`${text} ${link}`);
        setNote("Copied the message and link. Download the card and paste both into your story or chat.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Sharing didn't work here. Download the card instead.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-object border border-grayline bg-paper p-5" aria-labelledby="share-title">
      <h2 id="share-title" className="text-title font-semibold">
        Share your progress
      </h2>
      {!has ? (
        <p className="mt-2 text-sm text-graytext">Win back your first marks, or take a mock, and your card appears here.</p>
      ) : (
        <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,280px)_1fr]">
          <div className="min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={src}
              src={src}
              alt="Your progress card"
              className="fade-in w-full rounded-object border border-grayline shadow-card"
              style={{ aspectRatio: format === "story" ? "9 / 16" : "1 / 1" }}
            />
          </div>
          <div className="min-w-0 space-y-4">
            <Segmented
              label="Card shape"
              options={[
                { value: "square", label: "Square (chats)" },
                { value: "story", label: "Story" },
              ]}
              value={format}
              onChange={setFormat}
            />
            <Switch checked={withName} onChange={setWithName} label="Show my first name" description="Off by default. The card never shows your school, scores or answers." />
            <div className="flex flex-wrap gap-3">
              <Button onClick={share} loading={busy}>
                <Share2 className="h-4 w-4" aria-hidden /> Share
              </Button>
              <a
                href={src}
                download="studyravenai-progress.png"
                className="press inline-flex h-11 items-center gap-2 rounded-pill border-[1.5px] border-control-line px-5 text-[15px] font-semibold text-ink hover:bg-paper-2"
              >
                <Download className="h-4 w-4" aria-hidden /> Download
              </a>
            </div>
            {note && (
              <p aria-live="polite" className="flex items-start gap-2 text-sm text-graytext">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden /> {note}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
