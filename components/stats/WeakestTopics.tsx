"use client";

import { useEffect, useState } from "react";
import { Loader2, TrendingDown } from "lucide-react";
import ExplainerVideos from "@/components/shared/ExplainerVideos";
import AskRook from "@/components/sidekick/AskRook";
import { cleanWeakest, readSavedWeakest, saveWeakest, type Weak } from "@/lib/weakest";

export default function WeakestTopics() {
  const [items, setItems] = useState<Weak[]>([]);
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Shows the last analysis at once; the server only asks the AI again
    // when a mock has been added since.
    const saved = readSavedWeakest();
    if (saved) {
      setItems(saved.weakest);
      setLoading(false);
    }
    fetch(`/api/stats/weakest${saved ? `?have=${encodeURIComponent(saved.fp)}` : ""}`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) {
          if (!saved) setError(d?.error ?? "We couldn't analyse your mocks just now. Try again later.");
          return;
        }
        setVideos(Boolean(d?.videos));
        if (d?.same) return;
        const weakest = cleanWeakest(d);
        setItems(weakest);
        if (typeof d?.fp === "string") saveWeakest(d.fp, weakest);
      })
      .catch(() => {
        if (!saved) setError("We couldn't analyse your mocks just now. Try again later.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="rounded-xl border border-grayline p-5">
      <div className="flex items-center gap-2 font-semibold mb-3">
        <TrendingDown className="w-4 h-4" />
        Weakest topics
      </div>
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-graymute" aria-label="Loading" />
      ) : error ? (
        <div className="text-sm text-graytext">{error}</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-graymute">Take a few mocks to see analysis.</div>
      ) : (
        <ul className="space-y-3">
          {items.map((t, i) => (
            <li key={i}>
              <div className="font-medium">{t.topic}</div>
              <div className="text-sm text-graytext">{t.reason}</div>
              <div className="text-sm text-ink mt-1">{t.fix}</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                <AskRook message={`Help me with ${t.topic}: explain the key ideas simply, then quiz me.`} label="Ask Rook to help" />
                {videos && <ExplainerVideos topic={t.topic} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
