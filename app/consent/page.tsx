import type { Metadata } from "next";
import ConsentGate from "@/components/consent/ConsentGate";

export const metadata: Metadata = { title: "Parent's permission — StudyRavenAI", robots: { index: false, follow: false } };

export default function ConsentPage() {
  return <ConsentGate />;
}
