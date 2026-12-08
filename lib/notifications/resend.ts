import { Resend } from "resend";

export interface SendResendEmailInput {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

export interface SendResendEmailResult {
  status: "sent" | "skipped" | "failed";
  messageId?: string;
  error?: string;
}

let cachedResend: Resend | null = null;

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedResend) {
    cachedResend = new Resend(apiKey);
  }
  return cachedResend;
}

export async function sendResendEmail(
  input: SendResendEmailInput
): Promise<SendResendEmailResult> {
  const client = getResendClient();
  if (!client) {
    return { status: "skipped", error: "RESEND_API_KEY not configured" };
  }

  const to = input.to.trim();
  if (!to) {
    return { status: "skipped", error: "Missing recipient email" };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Pada Health <notifications@padahealth.ph>";

  try {
    const { data, error } = await client.emails.send({
      from,
      to,
      subject: input.subject,
      html: input.html,
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });

    if (error) {
      return { status: "failed", error: error.message };
    }

    return { status: "sent", messageId: data?.id };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Resend request failed",
    };
  }
}
