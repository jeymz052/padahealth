"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircleMore, X } from "lucide-react";

interface ChatMessage {
  id: number;
  sender: "bot" | "user";
  text: string;
  showBookLink?: boolean;
}

const QUICK_REPLIES = [
  "What services do you offer?",
  "How much does it cost?",
  "How do I book?",
];

function getBotReply(input: string): { text: string; showBookLink?: boolean } {
  const q = input.toLowerCase();

  if (
    q.includes("emergency") ||
    q.includes("chest pain") ||
    q.includes("bleeding") ||
    q.includes("can't breathe")
  ) {
    return {
      text: "If you are experiencing a medical emergency, please go to the nearest emergency room or call local emergency services immediately. Online consultations are for non-emergency care.",
    };
  }

  if (
    q.includes("cost") ||
    q.includes("price") ||
    q.includes("fee") ||
    q.includes("how much")
  ) {
    return {
      text: "Our rates are ₱400 for a General Physician (GP) consultation, ₱800 for Specialists (Internal Medicine, Pediatrics, OB-GYN), and +₱200 if you need a Medical Certificate.",
      showBookLink: true,
    };
  }

  if (
    q.includes("book") ||
    q.includes("schedule") ||
    q.includes("appointment") ||
    q.includes("slot")
  ) {
    return {
      text: "You can book 24/7 in 15-minute intervals (at least 1 hour ahead). Sign in or create an account, choose your consultation type & doctor (or Next Available), and pick Chat or Video.",
      showBookLink: true,
    };
  }

  if (
    q.includes("service") ||
    q.includes("offer") ||
    q.includes("doctor") ||
    q.includes("cert")
  ) {
    return {
      text: "PADA Health offers 24/7 Online Consultations (GP & Specialists via Chat or Video), clinically assessed Medical Certificates (+₱200 with online verification), e-Prescriptions, and Follow-up Care.",
      showBookLink: true,
    };
  }

  if (
    q.includes("location") ||
    q.includes("where") ||
    q.includes("address") ||
    q.includes("hours")
  ) {
    return {
      text: "Our main hub is at Livingstone Tower, Mandaluyong, Manila, and our online clinic operates 24 hours a day across the Philippines.",
    };
  }

  return {
    text: "Thanks for reaching out! Our PRC-licensed doctors are available 24/7 (₱400 GP · ₱800 Specialist · +₱200 Med Cert). Would you like to book a consultation now?",
    showBookLink: true,
  };
}

export default function FloatingChatbot() {
  const [open, setOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(true);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "bot",
      text: "Hi! Are you here for online consult?",
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      sender: "user",
      text: trimmed,
    };

    const reply = getBotReply(trimmed);
    const botMsg: ChatMessage = {
      id: Date.now() + 1,
      sender: "bot",
      text: reply.text,
      showBookLink: reply.showBookLink,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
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
              <span className="text-sm font-bold tracking-tight">
                PADA Health
              </span>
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
                  {msg.showBookLink && (
                    <Link
                      href="/auth"
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#006B5F] underline"
                    >
                      <span>Book a consultation</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>
            ))}

            {/* Quick Reply Pills (shown right after initial greeting) */}
            {messages.length === 1 && (
              <div className="mt-1 flex flex-col items-end gap-2">
                {QUICK_REPLIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="rounded-full border border-[#008B8B]/55 bg-white px-3.5 py-1.5 text-xs font-medium text-[#006B5F] transition hover:bg-[#E6F4F1]"
                  >
                    {q}
                  </button>
                ))}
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
                disabled={!input.trim()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F1F4F6] text-[#006B5F] transition hover:bg-[#E6F4F1] disabled:opacity-45"
                aria-label="Send message"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
            <p className="mt-1.5 text-center text-[10px] text-[#7E98A5]">
              PADA Health Care Assistant
            </p>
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
