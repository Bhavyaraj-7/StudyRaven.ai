"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthPanel from "@/components/auth/AuthPanel";
import SignInCard from "@/components/auth/SignInCard";
import { safeRedirectPath } from "@/lib/safe-redirect";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const params = useSearchParams();
  return (
    <main className="grid min-h-screen grid-cols-1 bg-paper md:grid-cols-2">
      <AuthPanel title="Welcome back." line="Pick up where you left off." />
      <section className="flex items-center justify-center px-5 py-12">
        <SignInCard mode="login" redirect={safeRedirectPath(params.get("redirect"))} initialError={params.get("error")} />
      </section>
    </main>
  );
}
