import { notFound } from "next/navigation";
import { devPagesEnabled } from "@/lib/dev";
import Mark, { Logo, type MarkOption } from "@/components/brand/Mark";

export const dynamic = "force-dynamic";
export const metadata = { title: "Brand (dev)", robots: { index: false } };

const OPTIONS: { key: MarkOption; name: string; idea: string }[] = [
  { key: "beak", name: "A · Beak tick", idea: "An examiner's tick whose long arm sharpens into a raven's beak, with an eye just behind it. The simplest; reads as a tick first, a bird second." },
  { key: "perch", name: "B · Perched raven", idea: "A round head on the tick's long arm, beak forward, the short arm as the tail. Reads as a bird first; the friendliest, and easiest to turn into Rook." },
  { key: "stamp", name: "C · Examiner's stamp", idea: "The beak tick inside a stamp ring that it breaks out of at the top. Most like a seal of approval; busier at small sizes." },
];

const SIZES = [16, 24, 32, 48];

export default function BrandPage() {
  if (!devPagesEnabled()) notFound();
  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-[1200px] px-5 py-12">
        <h1 className="text-h2 font-semibold">Brand mark: pick one</h1>
        <p className="mt-2 max-w-[68ch] text-graytext">
          Three options for the StudyRaven mark, each a raven made from one tick stroke. Single colour, two weights. The
          one you pick becomes the favicon, the app icon, the header logo and the shape of Rook, the lead Ink Crew
          character.
        </p>

        <div className="mt-10 space-y-10">
          {OPTIONS.map((o) => (
            <section key={o.key} aria-labelledby={`opt-${o.key}`} className="rounded-object border border-grayline p-6 md:p-8">
              <h2 id={`opt-${o.key}`} className="text-title font-semibold">
                {o.name}
              </h2>
              <p className="mt-1 max-w-[70ch] text-sm text-graytext">{o.idea}</p>

              <div className="mt-6 grid gap-6 md:grid-cols-[auto_auto_1fr]">
                <div className="flex items-end gap-6">
                  <figure className="text-center">
                    <Mark option={o.key} weight="regular" size={112} title={`${o.name}, regular`} />
                    <figcaption className="mt-2 text-xs text-graymute">Regular</figcaption>
                  </figure>
                  <figure className="text-center">
                    <Mark option={o.key} weight="bold" size={112} title={`${o.name}, bold`} />
                    <figcaption className="mt-2 text-xs text-graymute">Bold</figcaption>
                  </figure>
                </div>
                <div className="flex items-end gap-4">
                  <div className="grid h-[112px] w-[112px] place-items-center rounded-object bg-ink text-paper" title="App icon">
                    <Mark option={o.key} weight="bold" size={76} />
                  </div>
                  <div className="grid h-[112px] w-[112px] place-items-center rounded-object bg-accent text-on-accent" title="App icon, blue">
                    <Mark option={o.key} weight="bold" size={76} />
                  </div>
                </div>
                <div className="flex flex-col justify-end gap-4">
                  <div className="flex items-end gap-4" aria-label="Small sizes">
                    {SIZES.map((s) => (
                      <span key={s} className="flex flex-col items-center gap-1">
                        <Mark option={o.key} weight={s < 32 ? "bold" : "regular"} size={s} />
                        <span className="text-[11px] text-graymute">{s}px</span>
                      </span>
                    ))}
                    <span className="flex flex-col items-center gap-1">
                      <span className="grid h-4 w-4 place-items-center rounded-[2px] bg-ink text-paper">
                        <Mark option={o.key} weight="bold" size={14} />
                      </span>
                      <span className="text-[11px] text-graymute">favicon</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-6 border-t border-grayline pt-4">
                    <Logo option={o.key} size={26} className="text-[19px]" />
                    <span className="rounded-input bg-inverse px-3 py-2 text-on-inverse">
                      <Logo option={o.key} size={26} className="text-[19px]" />
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 aspect-[1200/630] w-full max-w-[600px] overflow-hidden rounded-object border border-grayline bg-paper p-8" aria-label="Share card preview">
                <div className="flex h-full flex-col justify-between">
                  <Logo option={o.key} size={30} className="text-[22px]" />
                  <div>
                    <p className="font-display text-[34px] font-semibold leading-tight">The paper that marks itself.</p>
                    <p className="mt-2 text-sm text-graytext">Marked mocks for IGCSE and IB, against the mark scheme.</p>
                  </div>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
