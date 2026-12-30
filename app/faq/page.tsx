import Link from "next/link";
import StickyNav from "@/components/landing/StickyNav";
import SiteFooter from "@/components/site/SiteFooter";
import Button from "@/components/ui/Button";
import JsonLd from "@/components/seo/JsonLd";
import { ALL_FAQS, FAQ_GROUPS } from "@/content/faq";
import { absoluteUrl, pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "FAQ: pricing, marking and privacy",
  description:
    "Straight answers about StudyRavenAI: what's free, what Pro costs, how mocks are marked against the mark scheme, which boards and grades it covers, and how your data is kept.",
  path: "/faq",
});

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-");

/** Every question in FAQ_GROUPS, answer first, plus FAQPage structured data with the same words. */
export default function FaqPage() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        "@id": `${absoluteUrl("/faq")}#faq`,
        url: absoluteUrl("/faq"),
        inLanguage: "en",
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        mainEntity: ALL_FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "StudyRavenAI", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "FAQ", item: absoluteUrl("/faq") },
        ],
      },
    ],
  };

  return (
    <main className="bg-paper text-ink">
      <JsonLd data={data} />
      <StickyNav />

      <section className="page-in mx-auto max-w-[1200px] px-5 pb-12 pt-32 md:pb-16 md:pt-40">
        <p className="text-sm font-semibold text-accent">Questions and answers</p>
        <h1 className="mt-4 max-w-[20ch] font-display text-h1 font-semibold">StudyRavenAI, answered.</h1>
        <p className="mt-6 max-w-[60ch] text-lg text-graytext">
          What&apos;s free, what Pro costs, how marking works and how your data is kept. If your question isn&apos;t
          here, <Link href="/contact" className="font-medium text-ink underline underline-offset-4">ask us</Link>.
        </p>
        <nav aria-label="FAQ sections" className="mt-10 flex flex-wrap gap-2">
          {FAQ_GROUPS.map((g) => (
            <a
              key={g.title}
              href={`#${slug(g.title)}`}
              className="press rounded-pill border border-grayline px-4 py-2 text-sm font-medium text-graytext transition-colors hover:border-ink hover:text-ink"
            >
              {g.title}
            </a>
          ))}
        </nav>
      </section>

      <section aria-label="Frequently asked questions" className="border-t border-grayline">
        <div className="mx-auto max-w-[1200px] px-5 py-12 md:py-20">
          {FAQ_GROUPS.map((g, gi) => (
            <div
              key={g.title}
              id={slug(g.title)}
              className={`grid scroll-mt-24 gap-6 md:grid-cols-12 md:gap-10 ${gi > 0 ? "mt-14 border-t border-grayline pt-10" : ""}`}
            >
              <h2 className="text-title font-semibold md:col-span-4">{g.title}</h2>
              <div className="md:col-span-8">
                {g.items.map((f, i) => (
                  <article key={f.id} id={f.id} className={`scroll-mt-24 border-grayline py-5 ${i > 0 ? "border-t" : ""}`}>
                    <h3 className="text-lg font-semibold">{f.q}</h3>
                    <p className="mt-2 max-w-[64ch] text-graytext">{f.a}</p>
                    {f.link && (
                      <Link href={f.link.href} className="mt-2 inline-block text-sm font-semibold text-accent underline-offset-4 hover:underline">
                        {f.link.label}
                      </Link>
                    )}
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-paper-2">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 py-16 md:flex-row md:items-center md:justify-between md:py-20">
          <div>
            <h2 className="font-display text-h2 font-semibold">Try it on your next paper.</h2>
            <p className="mt-3 text-graytext">Free plan, no card needed.</p>
          </div>
          <Button href="/signup" size="lg">
            Start free
          </Button>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
