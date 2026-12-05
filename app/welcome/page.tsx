import type { Metadata } from "next";
import StickyNav from "@/components/landing/StickyNav";
import SiteFooter from "@/components/site/SiteFooter";
import WelcomeWatch from "@/components/welcome/WelcomeWatch";

export const metadata: Metadata = {
  title: "Welcome film — StudyRavenAI",
  description: "A nine-second welcome to StudyRavenAI: an answer marked tick by tick against the mark scheme.",
  alternates: { canonical: "/welcome" },
};

/** The welcome film on its own page, so anyone can watch (or rewatch) it any time. */
export default function WelcomePage() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-paper text-ink">
      <StickyNav />
      <section className="page-in mx-auto max-w-[960px] px-5 pb-20 pt-28 md:pt-36">
        <span aria-hidden className="rule-grow mb-5" />
        <h1 className="text-h3 font-semibold md:text-h2">The welcome film</h1>
        <p className="mt-3 max-w-[56ch] text-lg text-graytext">
          Nine seconds on what StudyRavenAI does: an answer marked tick by tick against the mark scheme.
        </p>
        <div className="mt-10">
          <WelcomeWatch />
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
