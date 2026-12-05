import Sidebar from "./Sidebar";
import Header from "./Header";
import BottomNav from "./BottomNav";
import CommandPalette from "@/components/shared/CommandPalette";
import Sidekick from "@/components/sidekick/Sidekick";
import WelcomeGate from "@/components/welcome/WelcomeGate";

export default function AppLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-screen bg-canvas text-ink">
      <div aria-hidden className="app-aura" />
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header title={title} />
        {/* pb-24 keeps content clear of the mobile bottom nav */}
        <main className="app-main flex-1 px-4 sm:px-8 py-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
      <BottomNav />
      <CommandPalette />
      <Sidekick />
      <WelcomeGate />
    </div>
  );
}
