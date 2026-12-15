export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "1482031437440836";

type FbqCommand = "init" | "track" | "trackCustom";

export interface MetaUserData {
  email?: string;
  phone?: string;
  fullName?: string;
}

export interface MetaEventOptions {
  params?: Record<string, unknown>;
  userData?: MetaUserData;
  eventId?: string;
}

declare global {
  interface Window {
    fbq?: (
      command: FbqCommand,
      eventOrPixelId: string,
      params?: Record<string, unknown>,
      options?: { eventID?: string }
    ) => void;
    _fbq?: unknown;
    __metaInitialPageViewId?: string;
  }
}

export function generateMetaEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sendCapiFromBrowser(payload: {
  eventName: string;
  eventId: string;
  customData?: Record<string, unknown>;
  userData?: MetaUserData;
}) {
  if (typeof window === "undefined") return;

  void fetch("/api/meta/capi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      eventName: payload.eventName,
      eventId: payload.eventId,
      eventSourceUrl: window.location.href,
      customData: payload.customData,
      userData: payload.userData,
    }),
  }).catch(() => {
    // Never break user flows if analytics endpoint fails
  });
}

export function trackPageView() {
  if (typeof window === "undefined") return;
  const eventId = generateMetaEventId();

  if (typeof window.fbq === "function") {
    window.fbq("track", "PageView", {}, { eventID: eventId });
  }

  sendCapiFromBrowser({
    eventName: "PageView",
    eventId,
  });
}

export function trackMetaEvent(
  eventName: string,
  options?: MetaEventOptions
) {
  if (typeof window === "undefined") return;
  const eventId = options?.eventId ?? generateMetaEventId();

  if (typeof window.fbq === "function") {
    window.fbq("track", eventName, options?.params ?? {}, { eventID: eventId });
  }

  sendCapiFromBrowser({
    eventName,
    eventId,
    customData: options?.params,
    userData: options?.userData,
  });
}

export function trackMetaCustomEvent(
  eventName: string,
  options?: MetaEventOptions
) {
  if (typeof window === "undefined") return;
  const eventId = options?.eventId ?? generateMetaEventId();

  if (typeof window.fbq === "function") {
    window.fbq("trackCustom", eventName, options?.params ?? {}, {
      eventID: eventId,
    });
  }

  sendCapiFromBrowser({
    eventName,
    eventId,
    customData: options?.params,
    userData: options?.userData,
  });
}
