import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  DEFAULT_QUICK_REPLIES,
  SITE_URL,
  generateChatbotReply,
  type ChatbotHistoryItem,
} from "@/lib/chatbot/engine";

// Lightweight in-memory conversation history & first name cache per Meta PSID
const metaSenderHistory = new Map<string, ChatbotHistoryItem[]>();
const metaSenderFirstNames = new Map<string, string>();

async function fetchMetaSenderFirstName(
  senderId: string
): Promise<string | undefined> {
  const cached = metaSenderFirstNames.get(senderId);
  if (cached) return cached;

  const pageAccessToken = process.env.META_PAGE_ACCESS_TOKEN?.trim();
  if (!pageAccessToken) return undefined;

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(senderId)}?fields=first_name&access_token=${encodeURIComponent(pageAccessToken)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as { first_name?: string };
    const firstName = data.first_name?.trim();
    if (firstName) {
      metaSenderFirstNames.set(senderId, firstName);
      return firstName;
    }
  } catch {
    // Optional personalization only
  }
  return undefined;
}

interface MetaMessagingEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    quick_reply?: { payload?: string };
  };
  postback?: {
    title?: string;
    payload?: string;
  };
}

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    id?: string;
    messaging?: MetaMessagingEvent[];
  }>;
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null) {
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const expectedHash = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");
  const providedHash = signatureHeader.slice("sha256=".length);

  if (expectedHash.length !== providedHash.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(expectedHash, "utf8"),
    Buffer.from(providedHash, "utf8")
  );
}

function formatMetaQuickReply(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("service")) return "Services & Rates";
  if (lower.includes("cost") || lower.includes("much")) return "Consultation Cost";
  if (lower.includes("book")) return "How to Book";
  if (lower.includes("meta") || lower.includes("messenger")) return "Inquire Here";
  return title.slice(0, 20);
}

async function sendMetaMessengerReply(
  recipientId: string,
  text: string,
  showBookLink: boolean,
  quickReplies: string[]
) {
  const pageAccessToken = process.env.META_PAGE_ACCESS_TOKEN?.trim();
  if (!pageAccessToken) {
    console.warn("[meta/webhook] META_PAGE_ACCESS_TOKEN is not configured.");
    return;
  }

  const formattedQuickReplies = quickReplies.slice(0, 3).map((title) => ({
    content_type: "text",
    title: formatMetaQuickReply(title),
    payload: title,
  }));

  const messagePayload = showBookLink
    ? {
        attachment: {
          type: "template",
          payload: {
            template_type: "button",
            text: text.slice(0, 640),
            buttons: [
              {
                type: "web_url",
                url: `${SITE_URL}/?book=1`,
                title: "Book on PADA Health",
                webview_height_ratio: "full",
              },
              {
                type: "web_url",
                url: SITE_URL,
                title: "Visit Website",
                webview_height_ratio: "full",
              },
            ],
          },
        },
        quick_replies: formattedQuickReplies,
      }
    : {
        text: text.slice(0, 2000),
        quick_replies: formattedQuickReplies,
      };

  const res = await fetch(
    `https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(pageAccessToken)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: recipientId },
        messaging_type: "RESPONSE",
        message: messagePayload,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[meta/webhook] Graph API send error:", res.status, errText);
  }
}

/**
 * Meta Webhook verification endpoint (GET).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();

  if (
    mode === "subscribe" &&
    expectedToken &&
    token === expectedToken &&
    challenge
  ) {
    return new Response(challenge, { status: 200 });
  }

  return NextResponse.json(
    { error: "Webhook verification failed." },
    { status: 403 }
  );
}

/**
 * Meta Messenger AI Chatbot webhook handler (POST).
 * Answers inquiries via the shared AI engine and redirects users to the website.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256");

    if (!verifyMetaSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid signature." }, { status: 403 });
    }

    const body = JSON.parse(rawBody) as MetaWebhookBody;
    if (body.object !== "page") {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    for (const entry of body.entry ?? []) {
      for (const event of entry.messaging ?? []) {
        if (event.message?.is_echo) continue;

        const senderId = event.sender?.id;
        if (!senderId) continue;

        const incomingText =
          event.message?.quick_reply?.payload ||
          event.message?.text ||
          event.postback?.payload ||
          event.postback?.title;

        if (!incomingText) continue;

        const firstName = await fetchMetaSenderFirstName(senderId);
        const history = metaSenderHistory.get(senderId) ?? [];
        const reply = await generateChatbotReply(
          incomingText,
          "meta",
          history,
          firstName
        );
        metaSenderHistory.set(senderId, [
          ...history.slice(-6),
          { role: "user", content: incomingText },
          { role: "assistant", content: reply.text },
        ]);

        await sendMetaMessengerReply(
          senderId,
          reply.text,
          Boolean(reply.showBookLink),
          reply.quickReplies ?? DEFAULT_QUICK_REPLIES
        );
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error("[meta/webhook] error:", err);
    return NextResponse.json({ received: true }, { status: 200 });
  }
}
