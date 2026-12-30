import { pageMeta } from "@/lib/seo";
import LegalPage from "@/components/legal/LegalPage";

export const metadata = pageMeta({
  title: "Refund and cancellation policy",
  description: "How to cancel StudyRavenAI Pro, what happens to your plan when you do, and the cases where we refund a payment.",
  path: "/refunds",
});

export default function Page() {
  return <LegalPage slug="refunds" />;
}
