import { pageMeta } from "@/lib/seo";
import LegalPage from "@/components/legal/LegalPage";

export const metadata = pageMeta({
  title: "Terms of use",
  description: "The terms for using StudyRavenAI: who can use it, your account, academic honesty, acceptable use, the Free and Pro plans, and our responsibilities.",
  path: "/terms",
});

export default function Page() {
  return <LegalPage slug="terms" />;
}
