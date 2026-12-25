"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { useRouter, useT } from "@/lib/i18n/client";
import { describeError } from "@/lib/errors";
import { listenForMessages } from "@/lib/realtime";
import { createClient } from "@/lib/supabase/client";
import type { Message } from "@/lib/types";
import { messageBody } from "@/lib/validation";

const PAGE = 50;

/** Reloads the inbox when a message arrives in any of the user's conversations. */
export function InboxRefresher() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    return listenForMessages("inbox", null, { onMessage: refresh, onReady: refresh });
  }, [router]);
  return null;
}

const merge = (a: Message[], b: Message[]) => [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.id - y.id);

type Props = { conversationId: string; viewerId: string; initial: Message[]; unread: boolean; closedReason: string | null };

export function Chat({ conversationId, viewerId, initial, unread, closedReason }: Props) {
  const t = useT();
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [hasOlder, setHasOlder] = useState(initial.length === PAGE);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(true);
  const list = useRef<HTMLOListElement>(null);
  const lastId = messages.at(-1)?.id;

  const markRead = useCallback(() => createClient().rpc("mark_conversation_read", { p_conversation: conversationId }), [conversationId]);

  useEffect(() => {
    if (unread) void markRead().then(() => router.refresh());
  }, [unread, markRead, router]);

  useEffect(() => {
    const supabase = createClient();
    // Fills the gap between the page being rendered, or the connection dropping, and listening.
    const catchUp = async () => {
      const { data } = await supabase.from("messages").select().eq("conversation_id", conversationId).order("id", { ascending: false }).limit(PAGE);
      if (data) setMessages((current) => merge(current, data));
    };
    const stop = listenForMessages(`conversation:${conversationId}`, conversationId, {
      onMessage: (message) => {
        setMessages((current) => merge(current, [message]));
        if (message.sender_id !== viewerId && document.visibilityState === "visible") void markRead().then();
      },
      onReady: () => void catchUp(),
      onStatus: setConnected,
    });
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void catchUp();
      void markRead().then();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      stop();
    };
  }, [conversationId, viewerId, markRead]);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [lastId]);

  async function loadOlder() {
    const { data, error } = await createClient().from("messages").select().eq("conversation_id", conversationId)
      .lt("id", messages[0].id).order("id", { ascending: false }).limit(PAGE);
    if (error) return setError(t("تعذر تحميل الرسائل الأقدم. حاول مرة أخرى."));
    setHasOlder(data.length === PAGE);
    setMessages((current) => merge(data, current));
  }

  async function send(event?: React.FormEvent) {
    event?.preventDefault();
    const body = messageBody.safeParse(text);
    if (!body.success || sending) return;
    setSending(true);
    setError("");
    const { data, error } = await createClient().from("messages").insert({ conversation_id: conversationId, body: body.data }).select().single();
    if (error) setError(error.code === "42501" ? t("لا يمكن إرسال رسائل في هذه المحادثة.") : describeError(error));
    else {
      setMessages((current) => merge(current, [data]));
      setText("");
    }
    setSending(false);
  }

  return (
    <>
      <ol ref={list} role="log" aria-label={t("الرسائل")} className="flex-1 space-y-2 overflow-y-auto p-4">
        {hasOlder && <li className="text-center"><button type="button" onClick={loadOlder} className="btn btn-outline btn-sm">{t("رسائل أقدم")}</button></li>}
        {messages.map((message, index) => {
          const mine = message.sender_id === viewerId;
          const day = t.date(message.created_at);
          const newDay = index === 0 || t.date(messages[index - 1].created_at) !== day;
          return (
            <li key={message.id}>
              {newDay && <p suppressHydrationWarning className="py-2 text-center text-xs text-muted">{day}</p>}
              <div className={`flex ${mine ? "" : "justify-end"}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${mine ? "rounded-ss-sm bg-brand text-on-brand" : "rounded-se-sm bg-tint"}`}>
                  <span className="sr-only">{mine ? t("أنت: ") : t("الطرف الآخر: ")}</span>
                  <p dir="auto" className="break-words whitespace-pre-wrap">{message.body}</p>
                  <time suppressHydrationWarning dateTime={message.created_at} className="mt-0.5 block text-end text-[0.7rem] opacity-75">{t.time(message.created_at)}</time>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="border-t border-line p-3">
        {!connected && !closedReason && <p role="status" className="mb-2 text-center text-sm text-muted">{t("جارٍ الاتصال بالمحادثة…")}</p>}
        {error && <p role="alert" className="mb-2 text-sm text-danger">{t(error)}</p>}
        {closedReason ? <p className="py-2 text-center text-sm text-muted">{closedReason}</p> : (
          <form onSubmit={send} className="flex items-end gap-2">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} aria-label={t("اكتب رسالتك")} placeholder={t("اكتب رسالتك")} className="input max-h-32 flex-1 resize-none [field-sizing:content]"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
            <button disabled={sending || !text.trim()} aria-label={t("إرسال")} className="btn btn-primary px-3.5"><SendHorizontal className="size-5 rtl:-scale-x-100" /></button>
          </form>
        )}
      </div>
    </>
  );
}
