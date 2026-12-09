"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, SendHorizontal, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { useMyLevel } from "@/components/level-badge";
import { useStore } from "@/lib/store";

type Msg = { role: "user" | "assistant"; content: string };

const KEY = "mm.assistant.v1";
const STARTERS = {
  creator: ["How do I get my first brand deal?", "What should I charge per video?", "How do badge levels work?", "How do I report a post?"],
  business: ["How do I find the right creators?", "How do affiliate programs work here?", "How do badge levels work?", "How do I report a post?"],
};

/** The AI help assistant: answers questions about the app and gives collab advice. */
export default function Assistant() {
  const { session } = useStore();
  const { shown } = useMyLevel();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Keep the chat for this visit (cleared when the tab closes).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) setMsgs(JSON.parse(saved) as Msg[]);
    } catch {
      /* storage blocked */
    }
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30)));
    } catch {
      /* storage blocked */
    }
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs]);

  if (!session) return null;

  async function ask(text: string) {
    const q = text.trim().slice(0, 2000);
    if (!q || busy) return;
    const history: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...history, { role: "assistant", content: "" }]);
    setDraft("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.filter((m) => m.content), me: { role: session!.role, name: session!.displayName, level: shown } }),
      });
      if (!res.body) throw new Error("no body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMsgs([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) setMsgs([...history, { role: "assistant", content: "Sorry, I didn't get an answer. Please try again." }]);
    } catch {
      setMsgs([...history, { role: "assistant", content: "I couldn't connect. Check your internet and try again." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-2xl flex-col">
      <PageHeader title="Help assistant" back="/profile" />
      <div className="flex-1 space-y-3 pb-4">
        {msgs.length === 0 && (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-5 w-5 text-brand-700" /> Hi {session.displayName.split(" ")[0]}! Ask me anything</p>
            <p className="mt-1 text-[14px] text-muted">How the app works, pricing your work, pitching {session.role === "creator" ? "brands" : "creators"}, badges, safety. I&apos;m an AI, so double-check anything important.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {STARTERS[session.role].map((s) => (
                <button key={s} onClick={() => void ask(s)} className="press rounded-full border border-line px-3 py-1.5 text-[13px] font-medium hover:border-brand-300 hover:bg-elevated">{s}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="bg-aurora ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] px-4 py-2.5 text-[15px] text-on-accent">{m.content}</p>
          ) : (
            <div key={i} className="flex max-w-[92%] items-start gap-2">
              <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-500/15"><Bot className="h-4 w-4" /></span>
              <p className="whitespace-pre-wrap break-words rounded-[18px] rounded-bl-[6px] border border-line bg-surface px-4 py-2.5 text-[15px]" aria-live={i === msgs.length - 1 ? "polite" : undefined}>
                {m.content || <span className="inline-flex gap-1 py-1" aria-label="Thinking"><span className="h-2 w-2 animate-bounce rounded-full bg-muted" /><span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:.15s]" /><span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:.3s]" /></span>}
              </p>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void ask(draft); }} className="sticky bottom-24 flex items-end gap-2 rounded-[24px] border border-line bg-surface p-1.5 shadow-lg md:bottom-4">
        <label htmlFor="ask" className="sr-only">Ask the assistant</label>
        <textarea
          id="ask"
          rows={1}
          value={draft}
          maxLength={2000}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(draft); } }}
          placeholder="Ask a question…"
          className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[15px] outline-none"
        />
        <button type="submit" disabled={busy || !draft.trim()} className="press grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-on-primary disabled:opacity-40" aria-label="Send">
          <SendHorizontal className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
