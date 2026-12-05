"use client";

import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Opens Rook from anywhere in the app. With send, the question goes straight away. */
export function askRook(message?: string, send = false) {
  window.dispatchEvent(new CustomEvent("sr:rook", { detail: { message, send } }));
}

/** A small "Ask Rook" link for a spot where students get stuck, e.g. a weak topic. */
export default function AskRook({ message, label = "Ask Rook", className }: { message: string; label?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => askRook(message, true)}
      className={cn("press inline-flex items-center gap-2 text-sm font-semibold text-accent-text underline-offset-4 hover:underline", className)}
    >
      <MessageCircle className="h-4 w-4" aria-hidden />
      {label}
    </button>
  );
}
