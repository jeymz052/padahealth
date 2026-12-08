import type { DispatchNotificationPayload } from "./types";

/**
 * Non-blocking client helper to dispatch Email (Resend) & SMS (Semaphore)
 * notifications after an appointment mutation succeeds.
 */
export function triggerAppointmentNotification(
  payload: DispatchNotificationPayload
): void {
  void fetch("/api/notifications/dispatch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch((err) => {
    console.warn("[notifications] Failed to dispatch notification:", err);
  });
}
