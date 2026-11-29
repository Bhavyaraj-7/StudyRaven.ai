import lines from "../content/crew-lines.json";
import type { CrewName } from "../components/crew/types";

export type Moment = "greet" | "cheer" | "steady" | "oops" | "empty";

/**
 * A line for a character and moment, varied by `seed` (for example the day)
 * so it doesn't repeat. Lines live in content/crew-lines.json: short (12
 * words at most), kind, and never shaming.
 */
export function crewLine(name: CrewName, moment: Moment, seed = 0): string {
  const set = (lines as Record<string, Partial<Record<Moment, string[]>>>)[name];
  const options = set?.[moment] ?? set?.greet ?? [];
  return options.length ? options[Math.abs(Math.floor(seed)) % options.length] : "";
}
