import { notFound } from "next/navigation";
import { staffUser } from "@/lib/accuracy/auth";
import AccuracyAdmin from "./AccuracyAdmin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Accuracy admin", robots: { index: false } };

// Admins only (staff_roles). Everyone else gets a 404 so the tool stays hidden.
export default async function AccuracyAdminPage() {
  if (!(await staffUser("admin"))) notFound();
  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-[960px] px-5 py-12 md:py-16">
        <h1 className="text-h3 font-semibold">Marking accuracy</h1>
        <p className="mt-2 max-w-[64ch] text-graytext">
          Add a paper, add consented anonymised scripts, let teachers mark them blind at /review, AI-mark them here, then
          compute a run. Nothing appears on /accuracy until you publish it.
        </p>
        <AccuracyAdmin />
      </div>
    </main>
  );
}
