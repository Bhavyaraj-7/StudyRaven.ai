"use client";

/**
 * Last resort, when even the root layout fails: plain HTML with inline
 * styles, because the app's CSS may not have loaded.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "rgb(252 252 250)", color: "rgb(11 11 12)" }}>
        <main style={{ maxWidth: 480, margin: "15vh auto", padding: "0 20px", lineHeight: 1.6 }}>
          <h1 style={{ fontSize: 28 }}>StudyRavenAI hit a problem</h1>
          <p>Your work is saved. Please try again in a moment.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 12, padding: "12px 22px", border: 0, borderRadius: 999, background: "rgb(31 79 216)", color: "white", fontSize: 16, fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
