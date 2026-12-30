import { FEATURE_GROUPS, type Feature, type FeatureGroup } from "@/content/features";
import { flag } from "@/lib/flags";

/**
 * Whether a feature is switched on for everyone. Snap and mark stays out of
 * public lists (llms.txt, structured data) while FLAG_SNAP_MARK is off; the
 * About page shows it as "Coming soon" instead.
 */
export function isLive(f: Feature): boolean {
  if (f.href === "/snap") return flag("FLAG_SNAP_MARK");
  return true;
}

/** FEATURE_GROUPS with features that aren't live yet removed. */
export function liveFeatureGroups(): FeatureGroup[] {
  return FEATURE_GROUPS.map((g) => ({ ...g, features: g.features.filter(isLive) })).filter((g) => g.features.length > 0);
}
