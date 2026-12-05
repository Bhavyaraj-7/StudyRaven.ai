"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Layers,
  ListPlus,
  Loader2,
  MessageCircle,
  RotateCcw,
  TimerReset,
  Undo2,
  X,
} from "lucide-react";
import Crew from "@/components/crew/Crew";
import ExplainerVideos from "@/components/shared/ExplainerVideos";
import SpeakButton from "@/components/ui/SpeakButton";
import { cn } from "@/lib/utils";
import { actionHref, type SidekickAction } from "@/lib/sidekick";

type Undo = { kind: "task" | "cards" | "session"; ids: string[] };
type ActState = { status: "idle" | "busy" | "done" | "undone" | "error"; note?: string; href?: string; undo?: Undo };
interface Msg {
  role: "user" | "assistant";
  content: string;
  actions?: { action: SidekickAction; state: ActState }[];
  suggestions?: string[];
}

const KEY = "sr-rook";
const MAX = 1000;

/** Starters that fit the page the student is on; the rest fall back to the general set. */
const STARTERS: Record<string, string[]> = {
  general: ["What should I study today?", "Plan my week before my next exam", "Quiz me on my weakest topic", "I just studied for 30 minutes"],
  "/mocks": ["Which topic should my next mock be on?", "Why do I keep losing marks?", "Quiz me on my weakest topic", "Plan my week before my next exam"],
  "/flashcards": ["Make flashcards on my weakest topic", "How many cards should I review a day?", "Quiz me on my weakest topic", "What should I study today?"],
  "/fix": ["Which marks should I win back first?", "Why do I keep losing marks?", "Quiz me on my weakest topic", "What should I study today?"],
  "/focus": ["What should this focus session be on?", "I just studied for 30 minutes", "Plan my week before my next exam", "Quiz me on my weakest topic"],
  "/schedule": ["Plan my week before my next exam", "What's due soon?", "Add a revision task for tomorrow", "What should I study today?"],
  "/stats": ["How am I doing?", "Which subject needs the most work?", "Plan my week before my next exam", "Quiz me on my weakest topic"],
  "/subjects": ["Which exam should I start with?", "Plan my week before my next exam", "What should I study today?", "How does StudyRaven work?"],
};

interface Rook {
  open: boolean;
  msgs: Msg[];
  busy: boolean;
  error: string;
  left: number | null;
}

/*
 * Rook's chat lives here, outside React, because AppLayout (and so this
 * component) remounts on every page change. So the panel doesn't flash on a
 * page change, and a reply that arrives mid-way through one still lands.
 * sessionStorage keeps the chat across reloads, for this tab only.
 */
const START: Rook = { open: false, msgs: [], busy: false, error: "", left: null };
let rook: Rook = START;
let restored = false;
let lastAsked = "";
/** Bumped by "New chat", so a late reply or action result from the old chat is dropped. */
let chatId = 0;
const subs = new Set<() => void>();

function update(patch: Partial<Rook> | ((r: Rook) => Partial<Rook>)) {
  rook = { ...rook, ...(typeof patch === "function" ? patch(rook) : patch) };
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ open: rook.open, msgs: rook.msgs.slice(-30) }));
  } catch {
    /* storage full or blocked: the chat still works on this page */
  }
  subs.forEach((f) => f());
}

function restore() {
  if (restored) return;
  restored = true;
  try {
    const s = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as { open?: boolean; msgs?: Msg[] } | null;
    if (!s || !Array.isArray(s.msgs)) return;
    // An action that was mid-way when the tab reloaded may or may not have saved.
    const msgs = s.msgs.slice(-30).map((m) =>
      !m.actions
        ? m
        : {
            ...m,
            actions: m.actions.map((a) =>
              a.state.status === "busy" ? { ...a, state: { status: "error" as const, note: "Check whether this saved before trying again." } } : a,
            ),
          },
    );
    update({ open: Boolean(s.open), msgs });
  } catch {
    /* private mode or bad data: start fresh */
  }
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const useRook = () => useSyncExternalStore(subscribe, () => rook, () => START);

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Links in Rook's replies: app pages open in place, anything else in a new tab. No images. */
const md: Components = {
  a: ({ href = "", children }) =>
    href.startsWith("/") ? (
      <Link href={href} className="font-semibold text-accent-text underline underline-offset-4">
        {children}
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-accent-text underline underline-offset-4">
        {children}
      </a>
    ),
};

/**
 * Rook, the study sidekick: a button on every app page that opens a chat.
 * Rook answers from the student's own data and offers actions; nothing is
 * saved until the student taps one, and anything saved can be undone.
 * Ctrl+J (or Cmd+J) opens and closes it. The chat lasts for this browser
 * tab only (sessionStorage).
 */
export default function Sidekick() {
  const path = usePathname();
  const router = useRouter();
  const { open, msgs, busy, error, left } = useRook();
  const [draft, setDraft] = useState("");
  // Already open when this page mounted (a page change): don't replay the entrance.
  const [enter] = useState(() => !rook.open);
  const input = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(restore, []);

  // When something new arrives: show a new reply from its first line, otherwise the bottom.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const items = el.querySelectorAll<HTMLElement>("[data-msg]");
    const newest = items[items.length - 1];
    if (!busy && newest?.dataset.msg === "assistant" && newest.offsetHeight > el.clientHeight * 0.6) {
      el.scrollTo({ top: newest.offsetTop - 12, behavior: "smooth" });
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [msgs.length, busy, error, open]);

  // The box grows with what's typed, up to its max height.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft, open]);

  const toggle = useCallback((to?: boolean) => {
    const next = to ?? !rook.open;
    update({ open: next });
    if (!next) requestAnimationFrame(() => button.current?.focus());
  }, []);

  async function send(text: string) {
    const message = text.trim().slice(0, MAX);
    if (!message || rook.busy) return;
    const chat = chatId;
    lastAsked = message;
    setDraft("");
    // A trailing student message means the last send failed: replace it, don't repeat it.
    const base = rook.msgs[rook.msgs.length - 1]?.role === "user" ? rook.msgs.slice(0, -1) : rook.msgs;
    const history = base.slice(-8).map(({ role, content }) => ({ role, content }));
    update({ msgs: [...base, { role: "user", content: message }], busy: true, error: "" });
    try {
      const res = await fetch("/api/sidekick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history, page: path }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        actions?: SidekickAction[];
        suggestions?: string[];
        left?: number | null;
        error?: string;
      };
      if (chat !== chatId) return;
      if (!res.ok || !data.reply) {
        update({
          error:
            res.status === 401
              ? "Your session has ended. Sign in again to talk to Rook."
              : (data.error ?? "Rook couldn't answer just now. Try again in a moment."),
        });
        return;
      }
      update((r) => ({
        left: typeof data.left === "number" ? data.left : null,
        msgs: [
          ...r.msgs,
          {
            role: "assistant",
            content: data.reply!,
            actions: (data.actions ?? []).map((action) => ({ action, state: { status: "idle" } })),
            suggestions: data.suggestions ?? [],
          },
        ],
      }));
    } catch {
      if (chat === chatId) update({ error: "You seem to be offline. Check your connection and try again." });
    } finally {
      if (chat === chatId) update({ busy: false });
    }
  }

  // Other parts of the app can open Rook, optionally with a question: see askRook().
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggle();
      }
    }
    const onAsk = (e: Event) => {
      const { message, send: now } = (e as CustomEvent<{ message?: string; send?: boolean }>).detail ?? {};
      update({ open: true });
      if (message && now) sendRef.current(message);
      else if (message) setDraft(message.slice(0, MAX));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("sr:rook", onAsk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("sr:rook", onAsk);
    };
  }, [toggle]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }, [open]);

  function setAct(chat: number, mi: number, ai: number, state: ActState) {
    if (chat !== chatId) return;
    update((r) => ({
      msgs: r.msgs.map((m, i) => (i !== mi || !m.actions ? m : { ...m, actions: m.actions.map((a, j) => (j === ai ? { ...a, state } : a)) })),
    }));
  }

  async function run(mi: number, ai: number, action: SidekickAction) {
    const chat = chatId;
    const go = actionHref(action);
    if (go) {
      setAct(chat, mi, ai, { status: "done" });
      // Keep the chat in view on a wide screen; get it out of the way on a phone.
      if (window.matchMedia("(max-width: 767px)").matches) update({ open: false });
      router.push(go);
      return;
    }
    setAct(chat, mi, ai, { status: "busy" });
    try {
      const res = await fetch("/api/sidekick/act", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data = (await res.json().catch(() => ({}))) as { done?: string; href?: string; undo?: Undo; error?: string };
      if (!res.ok) return setAct(chat, mi, ai, { status: "error", note: data.error ?? "That didn't work. Try again." });
      setAct(chat, mi, ai, { status: "done", note: data.done, href: data.href, undo: data.undo?.ids?.length ? data.undo : undefined });
      router.refresh();
    } catch {
      setAct(chat, mi, ai, { status: "error", note: "You seem to be offline. Try again." });
    }
  }

  async function undo(mi: number, ai: number, state: ActState) {
    if (!state.undo) return;
    const chat = chatId;
    setAct(chat, mi, ai, { ...state, status: "busy" });
    try {
      const res = await fetch("/api/sidekick/undo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state.undo) });
      if (!res.ok) return setAct(chat, mi, ai, { ...state, note: "Couldn't undo that. Try again." });
      setAct(chat, mi, ai, { status: "undone", note: "Undone. Nothing was kept." });
      router.refresh();
    } catch {
      setAct(chat, mi, ai, { ...state, note: "You seem to be offline. Try again." });
    }
  }

  function reset() {
    chatId += 1;
    update({ msgs: [], error: "", left: null, busy: false });
    setDraft("");
    input.current?.focus();
  }

  const starters = STARTERS[path ?? ""] ?? STARTERS.general;
  const lastMsg = msgs[msgs.length - 1];
  const followUps = !busy && lastMsg?.role === "assistant" ? (lastMsg.suggestions ?? []) : [];

  return (
    <>
      {!open && (
        <button
          ref={button}
          type="button"
          onClick={() => toggle(true)}
          aria-label="Ask Rook, your study sidekick (Ctrl+J)"
          title="Ask Rook (Ctrl+J)"
          className="press fixed bottom-20 right-4 z-30 grid h-14 w-14 place-items-center rounded-pill border border-grayline bg-paper shadow-float transition-transform duration-small hover:-translate-y-0.5 md:bottom-6 md:right-6"
        >
          <Crew name="rook" pose="wave" size={44} />
          <MessageCircle className="sidekick-fallback h-6 w-6 text-accent-text" aria-hidden />
        </button>
      )}

      <AnimatePresence initial={enter}>
        {open && (
          <>
            <motion.div
              key="rook-scrim"
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => toggle(false)}
              className="fixed inset-0 z-40 bg-ink/30 md:hidden"
            />
            <motion.section
              key="rook"
              role="dialog"
              aria-modal="false"
              aria-labelledby="rook-title"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onKeyDown={(e) => {
                if (e.key === "Escape") toggle(false);
              }}
              className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col overflow-hidden rounded-t-object border border-grayline bg-paper shadow-float md:inset-x-auto md:bottom-6 md:right-6 md:h-[min(640px,calc(100dvh-3rem))] md:w-[400px] md:rounded-object"
            >
              <header className="flex items-center gap-3 border-b border-grayline px-4 py-3">
                <Crew name="rook" pose={busy ? "think" : "idle"} size={36} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 id="rook-title" className="font-semibold leading-tight text-ink">
                    Rook
                  </h2>
                  <p className="text-xs text-graytext">Your study sidekick · Ctrl+J</p>
                </div>
                {msgs.length > 0 && (
                  <button
                    type="button"
                    onClick={reset}
                    aria-label="Start a new chat"
                    title="New chat"
                    className="press grid h-10 w-10 place-items-center rounded-pill text-graytext hover:bg-paper-2"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggle(false)}
                  aria-label="Close Rook"
                  className="press grid h-10 w-10 place-items-center rounded-pill text-graytext hover:bg-paper-2"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </header>

              <div ref={list} className="relative flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
                {msgs.length === 0 && (
                  <div className="space-y-4">
                    <p className="text-sm text-ink">
                      Hi, I&apos;m Rook. I can see your subjects, mocks and plan, so ask me what to do next, to explain a topic or quiz you,
                      or to set something up for you. Nothing is saved until you tap.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {starters.map((s) => (
                        <Chip key={s} onClick={() => send(s)}>
                          {s}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}

                <div aria-live="polite" className="space-y-4">
                  {msgs.map((m, mi) =>
                    m.role === "user" ? (
                      <div key={mi} data-msg="user" className="flex justify-end">
                        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-object bg-accent/20 px-3 py-2 text-sm text-ink">{m.content}</p>
                      </div>
                    ) : (
                      <div key={mi} data-msg="assistant" className="space-y-2">
                        <div className="prose rook-md max-w-none break-words text-sm text-ink">
                          <ReactMarkdown components={md} disallowedElements={["img"]} unwrapDisallowed>
                            {m.content}
                          </ReactMarkdown>
                        </div>
                        <ReplyTools text={m.content} />
                        {m.actions?.map(({ action, state }, ai) => (
                          <ActionCard key={ai} action={action} state={state} onRun={() => run(mi, ai, action)} onUndo={() => undo(mi, ai, state)} />
                        ))}
                      </div>
                    ),
                  )}
                </div>

                {busy && (
                  <p className="flex items-center gap-2 text-sm text-graytext" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Rook is thinking...
                  </p>
                )}
                {error && (
                  <div role="alert" className="space-y-2 rounded-object border border-grayline bg-paper-2 px-3 py-2 text-sm text-ink">
                    <p>{error}</p>
                    <button
                      type="button"
                      onClick={() => send(lastAsked)}
                      className="press font-semibold text-accent-text underline-offset-4 hover:underline"
                    >
                      Try again
                    </button>
                  </div>
                )}
                {followUps.length > 0 && (
                  <div className="flex flex-wrap gap-2" aria-label="Suggested replies">
                    {followUps.map((s) => (
                      <Chip key={s} onClick={() => send(s)}>
                        {s}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>

              <form
                className="border-t border-grayline px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
              >
                <div className="flex items-end gap-2">
                  <label htmlFor="rook-input" className="sr-only">
                    Message Rook
                  </label>
                  <textarea
                    id="rook-input"
                    ref={input}
                    rows={1}
                    value={draft}
                    maxLength={MAX}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        send(draft);
                      }
                    }}
                    placeholder="Ask Rook anything"
                    className="max-h-32 min-h-11 flex-1 resize-none rounded-input border border-control-line bg-paper px-3 py-2.5 text-base text-ink placeholder:text-graymute focus:outline-none focus:ring-2 focus:ring-accent md:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy || !draft.trim()}
                    aria-label="Send"
                    className="press grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-accent text-on-accent disabled:opacity-50"
                  >
                    <ArrowUp className="h-5 w-5" aria-hidden />
                  </button>
                </div>
                <p className="mt-2 text-xs text-graymute">
                  Rook can get things wrong: check answers against your mark scheme.
                  {left !== null && ` ${left} ${left === 1 ? "message" : "messages"} left today.`}
                </p>
              </form>
            </motion.section>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function Chip({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press rounded-pill border border-grayline px-3 py-2 text-left text-sm text-ink hover:bg-paper-2">
      {children}
    </button>
  );
}

/** Listen and Copy under each of Rook's replies. */
function ReplyTools({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const plain = text.replace(/[*_`#>]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  async function copy() {
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  }

  return (
    <div className="flex items-center gap-1">
      <SpeakButton text={plain} label="Listen" className="h-8 border-transparent px-2.5 text-xs text-graytext" />
      <button
        type="button"
        onClick={copy}
        className="press inline-flex h-8 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold text-graytext hover:bg-paper-2"
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function ActionCard({ action, state, onRun, onUndo }: { action: SidekickAction; state: ActState; onRun: () => void; onUndo: () => void }) {
  if (action.type === "explainer") {
    return (
      <div className="rounded-object border border-grayline p-3">
        <p className="mb-1 text-sm font-semibold text-ink">Short explainers: {action.topic}</p>
        <ExplainerVideos topic={action.topic} subject={action.subject} />
      </div>
    );
  }

  const meta = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(" · ");
  const view =
    action.type === "add_task"
      ? {
          Icon: ListPlus,
          title: action.title,
          detail: meta(action.subject, action.due && `due ${dayLabel(action.due)}`, action.priority === "high" && "high priority"),
          cta: "Add task",
        }
      : action.type === "flashcards"
        ? { Icon: Layers, title: `${action.cards.length} flashcards${action.subject ? ` for ${action.subject}` : ""}`, detail: "", cta: "Save cards" }
        : action.type === "log_study"
          ? { Icon: Clock, title: `Log ${action.minutes} min${action.subject ? ` of ${action.subject}` : ""}`, detail: "Adds it to your Study log", cta: "Log it" }
          : action.type === "focus"
            ? { Icon: TimerReset, title: `25-minute focus${action.subject ? `: ${action.subject}` : ""}`, detail: "Opens the Focus timer, ready to start", cta: "Start" }
            : action.type === "mock"
              ? { Icon: ArrowUpRight, title: `Mock test: ${action.subject}`, detail: action.topic ? `Topic: ${action.topic}` : "Timed, one hour", cta: "Set up" }
              : { Icon: ArrowUpRight, title: `Open ${action.label}`, detail: "", cta: "Open" };

  return (
    <div className={cn("rounded-object border border-grayline p-3", state.status === "undone" && "opacity-60")}>
      <div className="flex items-start gap-3">
        <view.Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className={cn("text-sm font-medium text-ink", state.status === "undone" && "line-through")}>{view.title}</p>
          {view.detail && <p className="text-xs text-graytext">{view.detail}</p>}
        </div>
        {state.status === "done" && state.undo ? (
          <button
            type="button"
            onClick={onUndo}
            aria-label={`Undo: ${view.title}`}
            className="press flex h-9 shrink-0 items-center gap-1.5 rounded-pill border border-grayline px-3 text-sm font-semibold text-ink hover:bg-paper-2"
          >
            <Undo2 className="h-4 w-4" aria-hidden /> Undo
          </button>
        ) : state.status === "done" ? (
          <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-accent-text">
            <Check className="h-4 w-4" aria-hidden /> Done
          </span>
        ) : state.status === "undone" ? null : (
          <button
            type="button"
            onClick={onRun}
            disabled={state.status === "busy"}
            aria-label={`${view.cta}: ${view.title}`}
            className="press flex h-9 shrink-0 items-center gap-1.5 rounded-pill bg-accent px-3 text-sm font-semibold text-on-accent disabled:opacity-60"
          >
            {state.status === "busy" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {view.cta}
          </button>
        )}
      </div>

      {action.type === "flashcards" && state.status === "idle" && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-graytext">Preview the cards</summary>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-ink">
            {action.cards.map((c, i) => (
              <li key={i}>
                <span className="font-medium">{c.front}</span>
                <span className="block text-graytext">{c.back}</span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {state.note && (
        <p role="status" className={cn("mt-2 text-xs", state.status === "error" ? "text-danger" : "text-graytext")}>
          {state.note}{" "}
          {(state.status === "done" || state.status === "busy") && state.href && (
            <Link href={state.href} className="font-semibold text-accent-text underline-offset-4 hover:underline">
              See it
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
