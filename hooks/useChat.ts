import { useEffect, useRef, useState } from "react";
import { conversationMessages, MAX_MESSAGE_LENGTH, requestMessages, type SiteMessage } from "@/lib/website/chat-history";

const STORAGE_KEY = "ereteam-iq-v1";
const SESSION_STORAGE_KEY = "ereteam-ai-session-v1";

function getSessionId() {
  const id = crypto.randomUUID();
  try {
    const existing = localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    localStorage.setItem(SESSION_STORAGE_KEY, id);
  } catch { /* Chat also works without browser storage. */ }
  return id;
}

export const WELCOME_MESSAGE: SiteMessage = {
  role: "assistant",
  content: "Hi, I'm Ereteam AI. Ask me anything about our services, products, clients, or expertise.",
};

function restoredMessages() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return [WELCOME_MESSAGE, ...conversationMessages(stored).filter(m => m.content !== WELCOME_MESSAGE.content)];
  } catch {
    return [WELCOME_MESSAGE];
  }
}

export function useChat(pathname: string, language?: "tr" | "en") {
  const [messages, setMessages] = useState<SiteMessage[]>(restoredMessages);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<false | "busy" | "error">(false);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      if (messages.length > 1) localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* Private browsing or device storage quota. */ }
  }, [messages]);

  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);

  const clearChat = () => {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setFailed(false);
    setMessages([WELCOME_MESSAGE]);
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* Optional storage. */ }
  };

  const sendMessage = async (content: string, retry = false) => {
    const text = content.trim();
    if (!text || text.length > MAX_MESSAGE_LENGTH || active.current) return;
    const request = new AbortController();
    active.current = request;
    const history = retry ? messages : [...messages, { role: "user" as const, content: text }];
    setMessages(history);
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/chat", {
        method: "POST", signal: AbortSignal.any([request.signal, AbortSignal.timeout(55_000)]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: requestMessages(history.slice(1)), currentPage: pathname, language, sessionId: getSessionId(),
        }),
      });
      if (res.status === 429) {
        if (active.current === request) setFailed("busy");
        return;
      }
      const data = await res.json();
      if (!res.ok || typeof data.content !== "string" || !data.content.trim()) throw new Error("Chat unavailable");
      if (active.current === request) setMessages([...history, { role: "assistant", content: data.content }]);
    } catch {
      if (active.current === request) setFailed("error");
    } finally {
      if (active.current === request) {
        active.current = null;
        setLoading(false);
      }
    }
  };

  return {
    messages, loading, failed, sendMessage, clearChat,
    hasConversation: messages.some(m => m.role === "user"),
    retry: () => failed && sendMessage(messages[messages.length - 1].content, true),
  };
}
