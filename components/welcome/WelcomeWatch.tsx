"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Play, RotateCcw } from "lucide-react";
import Button from "@/components/ui/Button";
import Stroke from "@/components/ui/Stroke";
import { supabaseBrowser } from "@/lib/supabase";
import { reduceMotion } from "@/lib/motion";
import type { WelcomeProps } from "./shared";

const WelcomePlayer = dynamic(() => import("./WelcomePlayer"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-paper-2" />,
});

/**
 * /welcome: the film on a page of its own. Signed-in students see their own
 * name and subjects in it. It autoplays unless motion is reduced; then it
 * waits for a tap on Play (the student's own choice), and Remotion isn't
 * downloaded until they do.
 */
export default function WelcomeWatch() {
  const [props, setProps] = useState<WelcomeProps>({ name: "", subjects: [] });
  const [signedIn, setSignedIn] = useState(false);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    if (!reduceMotion()) setPlaying(true);
    const sb = supabaseBrowser();
    sb.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        if (!user) return;
        setSignedIn(true);
        const [{ data: profile }, { data: rows }] = await Promise.all([
          sb.from("profiles").select("name").eq("id", user.id).maybeSingle(),
          sb.from("subjects").select("name").eq("user_id", user.id),
        ]);
        setProps({ name: profile?.name ?? "", subjects: (rows ?? []).map((r) => r.name as string) });
        // Restart so the film uses their name from the first frame.
        setRun((r) => r + 1);
      })
      .catch(() => {});
  }, []);

  const onEnded = useCallback(() => setEnded(true), []);

  function play() {
    setEnded(false);
    setPlaying(true);
    setRun((r) => r + 1);
  }

  return (
    <div className="grid items-center gap-10 md:grid-cols-[minmax(0,560px)_1fr]">
      <div className="relative aspect-square w-full overflow-hidden rounded-object border border-grayline bg-paper shadow-float">
        {playing ? (
          <WelcomePlayer key={run} {...props} onEnded={onEnded} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
            <span className="text-accent">
              <Stroke variant="tick" width={44} />
            </span>
            <p className="font-display text-h3 font-semibold">Welcome.</p>
            <Button onClick={play} size="lg">
              <Play className="h-4 w-4" aria-hidden /> Play the film
            </Button>
            <p className="text-sm text-graymute">Your device asks for less motion, so it waits for you.</p>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p aria-live="polite" className="text-sm text-graymute">
          {playing ? (ended ? "That's the film." : "Playing: nine seconds, no sound.") : "Paused until you press Play."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {playing && (
            <Button onClick={play} variant="secondary">
              <RotateCcw className="h-4 w-4" aria-hidden /> Watch again
            </Button>
          )}
          <Button href={signedIn ? "/mocks" : "/signup"}>{signedIn ? "Take your first mock" : "Start free"}</Button>
        </div>
        <p className="mt-6 max-w-[40ch] text-sm text-graytext">
          New students see it once, right after they set up their subjects. You can also replay it from Settings › Motion.
        </p>
      </div>
    </div>
  );
}
