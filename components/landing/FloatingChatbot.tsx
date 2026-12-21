"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  MessageCircleMore,
  X,
} from "lucide-react";
import {
  DEFAULT_QUICK_REPLIES,
  META_MESSENGER_URL,
  getInHouseBotReply,
} from "@/lib/chatbot/engine";

interface ChatMessage {
  id: number;
  sender: "bot" | "user";
  text: string;
  showBookLink?: boolean;
  showMetaLink?: boolean;
}

export default function FloatingChatbot({
  onOpenBooking,
}: {
  onOpenBooking?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(true);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "bot",
      text: "Hi! Are you here for online consult?",
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(2);
  const getNextId = () => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    return id;
  };

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, isTyping]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;

    const userMsg: ChatMessage = {
      id: getNextId(),
      sender: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text,
      }));

      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      });

      const data = res.ok
        ? ((await res.json()) as {
            reply?: {
              text: string;
              showBookLink?: boolean;
              showMetaLink?: boolean;
            };
          })
        : null;

      const reply = data?.reply ?? getInHouseBotReply(trimmed, "web");

      setMessages((prev) => [
        ...prev,
        {
          id: getNextId(),
          sender: "bot",
          text: reply.text,
          showBookLink: reply.showBookLink,
          showMetaLink: reply.showMetaLink,
        },
      ]);
    } catch {
      const fallback = getInHouseBotReply(trimmed, "web");
      setMessages((prev) => [
        ...prev,
        {
          id: getNextId(),
          sender: "bot",
          text: fallback.text,
          showBookLink: fallback.showBookLink,
          showMetaLink: fallback.showMetaLink,
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end gap-3">
      {/* Chat Popup Window */}
      {open && (
        <div className="w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#0F2D4A]/12 bg-white shadow-[0_20px_50px_rgba(11,59,83,0.22)]">
          {/* Header */}
          <div className="flex items-center justify-between bg-[#008B8B] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                P
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold leading-tight tracking-tight">
                  PADA Health
                </span>
                <span className="text-[10px] text-white/80">
                  In-House AI Assistant
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-white/85 transition hover:bg-white/15 hover:text-white"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages Area */}
          <div
            ref={listRef}
            className="flex h-72 flex-col gap-3 overflow-y-auto bg-white p-4"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-[#008B8B] text-white"
                      : "bg-[#F1F4F6] text-[#0D1E24]"
                  }`}
                >
                  <p>{msg.text}</p>
                  {(msg.showBookLink || msg.showMetaLink) && (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {msg.showBookLink &&
                        (onOpenBooking ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onOpenBooking();
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[#006B5F] underline"
                          >
                            <span>Book a consultation</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <Link
                            href="/?book=1"
                            className="inline-flex items-center gap-1 font-semibold text-[#006B5F] underline"
                          >
                            <span>Book a consultation</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        ))}
                      {msg.showMetaLink && (
                        <a
                          href={META_MESSENGER_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#0084FF] underline"
                        >
                          <span>Inquire on Meta</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-start">
                <div className="rounded-2xl bg-[#F1F4F6] px-3.5 py-2 text-xs text-[#61727A]">
                  Typing...
                </div>
              </div>
            )}

            {/* Quick Reply Pills (shown right after initial greeting) */}
            {messages.length === 1 && (
              <div className="mt-1 flex flex-col items-end gap-2">
                {DEFAULT_QUICK_REPLIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-full border border-[#008B8B]/55 bg-white px-3.5 py-1.5 text-xs font-medium text-[#006B5F] transition hover:bg-[#E6F4F1]"
                  >
                    {q}
                  </button>
                ))}
                <a
                  href={META_MESSENGER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#0084FF]/45 bg-[#F0F7FF] px-3.5 py-1.5 text-xs font-medium text-[#0068CC] transition hover:bg-[#E0EFFF]"
                >
                  <span>Inquire on Meta Messenger</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <div className="border-t border-[#E6EEF2] bg-white px-3 pt-2.5 pb-2">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 rounded-full border border-[#008B8B]/50 bg-white px-3.5 py-2 text-xs text-[#0D1E24] outline-none placeholder:text-[#8CA3AE] focus:border-[#008B8B]"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F1F4F6] text-[#006B5F] transition hover:bg-[#E6F4F1] disabled:opacity-45"
                aria-label="Send message"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
            <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-[#7E98A5]">
              <span>Powered by PADA Health AI</span>
              <a
                href={META_MESSENGER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#006B5F] hover:underline"
              >
                <span>Meta Messenger</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Teaser Pill + Floating Button */}
      <div className="flex items-center gap-2.5">
        {!open && showTeaser && (
          <div className="flex items-center gap-2 rounded-xl border border-[#0F2D4A]/10 bg-white px-3.5 py-2 text-xs font-medium text-[#0D1E24] shadow-[0_8px_24px_rgba(11,59,83,0.14)]">
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setShowTeaser(false);
              }}
              className="text-left hover:text-[#006B5F]"
            >
              Hi! Are you here for online consult?
            </button>
            <button
              type="button"
              onClick={() => setShowTeaser(false)}
              className="text-[#8CA3AE] hover:text-[#0D1E24]"
              aria-label="Dismiss prompt"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            setShowTeaser(false);
          }}
          aria-label={open ? "Close chat assistant" : "Open chat assistant"}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#008B8B] text-white ring-4 ring-[#008B8B]/20 shadow-[0_10px_25px_rgba(0,139,139,0.35)] transition hover:scale-105 hover:bg-[#007373]"
        >
          {open ? (
            <X className="h-6 w-6" />
          ) : (
            <MessageCircleMore className="h-6 w-6" />
          )}
        </button>
      </div>
    </div>
  );
}
