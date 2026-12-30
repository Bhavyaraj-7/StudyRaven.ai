import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";

/** Sign-in and setup pages work for everyone but stay out of search results. */
export const metadata: Metadata = { title: "Choose a new password", robots: NOINDEX };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
