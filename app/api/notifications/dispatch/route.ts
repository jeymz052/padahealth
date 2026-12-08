import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { requireUserProfile } from "@/lib/auth/getCurrentProfile";
import { dispatchAppointmentNotification } from "@/lib/notifications/dispatch";
import type {
  AppointmentNotificationEvent,
  DispatchNotificationPayload,
} from "@/lib/notifications/types";

const ALLOWED_EVENTS: AppointmentNotificationEvent[] = [
  "booking_created",
  "payment_verified",
  "booking_updated",
  "reschedule_requested",
  "reschedule_decision",
  "appointment_cancelled",
  "consultation_link_ready",
  "appointment_reminder_5m",
  "consultation_started",
  "consultation_completed",
];

export async function POST(request: Request) {
  try {
    const { profile } = await requireUserProfile();

    const body = (await request.json()) as Partial<DispatchNotificationPayload>;
    const event = body.event;
    const appointmentId = body.appointmentId?.trim();

    if (!event || !ALLOWED_EVENTS.includes(event) || !appointmentId) {
      return NextResponse.json(
        { error: "Valid event and appointmentId are required." },
        { status: 400 }
      );
    }

    // Verify caller has permission on this appointment (patient owns it or user is staff)
    const isStaff = ["doctor", "secretary", "super_admin"].includes(
      profile.role
    );

    if (!isStaff) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !serviceKey) {
        return NextResponse.json(
          { error: "Server missing Supabase configuration." },
          { status: 500 }
        );
      }

      const admin = createSupabaseAdmin(supabaseUrl, serviceKey);
      const { data: appt } = await admin
        .from("appointments")
        .select("patient_id")
        .eq("id", appointmentId)
        .maybeSingle();

      if (!appt || appt.patient_id !== profile.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const { results, error } = await dispatchAppointmentNotification({
      event,
      appointmentId,
      decision: body.decision,
      reason: body.reason,
    });

    if (error) {
      return NextResponse.json({ error, results }, { status: 400 });
    }

    return NextResponse.json({ ok: true, results });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to dispatch notification",
      },
      { status: 500 }
    );
  }
}
