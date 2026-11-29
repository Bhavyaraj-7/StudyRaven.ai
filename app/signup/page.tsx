"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthPanel from "@/components/auth/AuthPanel";
import SignInCard from "@/components/auth/SignInCard";

export default function SignupPage() {
  return (
    <Suspense>
      <SignupInner />
    </Suspense>
  );
}

function SignupInner() {
  const params = useSearchParams();
  return (
    <main className="grid min-h-screen grid-cols-1 bg-paper md:grid-cols-2">
      <AuthPanel title="See where your marks go." line="Mocks marked against the mark scheme, study plans and a college guide." />
      <section className="flex items-center justify-center px-5 py-12">
        <SignInCard mode="signup" redirect="/onboarding" initialError={params.get("error")} />
      </section>
    </main>
  );
}
