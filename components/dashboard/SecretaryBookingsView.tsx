"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { triggerAppointmentNotification } from "@/lib/notifications/client";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Stethoscope,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";

export interface SecretaryDoctorOption {
  user_id: string;
  specialty: string;
  is_available: boolean;
  is_accepting_patients: boolean;
  profile: { full_name: string } | null;
}

export interface SecretaryBookingRow {
  id: string;
  appointment_number: string;
  patient_id: string;
  doctor_id: string | null;
  is_next_available_doctor: boolean;
  consultation_type: string;
  consultation_method: "chat" | "video";
  scheduled_at: string;
  status: string;
  chief_complaint: string;
  symptoms: string | null;
  symptom_duration?: string | null;
  relevant_medical_history?: string | null;
  consultation_fee?: number | null;
  medical_certificate_fee?: number | null;
  total_amount: number;
  payment_status: string;
  payment_method_name: string | null;
  payment_reference_number: string | null;
  payment_proof_url: string | null;
  requested_reschedule_at: string | null;
  reschedule_reason: string | null;
  reschedule_status: "pending" | "approved" | "rejected" | null;
  medical_certificate_requested: boolean;
  consultation_link?: string | null;
  secretary_notes: string | null;
  created_at: string;
  patient: {
    full_name: string | null;
    email: string | null;
    mobile_number: string | null;
    patient_profile?:
      | {
          date_of_birth: string | null;
          sex: string | null;
          complete_address: string | null;
          emergency_contact_name: string | null;
          emergency_contact_phone: string | null;
          existing_medical_conditions: string | null;
          allergies: string | null;
          current_medications: string | null;
        }
      | {
          date_of_birth: string | null;
          sex: string | null;
          complete_address: string | null;
          emergency_contact_name: string | null;
          emergency_contact_phone: string | null;
          existing_medical_conditions: string | null;
          allergies: string | null;
          current_medications: string | null;
        }[]
      | null;
  } | null;
  appointment_attachments?: {
    id: string;
    file_name: string;
    file_path: string;
    mime_type: string | null;
    file_size_bytes: number | null;
  }[];
  doctor: {
    user_id: string;
    specialty: string;
    profile?: { full_name: string | null } | null;
  } | null;
}

type BookingTab =
  | "all"
  | "pending"
  | "payment"
  | "reschedule"
  | "assigned"
  | "completed"
  | "cancelled";

const STATUS_OPTIONS = [
  "pending_confirmation",
  "pending_payment",
  "confirmed",
  "assigned_to_doctor",
  "ongoing",
  "completed",
  "cancelled",
  "rescheduled",
  "no_show",
];

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function SecretaryBookingsView({
  profile,
  bookings: initialBookings,
  doctors,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  bookings: SecretaryBookingRow[];
  doctors: SecretaryDoctorOption[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [bookings, setBookings] = useState(initialBookings);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });
  const [activeTab, setActiveTab] = useState<BookingTab>("all");
  const [sortBy, setSortBy] = useState<
    "schedule_desc" | "schedule_asc" | "created_desc"
  >("schedule_desc");

  // Manage modal & View Details modal
  const [selected, setSelected] = useState<SecretaryBookingRow | null>(null);
  const [detailsRow, setDetailsRow] = useState<SecretaryBookingRow | null>(
    null
  );
  const [assignDoctorId, setAssignDoctorId] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [notes, setNotes] = useState("");
  const [consultationLink, setConsultationLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<SecretaryBookingRow | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const openModal = (b: SecretaryBookingRow) => {
    setSelected(b);
    setAssignDoctorId(b.doctor_id ?? "");
    setNextStatus(b.status);
    setNotes(b.secretary_notes ?? "");
    setConsultationLink(b.consultation_link ?? "");
    setFeedback(null);
  };

  const pendingCount = useMemo(
    () =>
      bookings.filter((b) =>
        ["pending_confirmation", "pending_payment"].includes(b.status)
      ).length,
    [bookings]
  );

  const paymentReviewCount = useMemo(
    () =>
      bookings.filter(
        (b) => b.status !== "cancelled" && b.payment_status === "for_verification"
      ).length,
    [bookings]
  );

  const rescheduleCount = useMemo(
    () =>
      bookings.filter(
        (b) => b.status !== "cancelled" && b.reschedule_status === "pending"
      ).length,
    [bookings]
  );

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === "completed").length,
    [bookings]
  );

  const cancelledCount = useMemo(
    () => bookings.filter((b) => b.status === "cancelled").length,
    [bookings]
  );

  const activeCount = useMemo(
    () => bookings.filter((b) => b.status !== "cancelled").length,
    [bookings]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (activeTab === "all") {
        if (b.status === "cancelled") return false;
      } else if (activeTab === "pending") {
        if (!["pending_confirmation", "pending_payment"].includes(b.status)) {
          return false;
        }
      } else if (activeTab === "payment") {
        if (
          b.status === "cancelled" ||
          b.payment_status !== "for_verification"
        ) {
          return false;
        }
      } else if (activeTab === "reschedule") {
        if (b.status === "cancelled" || b.reschedule_status !== "pending") {
          return false;
        }
      } else if (activeTab === "assigned") {
        if (!["confirmed", "assigned_to_doctor", "ongoing"].includes(b.status)) {
          return false;
        }
      } else if (activeTab === "completed") {
        if (b.status !== "completed") return false;
      } else if (activeTab === "cancelled") {
        if (b.status !== "cancelled") return false;
      }

      const day = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(b.scheduled_at));
      if (dateRange.from && day < dateRange.from) return false;
      if (dateRange.to && day > dateRange.to) return false;

      if (!q) return true;
      return [
        b.appointment_number,
        b.patient?.full_name,
        b.patient?.email,
        b.doctor?.profile?.full_name,
        b.chief_complaint,
        b.payment_reference_number,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "schedule_asc") {
        return (
          new Date(a.scheduled_at).getTime() -
          new Date(b.scheduled_at).getTime()
        );
      }
      if (sortBy === "created_desc") {
        return (
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
        );
      }
      return (
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime()
      );
    });
  }, [bookings, activeTab, searchQuery, dateRange, sortBy]);

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFeedback(null);

    const payload: Record<string, unknown> = {
      doctor_id: assignDoctorId || null,
      status: nextStatus,
      consultation_link: consultationLink.trim() || null,
      secretary_notes: notes.trim() || null,
    };
    if (
      ["confirmed", "assigned_to_doctor"].includes(nextStatus) &&
      selected.status !== nextStatus
    ) {
      payload.confirmed_at = new Date().toISOString();
    }
    if (nextStatus === "completed" && selected.status !== "completed") {
      payload.completed_at = new Date().toISOString();
    }
    if (nextStatus === "cancelled" && selected.status !== "cancelled") {
      payload.cancelled_at = new Date().toISOString();
    }

    const { data: updated, error } = await supabase
      .from("appointments")
      .update(payload)
      .eq("id", selected.id)
      .select("id")
      .maybeSingle();

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    if (!updated) {
      setFeedback({
        type: "error",
        text: "Unable to update booking. Please check your permissions.",
      });
      return;
    }

    const matchedDoc = doctors.find((d) => d.user_id === assignDoctorId);
    const trimmedLink = consultationLink.trim() || null;
    setBookings((prev) =>
      prev.map((b) =>
        b.id === selected.id
          ? {
              ...b,
              doctor_id: assignDoctorId || null,
              status: nextStatus,
              consultation_link: trimmedLink,
              secretary_notes: notes.trim() || null,
              doctor: matchedDoc
                ? {
                    user_id: matchedDoc.user_id,
                    specialty: matchedDoc.specialty,
                    profile: matchedDoc.profile,
                  }
                : null,
            }
          : b
      )
    );
    if (nextStatus === "cancelled") {
      setSelected(null);
    } else {
      setFeedback({ type: "success", text: "Booking updated and assigned." });
    }
    triggerAppointmentNotification({
      event:
        nextStatus === "cancelled"
          ? "appointment_cancelled"
          : nextStatus === "completed"
            ? "consultation_completed"
            : "booking_updated",
      appointmentId: selected.id,
    });
    router.refresh();
  };

  const handleVerifyPayment = async (b: SecretaryBookingRow) => {
    setSaving(true);
    setFeedback(null);
    const nextApptStatus =
      b.status === "pending_payment"
        ? b.doctor_id
          ? "assigned_to_doctor"
          : "confirmed"
        : b.status;

    const { data: verifiedRow, error } = await supabase
      .from("appointments")
      .update({
        payment_status: "paid",
        paid_at: new Date().toISOString(),
        status: nextApptStatus,
        confirmed_at: new Date().toISOString(),
      })
      .eq("id", b.id)
      .select("id")
      .maybeSingle();

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    if (!verifiedRow) {
      setFeedback({
        type: "error",
        text: "Unable to verify payment. Please check your permissions.",
      });
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === b.id
          ? { ...item, payment_status: "paid", status: nextApptStatus }
          : item
      )
    );
    if (selected?.id === b.id) {
      setSelected({ ...b, payment_status: "paid", status: nextApptStatus });
      setNextStatus(nextApptStatus);
    }
    setFeedback({ type: "success", text: "Payment verified." });
    triggerAppointmentNotification({
      event: "payment_verified",
      appointmentId: b.id,
    });
    router.refresh();
  };

  const handleRescheduleDecision = async (
    b: SecretaryBookingRow,
    decision: "approved" | "rejected"
  ) => {
    setSaving(true);
    setFeedback(null);
    const updates: Record<string, unknown> = {
      reschedule_status: decision,
    };
    if (decision === "approved" && b.requested_reschedule_at) {
      updates.scheduled_at = b.requested_reschedule_at;
      updates.status = "rescheduled";
    }

    const { error } = await supabase
      .from("appointments")
      .update(updates)
      .eq("id", b.id);

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === b.id
          ? {
              ...item,
              reschedule_status: decision,
              scheduled_at:
                decision === "approved" && b.requested_reschedule_at
                  ? b.requested_reschedule_at
                  : item.scheduled_at,
              status: decision === "approved" ? "rescheduled" : item.status,
            }
          : item
      )
    );
    setSelected(null);
    triggerAppointmentNotification({
      event: "reschedule_decision",
      appointmentId: b.id,
      decision,
    });
    router.refresh();
  };

  const handleMarkDone = async (b: SecretaryBookingRow) => {
    setSaving(true);
    setFeedback(null);
    const nowIso = new Date().toISOString();
    const { data: updatedRow, error } = await supabase
      .from("appointments")
      .update({
        status: "completed",
        completed_at: nowIso,
      })
      .eq("id", b.id)
      .select("id")
      .maybeSingle();

    setSaving(false);
    if (error || !updatedRow) {
      setFeedback({
        type: "error",
        text: error?.message ?? "Unable to mark appointment as done.",
      });
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === b.id ? { ...item, status: "completed" } : item
      )
    );
    triggerAppointmentNotification({
      event: "consultation_completed",
      appointmentId: b.id,
    });
    router.refresh();
  };

  const handleCancelBooking = async (b: SecretaryBookingRow) => {
    setSaving(true);
    setCancelError(null);
    const defaultReason =
      profile.role === "super_admin" || profile.has_admin_access
        ? "Cancelled by admin"
        : "Cancelled by secretary";
    const reasonText = cancelReason.trim() || defaultReason;

    const { data: cancelledRow, error } = await supabase
      .from("appointments")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        cancellation_reason: reasonText,
      })
      .eq("id", b.id)
      .select("id")
      .maybeSingle();

    setSaving(false);
    if (error || !cancelledRow) {
      setCancelError(
        error?.message ?? "Unable to cancel booking. Please check permissions."
      );
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === b.id ? { ...item, status: "cancelled" } : item
      )
    );
    if (selected?.id === b.id) setSelected(null);
    if (detailsRow?.id === b.id) setDetailsRow(null);
    setCancelTarget(null);
    setCancelReason("");

    triggerAppointmentNotification({
      event: "appointment_cancelled",
      appointmentId: b.id,
      reason: reasonText,
    });
    router.refresh();
  };

  const handleOpenProof = async (path: string) => {
    const { data } = await supabase.storage
      .from("medical-attachments")
      .createSignedUrl(path, 300);
    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            All Incoming Bookings
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Confirm bookings, assign doctors, verify payments, approve
            reschedules, and update consultation statuses.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <PastelStatCard
            title="Total Bookings"
            value={activeCount}
            subtitle="Active / Done"
            tone="blue"
            icon={<CalendarDays className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Pending Action"
            value={pendingCount}
            subtitle="Confirm / Pay"
            tone="peach"
            icon={<Clock className="h-4 w-4" />}
          />
          <PastelStatCard
            title="For Verification"
            value={paymentReviewCount + rescheduleCount}
            subtitle="Pay / Resched"
            tone="pink"
            icon={<UserCheck className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Completed"
            value={completedCount}
            subtitle="Done"
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2ECEE] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "all", label: "All", count: activeCount },
                { key: "pending", label: "Pending", count: pendingCount },
                {
                  key: "payment",
                  label: "Payment Review",
                  count: paymentReviewCount,
                },
                {
                  key: "reschedule",
                  label: "Reschedule Requests",
                  count: rescheduleCount,
                },
                {
                  key: "assigned",
                  label: "Confirmed & Ongoing",
                  count: bookings.filter((b) =>
                    ["confirmed", "assigned_to_doctor", "ongoing"].includes(
                      b.status
                    )
                  ).length,
                },
                { key: "completed", label: "Completed", count: completedCount },
                { key: "cancelled", label: "Cancelled", count: cancelledCount },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === t.key
                    ? "bg-[#073B3A] text-white"
                    : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    activeTab === t.key
                      ? "bg-white/20 text-white"
                      : "bg-[#EFF5F7] text-[#355362]"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-2.5 py-1">
              <span className="text-[11px] font-semibold text-[#5A7684]">
                Date:
              </span>
              <input
                type="date"
                aria-label="Filter bookings from date"
                value={dateRange.from}
                onChange={(e) =>
                  setDateRange((prev) => ({ ...prev, from: e.target.value }))
                }
                className="bg-transparent text-xs font-medium text-[#0D3B55] outline-none"
              />
              <span className="text-[11px] text-[#94A8B3]">to</span>
              <input
                type="date"
                aria-label="Filter bookings to date"
                value={dateRange.to}
                onChange={(e) =>
                  setDateRange((prev) => ({ ...prev, to: e.target.value }))
                }
                className="bg-transparent text-xs font-medium text-[#0D3B55] outline-none"
              />
              {(dateRange.from || dateRange.to) && (
                <button
                  type="button"
                  onClick={() => setDateRange({ from: "", to: "" })}
                  className="ml-1 rounded-md bg-[#EFF5F7] px-1.5 py-0.5 text-[10px] font-semibold text-[#0D3B55] hover:bg-[#DCE7EC]"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="bookings-sort"
                className="text-[11px] font-semibold text-[#5A7684]"
              >
                Sort by:
              </label>
              <select
                id="bookings-sort"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | "schedule_desc"
                      | "schedule_asc"
                      | "created_desc"
                  )
                }
                className="rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] outline-none focus:border-[#138A72]"
              >
                <option value="schedule_desc">Latest Schedule First</option>
                <option value="schedule_asc">Earliest Schedule First</option>
                <option value="created_desc">Most Recently Booked</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center text-xs text-[#6B8794]">
              No bookings match the current filter.
            </div>
          ) : (
            filtered.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2ECEE] bg-white p-4 shadow-2xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1D9A8E]">
                      {b.appointment_number}
                    </span>
                    <span className="rounded-full bg-[#EFF5F7] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0D3B55]">
                      {b.status.replace(/_/g, " ")}
                    </span>
                    <span className="rounded-full bg-[#F8FBFD] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#4C6B7A]">
                      Pay: {b.payment_status.replace(/_/g, " ")}
                    </span>
                    {b.reschedule_status === "pending" && (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                        Reschedule Pending
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#0D3B55]">
                    {b.patient?.full_name ?? "Patient"}{" "}
                    <span className="text-xs font-normal text-[#6B8794]">
                      · {b.consultation_type.replace(/_/g, " ")} (
                      {b.consultation_method.toUpperCase()})
                    </span>
                  </p>
                  <p className="text-xs text-[#4C6B7A]">
                    <span className="font-semibold">Doctor:</span>{" "}
                    {b.doctor?.profile?.full_name
                      ? `Dr. ${b.doctor.profile.full_name}`
                      : b.is_next_available_doctor
                        ? "Next Available Doctor (Unassigned)"
                        : "Unassigned"}{" "}
                    · <span className="font-semibold">Schedule:</span>{" "}
                    {formatDateTime(b.scheduled_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[
                    "confirmed",
                    "assigned_to_doctor",
                    "ongoing",
                    "rescheduled",
                  ].includes(b.status) && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleMarkDone(b)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Done
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDetailsRow(b)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D3B55] transition hover:border-[#1D9A8E] hover:bg-[#E8F8F4]"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#1D9A8E]" />
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(b)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B5250]"
                  >
                    <Stethoscope className="h-3.5 w-3.5" />
                    Confirm / Assign
                  </button>
                  {b.status !== "cancelled" && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setCancelTarget(b);
                        setCancelReason("");
                        setCancelError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* MANAGE BOOKING MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-xl">
            <div className="flex items-start justify-between border-b border-[#EFF5F7] pb-3">
              <div>
                <span className="font-mono font-bold text-[#1D9A8E]">
                  {selected.appointment_number}
                </span>
                <h3 className="mt-0.5 text-base font-bold text-[#0D3B55]">
                  Manage Booking — {selected.patient?.full_name ?? "Patient"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {feedback && (
              <div
                className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 font-medium ${
                  feedback.type === "success"
                    ? "border-[#BBE5DC] bg-[#E8F8F4] text-[#116E63]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {feedback.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Payment Verification Box */}
            <div className="mt-4 rounded-xl bg-[#F8FBFD] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#0D3B55]">
                    Payment: ₱{Number(selected.total_amount).toLocaleString()} (
                    {selected.payment_status.replace(/_/g, " ")})
                  </p>
                  <p className="text-[#587482]">
                    Method: {selected.payment_method_name || "—"} · Ref:{" "}
                    {selected.payment_reference_number || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {selected.payment_proof_url && (
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenProof(selected.payment_proof_url!)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 font-semibold text-[#0D3B55]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#1D9A8E]" />
                      Proof
                    </button>
                  )}
                  {selected.payment_status !== "paid" && (
                    <button
                      type="button"
                      onClick={() => handleVerifyPayment(selected)}
                      disabled={saving}
                      className="rounded-lg bg-[#1D9A8E] px-3 py-1.5 font-semibold text-white hover:bg-[#178177]"
                    >
                      Verify Paid
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Reschedule Request Box */}
            {selected.reschedule_status === "pending" && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="flex items-center gap-1.5 font-bold text-amber-800">
                  <CalendarClock className="h-4 w-4" />
                  Reschedule Requested:{" "}
                  {formatDateTime(selected.requested_reschedule_at)}
                </p>
                {selected.reschedule_reason && (
                  <p className="mt-1 text-amber-700">
                    Reason: {selected.reschedule_reason}
                  </p>
                )}
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleRescheduleDecision(selected, "approved")
                    }
                    disabled={saving}
                    className="rounded-lg bg-[#1D9A8E] px-3 py-1.5 font-semibold text-white"
                  >
                    Approve Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRescheduleDecision(selected, "rejected")
                    }
                    disabled={saving}
                    className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveBooking} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Assign Doctor
                </label>
                <select
                  value={assignDoctorId}
                  onChange={(e) => setAssignDoctorId(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                >
                  <option value="">Unassigned</option>
                  {doctors.map((d) => (
                    <option key={d.user_id} value={d.user_id}>
                      Dr. {d.profile?.full_name ?? "Physician"} (
                      {d.specialty.replace(/_/g, " ")})
                      {!d.is_available ? " [Offline]" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Appointment Status
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 capitalize text-[#0D3B55]"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Consultation Link (Patient Join URL)
                </label>
                <input
                  type="url"
                  value={consultationLink}
                  onChange={(e) => setConsultationLink(e.target.value)}
                  placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
                <p className="mt-1 text-[11px] text-[#587482]">
                  Patients will see a clickable link to join their confirmed or assigned appointment.
                </p>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Secretary Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal coordination notes..."
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-[#DCE7EC] px-4 py-2 font-semibold text-[#4C6B7A]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-4 py-2 font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULL PATIENT DETAILS MODAL */}
      {detailsRow && (() => {
        const rawBase = detailsRow.patient?.patient_profile;
        const base = Array.isArray(rawBase) ? (rawBase[0] ?? null) : (rawBase ?? null);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-xl">
              <div className="flex items-start justify-between border-b border-[#EFF5F7] pb-3">
                <div>
                  <span className="font-mono font-bold text-[#1D9A8E]">
                    {detailsRow.appointment_number}
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-[#0D3B55]">
                    Patient Submission Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsRow(null)}
                  className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {/* Patient Info */}
                <div className="rounded-xl border border-[#E2ECEE] bg-[#F8FBFD] p-4">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5A7684]">
                    Patient Information
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <span className="font-semibold text-[#5A7684]">Name:</span>{" "}
                      <span className="font-bold text-[#0D3B55]">
                        {detailsRow.patient?.full_name || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Email:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {detailsRow.patient?.email || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Mobile:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {detailsRow.patient?.mobile_number || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">DOB / Sex:</span>{" "}
                      <span className="capitalize text-[#0D3B55]">
                        {base?.date_of_birth || "—"} · {base?.sex || "—"}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-[#5A7684]">Address:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {base?.complete_address || "—"}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-[#5A7684]">
                        Emergency Contact:
                      </span>{" "}
                      <span className="text-[#0D3B55]">
                        {base?.emergency_contact_name
                          ? `${base.emergency_contact_name} (${base.emergency_contact_phone || "No phone"})`
                          : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Consultation & Schedule */}
                <div className="rounded-xl border border-[#E2ECEE] bg-[#FAFDFE] p-4">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5A7684]">
                    Consultation &amp; Schedule
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <span className="font-semibold text-[#5A7684]">Type:</span>{" "}
                      <span className="capitalize text-[#0D3B55]">
                        {detailsRow.consultation_type.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Method:</span>{" "}
                      <span className="uppercase text-[#0D3B55]">
                        {detailsRow.consultation_method}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Schedule:</span>{" "}
                      <span className="font-semibold text-[#0D3B55]">
                        {formatDateTime(detailsRow.scheduled_at)}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Booked On:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {formatDateTime(detailsRow.created_at)}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Doctor:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {detailsRow.doctor?.profile?.full_name
                          ? `Dr. ${detailsRow.doctor.profile.full_name}`
                          : "Next Available Doctor (Unassigned)"}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Med Cert:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {detailsRow.medical_certificate_requested
                          ? "Requested"
                          : "Not requested"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clinical Intake Filled by Patient */}
                <div className="rounded-xl border border-[#E2ECEE] bg-white p-4">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5A7684]">
                    Clinical Intake &amp; Medical History
                  </h4>
                  <div className="space-y-2.5">
                    <div>
                      <p className="font-semibold text-[#0D3B55]">
                        Chief Complaint:
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-[#4C6B7A]">
                        {detailsRow.chief_complaint || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#0D3B55]">Symptoms:</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-[#4C6B7A]">
                        {detailsRow.symptoms || "None specified"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#0D3B55]">
                        Symptom Duration:
                      </p>
                      <p className="mt-0.5 text-[#4C6B7A]">
                        {detailsRow.symptom_duration || "Not specified"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#0D3B55]">
                        Relevant Medical History (Booking Form):
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-[#4C6B7A]">
                        {detailsRow.relevant_medical_history || "None specified"}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-2 rounded-lg bg-[#F7FAFC] p-3 sm:grid-cols-3">
                      <div>
                        <p className="font-semibold text-[#0D3B55]">
                          Profile Conditions:
                        </p>
                        <p className="mt-0.5 text-[#4C6B7A]">
                          {base?.existing_medical_conditions || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#0D3B55]">
                          Profile Allergies:
                        </p>
                        <p className="mt-0.5 text-[#4C6B7A]">
                          {base?.allergies || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#0D3B55]">
                          Profile Medications:
                        </p>
                        <p className="mt-0.5 text-[#4C6B7A]">
                          {base?.current_medications || "—"}
                        </p>
                      </div>
                    </div>

                    {detailsRow.appointment_attachments &&
                      detailsRow.appointment_attachments.length > 0 && (
                        <div>
                          <p className="mb-1 font-semibold text-[#0D3B55]">
                            Medical Attachments:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {detailsRow.appointment_attachments.map((att) => (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() => handleOpenProof(att.file_path)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE7EC] bg-[#FAFDFE] px-2.5 py-1.5 text-[11px] font-semibold text-[#1D9A8E] hover:bg-[#E8F8F4]"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>{att.file_name}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                </div>

                {/* Payment Details */}
                <div className="rounded-xl border border-[#E2ECEE] bg-[#F8FBFD] p-4">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5A7684]">
                    Payment Details
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <span className="font-semibold text-[#5A7684]">Method:</span>{" "}
                      <span className="text-[#0D3B55]">
                        {detailsRow.payment_method_name || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">
                        Reference #:
                      </span>{" "}
                      <span className="font-mono text-[#0D3B55]">
                        {detailsRow.payment_reference_number || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">
                        Total Amount:
                      </span>{" "}
                      <span className="font-bold text-[#0D3B55]">
                        ₱{Number(detailsRow.total_amount).toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#5A7684]">Status:</span>{" "}
                      <span className="capitalize text-[#0D3B55]">
                        {detailsRow.payment_status.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                  {detailsRow.payment_proof_url && (
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenProof(detailsRow.payment_proof_url!)
                      }
                      className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D9A8E] underline"
                    >
                      View Uploaded Payment Proof{" "}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailsRow;
                    setDetailsRow(null);
                    openModal(target);
                  }}
                  className="rounded-xl bg-[#073B3A] px-4 py-2 font-semibold text-white hover:bg-[#0B5250]"
                >
                  Confirm / Assign
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsRow(null)}
                  className="rounded-xl border border-[#DCE7EC] px-4 py-2 font-semibold text-[#4C6B7A]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CANCEL BOOKING CONFIRMATION MODAL */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-xl">
            <div className="flex items-start justify-between border-b border-[#EFF5F7] pb-3">
              <div>
                <span className="font-mono font-bold text-[#1D9A8E]">
                  {cancelTarget.appointment_number}
                </span>
                <h3 className="mt-0.5 text-base font-bold text-[#0D3B55]">
                  Cancel Booking?
                </h3>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason("");
                  setCancelError(null);
                }}
                className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <p className="text-[#4C6B7A]">
                Are you sure you want to cancel the booking for{" "}
                <span className="font-semibold text-[#0D3B55]">
                  {cancelTarget.patient?.full_name ?? "this patient"}
                </span>{" "}
                ({formatDateTime(cancelTarget.scheduled_at)})? It will be
                removed from the All Bookings list.
              </p>

              {cancelTarget.payment_status === "paid" && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    This booking is currently marked as <strong>paid</strong>{" "}
                    (₱{Number(cancelTarget.total_amount).toLocaleString()}). It
                    will still be cancelled and removed from the list.
                  </span>
                </div>
              )}

              <div>
                <label
                  htmlFor="cancel-booking-reason"
                  className="mb-1 block font-semibold text-[#0D3B55]"
                >
                  Cancellation Reason (optional)
                </label>
                <textarea
                  id="cancel-booking-reason"
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter reason for cancelling this booking..."
                  className="w-full rounded-xl border border-[#C6D8E1] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-red-400"
                />
              </div>

              {cancelError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{cancelError}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason("");
                  setCancelError(null);
                }}
                className="rounded-xl border border-[#DCE7EC] px-4 py-2 font-semibold text-[#4C6B7A] hover:bg-[#F4F8FA]"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleCancelBooking(cancelTarget)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
