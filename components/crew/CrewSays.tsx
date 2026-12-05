import Crew from "./Crew";
import type { CrewName, Pose } from "./types";
import { cn } from "@/lib/utils";

/**
 * A character and what they say. The words are real text in a bubble, so
 * screen readers and translation tools get them; the drawing is hidden.
 * Turned off everywhere by Settings › Show the Ink Crew (html.crew-off).
 */
export default function CrewSays({
  name,
  pose = "idle",
  line,
  size = 72,
  className,
}: {
  name: CrewName;
  pose?: Pose;
  line: string;
  size?: number;
  className?: string;
}) {
  return (
    <div data-crew-says className={cn("flex items-end gap-3", className)}>
      <Crew name={name} pose={pose} size={size} className="shrink-0" />
      {line && (
        <p className="relative mb-3 max-w-[30ch] rounded-object border border-grayline bg-paper px-4 py-2.5 text-sm font-medium text-ink shadow-card">
          {line}
        </p>
      )}
    </div>
  );
}
