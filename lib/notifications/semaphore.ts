/**
 * Semaphore SMS integration (Philippines).
 * Docs: https://semaphore.co/docs
 */

export interface SendSemaphoreSmsInput {
  to: string;
  message: string;
}

export interface SendSemaphoreSmsResult {
  status: "sent" | "skipped" | "failed";
  messageId?: string;
  error?: string;
}

/**
 * Normalizes Philippine mobile numbers into Semaphore-compatible format
 * (e.g. "09171234567" or "639171234567"). Returns null if invalid.
 */
export function normalizePhilippineMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("639") && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith("09") && digits.length === 11) {
    return `63${digits.slice(1)}`;
  }
  if (digits.startsWith("9") && digits.length === 10) {
    return `63${digits}`;
  }
  // Fallback for other E.164-like numbers (10-15 digits)
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export async function sendSemaphoreSms(
  input: SendSemaphoreSmsInput
): Promise<SendSemaphoreSmsResult> {
  const apiKey = process.env.SEMAPHORE_API_KEY?.trim();
  if (!apiKey) {
    return { status: "skipped", error: "SEMAPHORE_API_KEY not configured" };
  }

  const number = normalizePhilippineMobile(input.to);
  if (!number) {
    return { status: "skipped", error: "Invalid or missing mobile number" };
  }

  const senderName = process.env.SEMAPHORE_SENDER_NAME?.trim();

  try {
    const params = new URLSearchParams({
      apikey: apiKey,
      number,
      message: input.message,
    });
    if (senderName) {
      params.set("sendername", senderName);
    }

    const res = await fetch("https://api.semaphore.co/api/v4/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const errMsg =
        (data && typeof data === "object" && "message" in data
          ? String((data as { message?: unknown }).message)
          : null) || `Semaphore HTTP ${res.status}`;
      return { status: "failed", error: errMsg };
    }

    const first = Array.isArray(data) ? data[0] : data;
    const messageId =
      first && typeof first === "object" && "message_id" in first
        ? String((first as { message_id?: unknown }).message_id)
        : undefined;

    return { status: "sent", messageId };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Semaphore request failed",
    };
  }
}
