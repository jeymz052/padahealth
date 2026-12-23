export type AppointmentNotificationEvent =
  | "booking_created"
  | "payment_verified"
  | "booking_updated"
  | "reschedule_requested"
  | "reschedule_decision"
  | "appointment_cancelled"
  | "consultation_link_ready"
  | "appointment_reminder_5m"
  | "consultation_started"
  | "consultation_completed";

export interface DispatchNotificationPayload {
  event: AppointmentNotificationEvent;
  appointmentId: string;
  /** Optional extra context for specific events */
  decision?: "approved" | "rejected";
  reason?: string;
  /** True when submitted via guest booking flow without signing in */
  isGuestBooking?: boolean;
}

export interface ChannelSendResult {
  channel: "email" | "sms";
  recipientId: string;
  target: string;
  status: "sent" | "skipped" | "failed";
  providerId?: string;
  error?: string;
}
