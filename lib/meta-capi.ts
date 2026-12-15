import crypto from "node:crypto";

const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "1482031437440836";
const META_GRAPH_VERSION = "v21.0";

export interface MetaCapiUserDataInput {
  email?: string;
  phone?: string;
  fullName?: string;
  clientIpAddress?: string;
  clientUserAgent?: string;
  fbp?: string;
  fbc?: string;
}

export interface MetaCapiEventInput {
  eventName: string;
  eventId: string;
  eventSourceUrl?: string;
  eventTime?: number;
  userData?: MetaCapiUserDataInput;
  customData?: Record<string, unknown>;
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  // Normalize Philippine local mobile numbers (09xxxxxxxxx -> 639xxxxxxxxx)
  if (digits.length === 11 && digits.startsWith("0")) {
    return `63${digits.slice(1)}`;
  }
  return digits;
}

function buildUserData(input?: MetaCapiUserDataInput): Record<string, unknown> {
  const userData: Record<string, unknown> = {};
  if (!input) return userData;

  if (input.clientIpAddress) {
    userData.client_ip_address = input.clientIpAddress;
  }
  if (input.clientUserAgent) {
    userData.client_user_agent = input.clientUserAgent;
  }
  if (input.fbp) {
    userData.fbp = input.fbp;
  }
  if (input.fbc) {
    userData.fbc = input.fbc;
  }

  const email = input.email?.trim().toLowerCase();
  if (email) {
    userData.em = [sha256(email)];
  }

  const phone = input.phone ? normalizePhone(input.phone) : "";
  if (phone) {
    userData.ph = [sha256(phone)];
  }

  const fullName = input.fullName?.trim().toLowerCase();
  if (fullName) {
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts[0]) {
      userData.fn = [sha256(parts[0])];
    }
    if (parts.length > 1) {
      userData.ln = [sha256(parts[parts.length - 1])];
    }
  }

  return userData;
}

export async function sendMetaCapiEvent(
  event: MetaCapiEventInput
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const accessToken = process.env.META_CONVERSIONS_API_TOKEN?.trim();
  if (!accessToken) {
    return { ok: false, skipped: true, error: "META_CONVERSIONS_API_TOKEN not set" };
  }

  const eventTime = event.eventTime ?? Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: event.eventName,
        event_time: eventTime,
        event_id: event.eventId,
        action_source: "website",
        ...(event.eventSourceUrl
          ? { event_source_url: event.eventSourceUrl }
          : {}),
        user_data: buildUserData(event.userData),
        ...(event.customData && Object.keys(event.customData).length > 0
          ? { custom_data: event.customData }
          : {}),
      },
    ],
  };

  const testEventCode = process.env.META_TEST_EVENT_CODE?.trim();
  if (testEventCode) {
    payload.test_event_code = testEventCode;
  }

  const url = `https://graph.facebook.com/${META_GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(accessToken)}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error("[Meta CAPI] Error response:", res.status, errorText);
      return { ok: false, error: `HTTP ${res.status}: ${errorText}` };
    }

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[Meta CAPI] Request failed:", message);
    return { ok: false, error: message };
  }
}
