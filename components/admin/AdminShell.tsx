import Link from "next/link";
import LogoMark from "@/components/brand/LogoMark";
import { cn } from "@/lib/utils";

export const ADMIN_PAGES = [
  { slug: "", label: "Overview" },
  { slug: "students", label: "Students" },
  { slug: "growth", label: "Growth" },
  { slug: "conversion", label: "Conversion" },
  { slug: "marketing", label: "Marketing" },
  { slug: "seo", label: "SEO" },
  { slug: "aeo", label: "AI answers" },
  { slug: "engagement", label: "Engagement" },
  { slug: "product", label: "Product" },
] as const;

export type AdminSlug = (typeof ADMIN_PAGES)[number]["slug"];

const RANGES = [7, 30, 90];
const href = (slug: string, days?: number) => `/admin${slug ? `/${slug}` : ""}${days && days !== 30 ? `?days=${days}` : ""}`;

/**
 * Frame for every /admin page: the section tabs (each its own address, so
 * /admin/seo or /admin/marketing can be bookmarked and shared inside the
 * team), the date range, and links to the review tools.
 */
export default function AdminShell({
  current,
  days,
  title,
  intro,
  openFlags = 0,
  children,
}: {
  current: AdminSlug;
  days: number;
  title: string;
  intro: string;
  openFlags?: number;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-paper-2 text-ink">
      <header className="border-b border-grayline bg-paper">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 pt-4">
          <Link href="/admin" className="flex items-center gap-3">
            <LogoMark size={32} />
            <span>
              <span className="block text-lg font-semibold">StudyRavenAI admin</span>
              <span className="block text-xs text-graytext">Real numbers from your database, fresh on every load.</span>
            </span>
          </Link>
          <nav aria-label="Review tools" className="flex flex-wrap gap-4 text-sm">
            <Link href="/admin/accuracy" className="font-medium text-accent underline-offset-4 hover:underline">
              Marking accuracy
            </Link>
            <Link href="/review" className="font-medium text-accent underline-offset-4 hover:underline">
              Review desk
            </Link>
            <Link href="/review/flags" className="font-medium text-accent underline-offset-4 hover:underline">
              Flagged marks{openFlags ? ` (${openFlags})` : ""}
            </Link>
          </nav>
        </div>
        <nav aria-label="Admin sections" className="mx-auto mt-3 max-w-[1280px] overflow-x-auto px-5">
          <ul className="flex min-w-max gap-1">
            {ADMIN_PAGES.map((p) => {
              const active = p.slug === current;
              return (
                <li key={p.slug}>
                  <Link
                    href={href(p.slug, days)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative block px-3 pb-3 pt-1 text-sm font-medium transition-colors",
                      active ? "text-ink" : "text-graytext hover:text-ink",
                    )}
                  >
                    {p.label}
                    {active && <span aria-hidden className="absolute inset-x-3 bottom-0 h-[2px] rounded-pill bg-accent" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <div className="page-in mx-auto max-w-[1280px] px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-h3 font-semibold">{title}</h1>
            <p className="mt-1 max-w-[70ch] text-sm text-graytext">{intro}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={href(current, r)}
                aria-current={r === days ? "true" : undefined}
                className={cn(
                  "rounded-pill border px-4 py-1.5 text-sm font-medium transition-colors",
                  r === days ? "border-accent bg-accent text-on-accent" : "border-grayline bg-paper text-graytext hover:text-ink",
                )}
              >
                Last {r} days
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-6">{children}</div>

        <p className="mt-10 text-xs text-graymute">
          Visits and page views are counted by page and source only: no IP addresses, cookies or third-party trackers, and nothing
          under Do Not Track. Team accounts in staff_roles are left out of student numbers. Revenue is an estimate from plan prices;
          Razorpay is the source of truth.
        </p>
      </div>
    </main>
  );
}

/** A heading for a group of cards inside an admin page. */
export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <h2 className="text-title font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
