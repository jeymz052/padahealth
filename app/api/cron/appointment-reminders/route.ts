import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { dispatchAppointmentNotification } from "@/lib/notifications/dispatch";

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;

  const { searchParams } = new URL(request.url);
  return searchParams.get("secret") === secret;
}

function getStartOfTodayManilaIso(now: Date): string {
  const manilaDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${manilaDay}T00:00:00+08:00`).toISOString();
}

async function handleReminderSweep(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Missing Supabase service role configuration." },
      { status: 500 }
    );
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey);

  const now = new Date();
  const windowEnd = new Date(now.getTime() + 6 * 60 * 1000); // next 6 minutes
  const startOfTodayManila = getStartOfTodayManilaIso(now);

  // 1. Send 5-minute pre-consultation reminders
  const { data: dueAppointments, error } = await admin
    .from("appointments")
    .select("id, appointment_number, scheduled_at")
    .in("status", ["confirmed", "assigned_to_doctor", "rescheduled"])
    .is("reminder_5m_sent_at", null)
    .gte("scheduled_at", now.toISOString())
    .lte("scheduled_at", windowEnd.toISOString());

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const list = dueAppointments ?? [];
  const processed: Array<{ id: string; appointment_number: string; ok: boolean }> =
    [];

  for (const appt of list) {
    // Claim the row atomically so overlapping cron runs never double-send
    const { data: claimed } = await admin
      .from("appointments")
      .update({ reminder_5m_sent_at: new Date().toISOString() })
      .eq("id", appt.id)
      .is("reminder_5m_sent_at", null)
      .select("id")
      .maybeSingle();

    if (!claimed) continue;

    const res = await dispatchAppointmentNotification({
      event: "appointment_reminder_5m",
      appointmentId: appt.id,
    });

    processed.push({
      id: appt.id,
      appointment_number: appt.appointment_number,
      ok: !res.error,
    });
  }

  // 2. End-of-day auto-completion: any active paid/confirmed appointment from a
  // previous Manila calendar day is automatically marked completed ("done").
  const { data: pastDueAppointments } = await admin
    .from("appointments")
    .select("id, appointment_number")
    .in("status", ["confirmed", "assigned_to_doctor", "ongoing", "rescheduled"])
    .lt("scheduled_at", startOfTodayManila);

  const autoCompleted: Array<{ id: string; appointment_number: string }> = [];
  for (const appt of pastDueAppointments ?? []) {
    const nowIso = new Date().toISOString();
    const { data: marked } = await admin
      .from("appointments")
      .update({
        status: "completed",
        completed_at: nowIso,
      })
      .eq("id", appt.id)
      .in("status", ["confirmed", "assigned_to_doctor", "ongoing", "rescheduled"])
      .select("id")
      .maybeSingle();

    if (!marked) continue;

    await dispatchAppointmentNotification({
      event: "consultation_completed",
      appointmentId: appt.id,
    });
    autoCompleted.push({
      id: appt.id,
      appointment_number: appt.appointment_number,
    });
  }

  return NextResponse.json({
    ok: true,
    checkedAt: now.toISOString(),
    sentCount: processed.length,
    processed,
    autoCompletedCount: autoCompleted.length,
    autoCompleted,
  });
}

export async function GET(request: Request) {
  return handleReminderSweep(request);
}

export async function POST(request: Request) {
  return handleReminderSweep(request);
}
