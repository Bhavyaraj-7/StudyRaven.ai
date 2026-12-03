import type { Metadata } from "next";
import Link from "next/link";
import CrewSays from "@/components/crew/CrewSays";
import Button from "@/components/ui/Button";

export const metadata: Metadata = { title: "Page not found — StudyRavenAI", robots: { index: false, follow: false } };

/** A link that goes nowhere: say so and point somewhere useful. */
export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-paper px-5 py-16 text-ink">
      <div className="page-in w-full max-w-md">
        <CrewSays name="rook" pose="think" line="I looked everywhere. This page isn't here." size={80} />
        <h1 className="mt-6 text-h3 font-semibold">Page not found</h1>
        <p className="mt-2 text-graytext">The link may be old or mistyped.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button href="/dashboard">Go to Home</Button>
          <Button href="/" variant="secondary">
            StudyRavenAI homepage
          </Button>
        </div>
        <p className="mt-6 text-sm text-graytext">
          Looking for a feature?{" "}
          <Link href="/about" className="font-semibold text-accent underline-offset-4 hover:underline">
            See everything StudyRavenAI does
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
