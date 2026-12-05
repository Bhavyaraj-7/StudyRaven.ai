"use client";

import { useEffect } from "react";
import Link from "next/link";
import CrewSays from "@/components/crew/CrewSays";
import Button from "@/components/ui/Button";
import { SITE } from "@/lib/site";

/**
 * Something broke while showing a page. Say so plainly, offer a retry, and
 * never show the technical error to the student (it goes to the logs).
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-paper px-5 py-16 text-ink">
      <div className="page-in w-full max-w-md">
        <CrewSays name="rook" pose="oops" line="That page tripped over. Not your fault." size={80} />
        <h1 className="mt-6 text-h3 font-semibold">Something went wrong</h1>
        <p className="mt-2 text-graytext">Your work is saved. Try again, and if it keeps happening, tell us what you were doing.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <Button href="/dashboard" variant="secondary">
            Go to Home
          </Button>
        </div>
        <p className="mt-6 text-sm text-graytext">
          Still stuck?{" "}
          <Link href="/contact" className="font-semibold text-accent underline-offset-4 hover:underline">
            Contact us
          </Link>{" "}
          or email {SITE.contactEmail}
          {error.digest ? ` and mention code ${error.digest}` : ""}.
        </p>
      </div>
    </main>
  );
}
