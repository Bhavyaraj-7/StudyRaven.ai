import { pageMeta } from "@/lib/seo";
import LegalPage from "@/components/legal/LegalPage";

export const metadata = pageMeta({
  title: "Privacy policy",
  description: "What data StudyRavenAI collects and why, who processes it, how long it is kept, how students under 18 are protected, and how to export or delete yours.",
  path: "/privacy",
});

export default function Page() {
  return <LegalPage slug="privacy" />;
}
