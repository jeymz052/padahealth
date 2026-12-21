import { NextResponse } from "next/server";
import {
  generateChatbotReply,
  type ChatbotHistoryItem,
} from "@/lib/chatbot/engine";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      message?: unknown;
      history?: unknown;
    } | null;

    const message =
      typeof body?.message === "string" ? body.message.trim() : "";

    if (!message) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 }
      );
    }

    if (message.length > 1000) {
      return NextResponse.json(
        { error: "Message is too long (max 1000 characters)." },
        { status: 400 }
      );
    }

    const history: ChatbotHistoryItem[] = Array.isArray(body?.history)
      ? body.history
          .filter(
            (item): item is { role: "user" | "assistant"; content: string } =>
              Boolean(item) &&
              typeof item === "object" &&
              ((item as { role?: unknown }).role === "user" ||
                (item as { role?: unknown }).role === "assistant") &&
              typeof (item as { content?: unknown }).content === "string"
          )
          .slice(-8)
      : [];

    const reply = await generateChatbotReply(message, "web", history);
    return NextResponse.json({ reply });
  } catch (err) {
    console.error("[/api/chatbot] error:", err);
    return NextResponse.json(
      { error: "Unable to process message right now." },
      { status: 500 }
    );
  }
}
