import Image from "next/image";
import { notFound } from "next/navigation";
import { devPagesEnabled } from "@/lib/dev";
import LogoMark from "@/components/brand/LogoMark";

export const dynamic = "force-dynamic";
export const metadata = { title: "Brand (dev)", robots: { index: false } };

const SIZES = [20, 28, 32, 48, 64];

export default function BrandPage() {
  if (!devPagesEnabled()) notFound();
  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-[1200px] px-5 py-12">
        <h1 className="text-h2 font-semibold">Brand</h1>
        <p className="mt-2 max-w-[68ch] text-graytext">
          The founder&apos;s raven in a mortarboard, cut out to a transparent image. It sits straight on light surfaces
          and on a light tile on dark ones, so the black raven never disappears.
        </p>

        <section aria-labelledby="sizes" className="mt-10 rounded-object border border-grayline p-6 md:p-8">
          <h2 id="sizes" className="text-title font-semibold">
            In the interface
          </h2>
          <div className="mt-6 flex flex-wrap items-end gap-8">
            {SIZES.map((s) => (
              <span key={s} className="flex flex-col items-center gap-2">
                <LogoMark size={s} label={`StudyRavenAI logo, ${s}px`} />
                <span className="text-xs text-graymute">{s}px</span>
              </span>
            ))}
            <span className="flex items-center gap-2 text-[19px] font-semibold tracking-tight">
              <LogoMark size={32} />
              <span>
                StudyRaven<span className="text-graymute">AI</span>
              </span>
            </span>
            <span className="flex items-center gap-2 rounded-input bg-inverse px-4 py-3 text-[19px] font-semibold tracking-tight text-on-inverse">
              <LogoMark size={32} onDark />
              StudyRavenAI
            </span>
          </div>
        </section>

        <section aria-labelledby="icons" className="mt-6 rounded-object border border-grayline p-6 md:p-8">
          <h2 id="icons" className="text-title font-semibold">
            Icons and share card
          </h2>
          <div className="mt-6 flex flex-wrap items-end gap-8">
            {[
              { src: "/icon.png", label: "App icon (512)", size: 128 },
              { src: "/apple-icon.png", label: "iPhone home screen (180)", size: 96 },
            ].map((i) => (
              <figure key={i.src} className="text-center">
                <Image src={i.src} alt={i.label} width={i.size} height={i.size} unoptimized className="rounded-object border border-grayline" />
                <figcaption className="mt-2 text-xs text-graymute">{i.label}</figcaption>
              </figure>
            ))}
            <figure className="text-center">
              <Image src="/opengraph-image" alt="Share card" width={480} height={252} unoptimized className="rounded-object border border-grayline" />
              <figcaption className="mt-2 text-xs text-graymute">Share card (1200 × 630)</figcaption>
            </figure>
          </div>
        </section>
      </div>
    </main>
  );
}
