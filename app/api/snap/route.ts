import { NextResponse } from "next/server";
import { flag } from "@/lib/flags";
import { DAILY_LIMITS } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Is Snap and mark switched on, and how many photos a day. */
export async function GET() {
  return NextResponse.json({ enabled: flag("FLAG_SNAP_MARK"), limits: DAILY_LIMITS.snap });
}
