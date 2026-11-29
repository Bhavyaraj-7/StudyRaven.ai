import { notFound } from "next/navigation";
import { devPagesEnabled } from "@/lib/dev";
import Crew from "@/components/crew/Crew";
import { POSES, type CrewName, type Pose } from "@/components/crew/types";
import CrewSays from "@/components/crew/CrewSays";
import { crewLine } from "@/lib/crew";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ink Crew (dev)", robots: { index: false } };

const CAST: { name: CrewName; who: string; area: string; extra?: Pose }[] = [
  { name: "rook", who: "Rook, the raven from the logo", area: "Study & mocks (lead)", extra: "celebrate-big" },
  { name: "bolt", who: "Bolt, a robot with a pencil antenna", area: "Compete" },
  { name: "sprout", who: "Sprout, a seedling in a pencil-pot", area: "Profile & activities" },
  { name: "quill", who: "Quill, a fountain pen with a scarf", area: "Essays & EC help" },
  { name: "spark", who: "Spark, a folded-paper star", area: "Pitch builder" },
  { name: "nova", who: "Nova, a firefly whose glow grows", area: "Streaks & achievements", extra: "celebrate-big" },
  { name: "wing", who: "Wing, a paper plane", area: "Parents & notifications" },
];

export default function CrewPage() {
  if (!devPagesEnabled()) notFound();
  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-[1280px] px-5 py-12">
        <h1 className="text-h2 font-semibold">The Ink Crew: cast sheet</h1>
        <p className="mt-2 max-w-[68ch] text-graytext">
          Seven original characters, every pose. Drawn in code with one 2.5px ink stroke and flat area colours; they
          breathe and blink only while on screen, and stay still under reduced motion. Switch your system to dark mode
          to check them there too.
        </p>
        <div className="mt-10 space-y-6">
          {CAST.map((c) => (
            <section key={c.name} aria-labelledby={`crew-${c.name}`} className="rounded-object border border-grayline p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`crew-${c.name}`} className="text-title font-semibold">
                  {c.who}
                </h2>
                <span className="text-sm text-graymute">{c.area}</span>
              </div>
              <ul className="mt-4 grid grid-cols-4 gap-4 sm:grid-cols-8">
                {[...POSES, ...(c.extra ? [c.extra] : [])].map((pose) => (
                  <li key={pose} className="flex flex-col items-center gap-1">
                    <Crew name={c.name} pose={pose} size={88} />
                    <span className="text-xs text-graymute">{pose}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-grayline pt-4">
                <CrewSays name={c.name} pose="wave" line={crewLine(c.name, "greet")} size={56} />
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
