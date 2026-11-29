import { notFound } from "next/navigation";
import { staffUser } from "@/lib/accuracy/auth";
import FlagQueue from "./FlagQueue";

export const dynamic = "force-dynamic";
export const metadata = { title: "Flagged marks", robots: { index: false } };

// Reviewers check marks that students said look wrong. 404 for everyone else.
export default async function FlagsPage() {
  if (!(await staffUser("reviewer"))) notFound();
  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-[760px] px-5 py-12 md:py-16">
        <h1 className="text-h3 font-semibold">Flagged marks</h1>
        <p className="mt-2 text-graytext">
          Students flagged these as wrong. Read the answer against the scheme and decide: was the mark right, or should it
          have been different? No student names are shown.
        </p>
        <FlagQueue />
      </div>
    </main>
  );
}
