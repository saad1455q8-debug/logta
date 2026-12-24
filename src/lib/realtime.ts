import { createClient } from "./supabase/client";
import type { Message } from "./types";

type Handlers = { onMessage: (message: Message) => void; onReady: () => void; onStatus?: (connected: boolean) => void };

/**
 * Listens for new messages the user may read; returns the cleanup function.
 * `onReady` runs whenever listening really begins, including after a reconnect, and must fetch
 * anything missed. "SUBSCRIBED" alone is too early: database events start a moment later.
 */
export function listenForMessages(name: string, conversationId: string | null, { onMessage, onReady, onStatus }: Handlers) {
  const supabase = createClient();
  let stopped = false;
  const channel = supabase.channel(name)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", ...(conversationId && { filter: `conversation_id=eq.${conversationId}` }) },
      ({ new: row }) => onMessage(row as Message))
    .on("system", {}, (event: { extension?: string; status?: string }) => {
      if (event.extension !== "postgres_changes" || event.status !== "ok") return;
      onStatus?.(true);
      onReady();
    });
  // The token must be set first, or the channel joins as a visitor and receives nothing.
  void supabase.realtime.setAuth().then(() => {
    if (!stopped) channel.subscribe((status) => { if (status !== "SUBSCRIBED") onStatus?.(false); });
  });
  return () => {
    stopped = true;
    void supabase.removeChannel(channel);
  };
}
