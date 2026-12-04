"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Wand2,
  GraduationCap,
  ScrollText,
  TimerReset,
  BarChart3,
  Compass,
  Settings,
  Layers,
  Timer,
  BookOpen,
  Target,
  FileCheck2,
  Camera,
  UserRound,
  CalendarRange,
} from "lucide-react";
import { cn } from "@/lib/utils";
import LogoMark from "@/components/brand/LogoMark";

const NAV = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/subjects", label: "Subjects", icon: BookOpen },
  { href: "/studio", label: "Studio", icon: Wand2 },
  { href: "/papers", label: "AI tutor", icon: GraduationCap },
  { href: "/marks", label: "Mark schemes", icon: ScrollText },
  { href: "/mocks", label: "Mock tests", icon: TimerReset },
  { href: "/snap", label: "Snap and mark", icon: Camera },
  { href: "/fix", label: "Win back marks", icon: Target },
  { href: "/tracker", label: "Paper tracker", icon: FileCheck2 },
  { href: "/flashcards", label: "Flashcards", icon: Layers },
  { href: "/focus", label: "Focus", icon: Timer },
  { href: "/log", label: "Study log", icon: CalendarRange },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/college", label: "College guide", icon: Compass },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const path = usePathname();
  // Tracks the link the user just clicked so we can show it as active
  // immediately, even before Next.js finishes compiling the destination page.
  // Cleared when the URL actually changes.
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    setPending(null);
  }, [path]);

  return (
    <aside className="hidden md:flex flex-col w-[240px] shrink-0 border-r border-grayline/70 bg-paper/60 backdrop-blur-xl h-screen sticky top-0">
      <Link href="/dashboard" className="flex items-center gap-2 px-5 py-5 text-[19px] font-semibold tracking-tight">
        <LogoMark size={32} />
        <span>
          StudyRaven<span className="text-graymute">AI</span>
        </span>
      </Link>
      <nav className="flex-1 px-3">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          const isPending = pending === href && !active;
          return (
            <Link
              key={href}
              href={href}
              prefetch
              onClick={() => setPending(href)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 mb-1 rounded-input text-sm transition",
                active
                  ? "bg-accent font-semibold text-on-accent shadow-card"
                  : isPending
                    ? "bg-accent/15 text-ink"
                    : "text-graytext hover:bg-accent/10 hover:text-ink",
              )}
            >
              <Icon
                className={cn(
                  "w-4 h-4",
                  isPending && "animate-pulse",
                )}
              />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="px-6 pb-6 text-xs text-graymute">
        Made for IGCSE and IB students
      </div>
    </aside>
  );
}
