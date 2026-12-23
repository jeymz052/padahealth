import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import {
  getSiteBaseUrl,
  renderPadaHealthEmail,
  type EmailBadgeTone,
  type EmailDetailRow,
} from "./emailTemplate";
import { sendResendEmail } from "./resend";
import { sendSemaphoreSms, type SendSemaphoreSmsResult } from "./semaphore";
import type {
  AppointmentNotificationEvent,
  ChannelSendResult,
  DispatchNotificationPayload,
} from "./types";

interface ProfileContact {
  id: string;
  role: string;
  has_admin_access?: boolean;
  full_name: string;
  email: string;
  mobile_number: string | null;
  is_active: boolean;
}

interface AppointmentRecord {
  id: string;
  appointment_number: string;
  patient_id: string;
  doctor_id: string | null;
  consultation_type: string;
  consultation_method: string;
  scheduled_at: string;
  requested_reschedule_at: string | null;
  reschedule_reason: string | null;
  cancellation_reason: string | null;
  status: string;
  payment_status: string;
  total_amount: number | null;
  consultation_link: string | null;
}

interface NotificationTarget {
  recipient: ProfileContact;
  notificationType: string;
  subject: string;
  badgeText: string;
  badgeTone: EmailBadgeTone;
  heading: string;
  intro: string;
  details: EmailDetailRow[];
  noteBox?: { title: string; body: string };
  ctaLabel: string;
  ctaUrl: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  smsMessage: string;
}

function formatManilaDateTime(iso: string | null | undefined): string {
  if (!iso) return "To be scheduled";
  try {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatMethodLabel(method: string): string {
  switch (method) {
    case "video":
      return "Video Consultation";
    case "chat":
      return "Chat Consultation";
    case "in_person":
      return "In-Person Visit";
    default:
      return formatStatusLabel(method);
  }
}

function buildTargets(
  event: AppointmentNotificationEvent,
  appt: AppointmentRecord,
  patient: ProfileContact,
  doctor: ProfileContact | null,
  staffList: ProfileContact[],
  payload: DispatchNotificationPayload
): NotificationTarget[] {
  const siteUrl = getSiteBaseUrl();
  const patientPortalUrl = `${siteUrl}/dashboard/patient/appointments`;
  const doctorPortalUrl = `${siteUrl}/dashboard/doctor/consultations`;
  const secretaryPortalUrl = `${siteUrl}/dashboard/secretary/bookings`;
  const adminPortalUrl = `${siteUrl}/dashboard/admin/appointments`;

  const formattedSchedule = formatManilaDateTime(appt.scheduled_at);
  const doctorDisplay = doctor ? `Dr. ${doctor.full_name}` : "Next Available Doctor";
  const baseDetails: EmailDetailRow[] = [
    { label: "Reference #", value: appt.appointment_number },
    { label: "Patient", value: patient.full_name },
    { label: "Doctor", value: doctorDisplay },
    { label: "Schedule", value: `${formattedSchedule} (PHT)` },
    { label: "Method", value: formatMethodLabel(appt.consultation_method) },
    { label: "Status", value: formatStatusLabel(appt.status) },
  ];

  const targets: NotificationTarget[] = [];

  switch (event) {
    case "booking_created": {
      targets.push({
        recipient: patient,
        notificationType: "booking_confirmation",
        subject: `Booking Received (${appt.appointment_number}) — Pada Health`,
        badgeText: "Booking Received",
        badgeTone: "info",
        heading: "We received your appointment booking",
        intro: `Your ${appt.consultation_type} booking has been submitted and is currently pending payment verification.`,
        details: baseDetails,
        ctaLabel: "View My Appointment",
        ctaUrl: patientPortalUrl,
        smsMessage: payload.isGuestBooking
          ? `Pada Health: Hi ${patient.full_name}, we received your booking ${appt.appointment_number} for ${formattedSchedule}. We will notify you once payment is verified.\n\nIn the meantime, please create your free PADA health account on padahealth.ph in order to download your prescription or medical documents.`
          : `Pada Health: Hi ${patient.full_name}, we received your booking ${appt.appointment_number} for ${formattedSchedule}. We will notify you once payment is verified.`,
      });

      if (doctor) {
        targets.push({
          recipient: doctor,
          notificationType: "new_booking",
          subject: `New Booking ${appt.appointment_number} — Pada Health`,
          badgeText: "New Booking",
          badgeTone: "info",
          heading: "New patient appointment booked",
          intro: `${patient.full_name} has booked a ${appt.consultation_type} consultation with you.`,
          details: baseDetails,
          ctaLabel: "Open Consultations",
          ctaUrl: doctorPortalUrl,
          smsMessage: `Pada Health: New booking ${appt.appointment_number} from ${patient.full_name} on ${formattedSchedule}.`,
        });
      }

      for (const staff of staffList) {
        if (doctor && staff.id === doctor.id) continue;
        targets.push({
          recipient: staff,
          notificationType: "secretary_alert",
          subject: `New Patient Booking ${appt.appointment_number} — Pada Health`,
          badgeText: "Action Needed",
          badgeTone: "warning",
          heading: "New patient booking submitted",
          intro: `${patient.full_name} submitted booking ${appt.appointment_number}. Please review payment proof and confirm.`,
          details: baseDetails,
          ctaLabel: "Review Booking",
          ctaUrl:
            staff.role === "super_admin" || staff.has_admin_access
              ? adminPortalUrl
              : secretaryPortalUrl,
          smsMessage: `Pada Health Alert: New booking ${appt.appointment_number} by ${patient.full_name} (${formattedSchedule}). Please verify payment.`,
        });
      }
      break;
    }

    case "payment_verified": {
      targets.push({
        recipient: patient,
        notificationType: "payment_verified",
        subject: `Payment Verified & Confirmed (${appt.appointment_number}) — Pada Health`,
        badgeText: "Confirmed",
        badgeTone: "success",
        heading: "Your payment is verified!",
        intro: `Great news — your payment for appointment ${appt.appointment_number} has been verified and your consultation is now ${formatStatusLabel(appt.status)}.`,
        details: baseDetails,
        ctaLabel: "Open Patient Portal",
        ctaUrl: patientPortalUrl,
        ...(appt.consultation_link
          ? {
              secondaryCtaLabel: "Join Consultation Link",
              secondaryCtaUrl: appt.consultation_link,
            }
          : {}),
        smsMessage: `Pada Health: Payment verified for ${appt.appointment_number}! Your consultation with ${doctorDisplay} on ${formattedSchedule} is confirmed.`,
      });

      if (doctor) {
        targets.push({
          recipient: doctor,
          notificationType: "status_update",
          subject: `Appointment Confirmed (${appt.appointment_number}) — Pada Health`,
          badgeText: "Confirmed",
          badgeTone: "success",
          heading: "Appointment payment verified & confirmed",
          intro: `Payment has been verified for ${patient.full_name}'s consultation (${appt.appointment_number}).`,
          details: baseDetails,
          ctaLabel: "View Schedule",
          ctaUrl: doctorPortalUrl,
          smsMessage: `Pada Health: Appointment ${appt.appointment_number} (${patient.full_name}) on ${formattedSchedule} is now confirmed.`,
        });
      }
      break;
    }

    case "booking_updated": {
      targets.push({
        recipient: patient,
        notificationType: "status_update",
        subject: `Appointment Update (${appt.appointment_number}) — Pada Health`,
        badgeText: formatStatusLabel(appt.status),
        badgeTone:
          appt.status === "cancelled"
            ? "error"
            : appt.status === "confirmed" || appt.status === "assigned_to_doctor"
            ? "success"
            : "info",
        heading: "Your appointment details were updated",
        intro: `Your appointment ${appt.appointment_number} has been updated. Please review your latest consultation details below.`,
        details: baseDetails,
        ctaLabel: "View Appointment",
        ctaUrl: patientPortalUrl,
        ...(appt.consultation_link
          ? {
              secondaryCtaLabel: "Open Consultation Link",
              secondaryCtaUrl: appt.consultation_link,
            }
          : {}),
        smsMessage: `Pada Health: Update on ${appt.appointment_number} — Status: ${formatStatusLabel(appt.status)}, Doctor: ${doctorDisplay}, Schedule: ${formattedSchedule}.`,
      });

      if (doctor) {
        targets.push({
          recipient: doctor,
          notificationType: "doctor_assigned",
          subject: `Appointment Assigned / Updated (${appt.appointment_number}) — Pada Health`,
          badgeText: formatStatusLabel(appt.status),
          badgeTone: "info",
          heading: "Appointment assigned or updated",
          intro: `Appointment ${appt.appointment_number} with ${patient.full_name} is assigned to you (${formatStatusLabel(appt.status)}).`,
          details: baseDetails,
          ctaLabel: "View Consultation",
          ctaUrl: doctorPortalUrl,
          smsMessage: `Pada Health: Appointment ${appt.appointment_number} (${patient.full_name}) on ${formattedSchedule} is ${formatStatusLabel(appt.status)}.`,
        });
      }
      break;
    }

    case "reschedule_requested": {
      const requestedStr = formatManilaDateTime(appt.requested_reschedule_at);
      const reschedDetails: EmailDetailRow[] = [
        ...baseDetails,
        { label: "Requested New Slot", value: `${requestedStr} (PHT)` },
      ];

      targets.push({
        recipient: patient,
        notificationType: "reschedule_requested",
        subject: `Reschedule Request Received (${appt.appointment_number}) — Pada Health`,
        badgeText: "Reschedule Pending",
        badgeTone: "warning",
        heading: "We received your reschedule request",
        intro: `Your request to move appointment ${appt.appointment_number} to ${requestedStr} is pending clinic review.`,
        details: reschedDetails,
        ...(appt.reschedule_reason
          ? { noteBox: { title: "Reason", body: appt.reschedule_reason } }
          : {}),
        ctaLabel: "Check Status",
        ctaUrl: patientPortalUrl,
        smsMessage: `Pada Health: Reschedule request for ${appt.appointment_number} to ${requestedStr} has been received and is pending approval.`,
      });

      for (const staff of staffList) {
        targets.push({
          recipient: staff,
          notificationType: "secretary_alert",
          subject: `Reschedule Request (${appt.appointment_number}) — Pada Health`,
          badgeText: "Reschedule Request",
          badgeTone: "warning",
          heading: "Patient requested a reschedule",
          intro: `${patient.full_name} requested to reschedule ${appt.appointment_number} to ${requestedStr}.`,
          details: reschedDetails,
          ...(appt.reschedule_reason
            ? { noteBox: { title: "Patient Reason", body: appt.reschedule_reason } }
            : {}),
          ctaLabel: "Approve or Reject",
          ctaUrl:
            staff.role === "super_admin" || staff.has_admin_access
              ? adminPortalUrl
              : secretaryPortalUrl,
          smsMessage: `Pada Health Alert: ${patient.full_name} requested to reschedule ${appt.appointment_number} to ${requestedStr}.`,
        });
      }
      break;
    }

    case "reschedule_decision": {
      const approved = payload.decision === "approved";
      targets.push({
        recipient: patient,
        notificationType: "reschedule_decision",
        subject: `Reschedule ${approved ? "Approved" : "Declined"} (${appt.appointment_number}) — Pada Health`,
        badgeText: approved ? "Reschedule Approved" : "Reschedule Declined",
        badgeTone: approved ? "success" : "error",
        heading: approved
          ? "Your reschedule request was approved"
          : "Your reschedule request was declined",
        intro: approved
          ? `Appointment ${appt.appointment_number} is now scheduled for ${formattedSchedule} (PHT).`
          : `Your reschedule request for ${appt.appointment_number} could not be accommodated. Your original schedule (${formattedSchedule}) remains active.`,
        details: baseDetails,
        ctaLabel: "View Appointment",
        ctaUrl: patientPortalUrl,
        smsMessage: approved
          ? `Pada Health: Your reschedule for ${appt.appointment_number} is APPROVED. New schedule: ${formattedSchedule}.`
          : `Pada Health: Your reschedule request for ${appt.appointment_number} was declined. Original schedule (${formattedSchedule}) remains.`,
      });

      if (approved && doctor) {
        targets.push({
          recipient: doctor,
          notificationType: "status_update",
          subject: `Appointment Rescheduled (${appt.appointment_number}) — Pada Health`,
          badgeText: "Rescheduled",
          badgeTone: "info",
          heading: "Patient appointment rescheduled",
          intro: `Appointment ${appt.appointment_number} with ${patient.full_name} has been moved to ${formattedSchedule} (PHT).`,
          details: baseDetails,
          ctaLabel: "View Schedule",
          ctaUrl: doctorPortalUrl,
          smsMessage: `Pada Health: Appointment ${appt.appointment_number} (${patient.full_name}) rescheduled to ${formattedSchedule}.`,
        });
      }
      break;
    }

    case "appointment_cancelled": {
      const reason = payload.reason || appt.cancellation_reason;
      targets.push({
        recipient: patient,
        notificationType: "status_update",
        subject: `Appointment Cancelled (${appt.appointment_number}) — Pada Health`,
        badgeText: "Cancelled",
        badgeTone: "error",
        heading: "Your appointment was cancelled",
        intro: `Appointment ${appt.appointment_number} scheduled for ${formattedSchedule} has been cancelled.`,
        details: baseDetails,
        ...(reason ? { noteBox: { title: "Cancellation Note", body: reason } } : {}),
        ctaLabel: "Book Another Consultation",
        ctaUrl: `${siteUrl}/dashboard/patient/book`,
        smsMessage: `Pada Health: Appointment ${appt.appointment_number} on ${formattedSchedule} has been cancelled.`,
      });

      if (doctor) {
        targets.push({
          recipient: doctor,
          notificationType: "status_update",
          subject: `Appointment Cancelled (${appt.appointment_number}) — Pada Health`,
          badgeText: "Cancelled",
          badgeTone: "error",
          heading: "Patient appointment cancelled",
          intro: `Appointment ${appt.appointment_number} with ${patient.full_name} (${formattedSchedule}) has been cancelled.`,
          details: baseDetails,
          ctaLabel: "Open Consultations",
          ctaUrl: doctorPortalUrl,
          smsMessage: `Pada Health: Appointment ${appt.appointment_number} (${patient.full_name}) on ${formattedSchedule} was cancelled.`,
        });
      }
      break;
    }

    case "consultation_link_ready": {
      const linkAvailable = Boolean(appt.consultation_link);
      targets.push({
        recipient: patient,
        notificationType: "consultation_link_ready",
        subject: `Consultation Link Ready (${appt.appointment_number}) — Pada Health`,
        badgeText: "Link Ready",
        badgeTone: "success",
        heading: "Your consultation link is now available",
        intro: `${doctorDisplay} has prepared your consultation link for ${appt.appointment_number} (${formattedSchedule} PHT). Please proceed to the link 5 minutes before your allotted time.`,
        details: baseDetails,
        noteBox: {
          title: "Reminder",
          body: "Please join 5 minutes before your scheduled time so your consultation starts smoothly.",
        },
        ctaLabel: linkAvailable
          ? "Open Consultation Link"
          : "Open Patient Portal",
        ctaUrl: appt.consultation_link || patientPortalUrl,
        ...(linkAvailable
          ? {
              secondaryCtaLabel: "View Appointment",
              secondaryCtaUrl: patientPortalUrl,
            }
          : {}),
        smsMessage: linkAvailable
          ? `Pada Health: Your consultation link for ${appt.appointment_number} (${formattedSchedule}) is now available: ${appt.consultation_link} — Please proceed 5 mins before your allotted time.`
          : `Pada Health: Your consultation link for ${appt.appointment_number} (${formattedSchedule}) is now available in your portal. Please proceed 5 mins before your allotted time.`,
      });
      break;
    }

    case "appointment_reminder_5m": {
      const linkAvailable = Boolean(appt.consultation_link);
      targets.push({
        recipient: patient,
        notificationType: "appointment_reminder",
        subject: `Starting in 5 Minutes: Consultation (${appt.appointment_number}) — Pada Health`,
        badgeText: "Starts in 5 Mins",
        badgeTone: "warning",
        heading: "Your consultation starts in 5 minutes",
        intro: `Your ${formatMethodLabel(appt.consultation_method).toLowerCase()} with ${doctorDisplay} (${appt.appointment_number}) is scheduled at ${formattedSchedule} (PHT). Your consultation link is available — please proceed now.`,
        details: baseDetails,
        ctaLabel: linkAvailable
          ? "Proceed to Consultation Link"
          : "Open Patient Portal",
        ctaUrl: appt.consultation_link || patientPortalUrl,
        ...(linkAvailable
          ? {
              secondaryCtaLabel: "View Appointment",
              secondaryCtaUrl: patientPortalUrl,
            }
          : {}),
        smsMessage: linkAvailable
          ? `Pada Health Reminder: Your consultation ${appt.appointment_number} with ${doctorDisplay} starts in 5 mins (${formattedSchedule}). Please proceed to your link now: ${appt.consultation_link}`
          : `Pada Health Reminder: Your consultation ${appt.appointment_number} with ${doctorDisplay} starts in 5 mins (${formattedSchedule}). Please open your Pada Health portal now.`,
      });
      break;
    }

    case "consultation_started": {
      targets.push({
        recipient: patient,
        notificationType: "consultation_started",
        subject: `Your Consultation Has Started (${appt.appointment_number}) — Pada Health`,
        badgeText: "Live Now",
        badgeTone: "success",
        heading: `${doctorDisplay} is ready for your consultation`,
        intro: `Your ${formatMethodLabel(appt.consultation_method).toLowerCase()} (${appt.appointment_number}) has started. Please join now using the link below.`,
        details: baseDetails,
        ctaLabel: appt.consultation_link
          ? "Join Consultation Now"
          : "Open Patient Portal",
        ctaUrl: appt.consultation_link || patientPortalUrl,
        smsMessage: appt.consultation_link
          ? `Pada Health: ${doctorDisplay} started your consultation (${appt.appointment_number}). Join here: ${appt.consultation_link}`
          : `Pada Health: ${doctorDisplay} started your consultation (${appt.appointment_number}). Please open your Pada Health portal now.`,
      });
      break;
    }

    case "consultation_completed": {
      targets.push({
        recipient: patient,
        notificationType: "consultation_completed",
        subject: `Consultation Completed (${appt.appointment_number}) — Pada Health`,
        badgeText: "Completed",
        badgeTone: "success",
        heading: "Your consultation is complete",
        intro: `Thank you for consulting with ${doctorDisplay}. Your consultation notes, prescriptions, and any requested medical certificate are available in your Pada Health portal.`,
        details: baseDetails,
        ctaLabel: "View Medical Records",
        ctaUrl: `${siteUrl}/dashboard/patient/records`,
        smsMessage: `Pada Health: Your consultation ${appt.appointment_number} with ${doctorDisplay} is complete. View your records at padahealth.ph.`,
      });
      break;
    }
  }

  return targets;
}

export async function dispatchAppointmentNotification(
  payload: DispatchNotificationPayload
): Promise<{ results: ChannelSendResult[]; error?: string }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return {
      results: [],
      error: "Missing Supabase service role configuration.",
    };
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey);

  const { data: apptData, error: apptErr } = await admin
    .from("appointments")
    .select(
      `
      id,
      appointment_number,
      patient_id,
      doctor_id,
      consultation_type,
      consultation_method,
      scheduled_at,
      requested_reschedule_at,
      reschedule_reason,
      cancellation_reason,
      status,
      payment_status,
      total_amount,
      consultation_link
    `
    )
    .eq("id", payload.appointmentId)
    .maybeSingle();

  if (apptErr || !apptData) {
    console.error("[notifications] Failed to load appointment:", apptErr?.message);
    return {
      results: [],
      error: apptErr?.message ?? "Appointment not found.",
    };
  }

  const appt = apptData as unknown as AppointmentRecord;
  const profileIds = [appt.patient_id, appt.doctor_id].filter(
    (id): id is string => Boolean(id)
  );
  const { data: participantRows, error: participantErr } = await admin
    .from("profiles")
    .select(
      "id, role, has_admin_access, full_name, email, mobile_number, is_active"
    )
    .in("id", profileIds);

  if (participantErr) {
    console.error(
      "[notifications] Failed to load participant profiles:",
      participantErr.message
    );
    return { results: [], error: participantErr.message };
  }

  const participants = (participantRows ?? []) as ProfileContact[];
  const patient = participants.find((p) => p.id === appt.patient_id) ?? null;
  const doctor = appt.doctor_id
    ? participants.find((p) => p.id === appt.doctor_id) ?? null
    : null;

  if (!patient) {
    return { results: [], error: "Patient profile not found." };
  }

  let staffList: ProfileContact[] = [];
  if (
    payload.event === "booking_created" ||
    payload.event === "reschedule_requested"
  ) {
    const { data: staffRows } = await admin
      .from("profiles")
      .select(
        "id, role, has_admin_access, full_name, email, mobile_number, is_active"
      )
      .or("role.in.(secretary,super_admin),has_admin_access.eq.true")
      .eq("is_active", true);
    staffList = (staffRows ?? []) as ProfileContact[];
  }

  const targets = buildTargets(
    payload.event,
    appt,
    patient,
    doctor,
    staffList,
    payload
  );

  const results: ChannelSendResult[] = [];
  const logRows: Array<{
    recipient_id: string;
    appointment_id: string;
    channel: "email" | "sms";
    type: string;
    title: string;
    message: string;
    sent_at: string;
  }> = [];

  await Promise.all(
    targets.map(async (target) => {
      const html = renderPadaHealthEmail({
        preheader: target.subject,
        badgeText: target.badgeText,
        badgeTone: target.badgeTone,
        heading: target.heading,
        recipientName: target.recipient.full_name,
        intro: target.intro,
        details: target.details,
        noteBox: target.noteBox,
        ctaLabel: target.ctaLabel,
        ctaUrl: target.ctaUrl,
        secondaryCtaLabel: target.secondaryCtaLabel,
        secondaryCtaUrl: target.secondaryCtaUrl,
      });

      const isPatient = target.recipient.id === patient.id;

      const [emailRes, smsRes] = await Promise.all([
        sendResendEmail({
          to: target.recipient.email,
          subject: target.subject,
          html,
        }),
        isPatient && target.recipient.mobile_number
          ? sendSemaphoreSms({
              to: target.recipient.mobile_number,
              message: target.smsMessage,
            })
          : Promise.resolve<SendSemaphoreSmsResult>({
              status: "skipped",
              error: isPatient
                ? "No mobile number"
                : "SMS is sent to patients only",
            }),
      ]);

      results.push({
        channel: "email",
        recipientId: target.recipient.id,
        target: target.recipient.email,
        status: emailRes.status,
        providerId: emailRes.messageId,
        error: emailRes.error,
      });

      if (emailRes.status === "sent") {
        logRows.push({
          recipient_id: target.recipient.id,
          appointment_id: appt.id,
          channel: "email",
          type: target.notificationType,
          title: target.subject,
          message: target.intro,
          sent_at: new Date().toISOString(),
        });
      }

      results.push({
        channel: "sms",
        recipientId: target.recipient.id,
        target: target.recipient.mobile_number ?? "",
        status: smsRes.status,
        providerId: smsRes.messageId,
        error: smsRes.error,
      });

      if (smsRes.status === "sent") {
        logRows.push({
          recipient_id: target.recipient.id,
          appointment_id: appt.id,
          channel: "sms",
          type: target.notificationType,
          title: target.badgeText,
          message: target.smsMessage,
          sent_at: new Date().toISOString(),
        });
      }
    })
  );

  if (logRows.length > 0) {
    await admin.from("notifications").insert(logRows);
  }

  return { results };
}
