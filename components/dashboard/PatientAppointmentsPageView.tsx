"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { triggerAppointmentNotification } from "@/lib/notifications/client";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import {
  generate15MinSlots,
  generateDateOptions,
  getTodayDateString,
} from "@/lib/booking/scheduleOptions";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Eye,
  FileBadge2,
  FileText,
  Info,
  Loader2,
  MessageSquare,
  Paperclip,
  Pill,
  RefreshCw,
  Stethoscope,
  Video,
  X,
  XCircle,
} from "lucide-react";

export interface AttachmentItem {
  id: string;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size_bytes: number | null;
}

export interface ConsultationRecordItem {
  id: string;
  chief_complaint: string;
  clinical_assessment: string | null;
  diagnosis: string | null;
  treatment_plan: string | null;
  clinical_notes: string | null;
  recommended_follow_up_date: string | null;
  follow_up_notes: string | null;
}

export interface PrescriptionMedication {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
}

export interface PrescriptionItem {
  id: string;
  prescription_number: string;
  medications: PrescriptionMedication[];
  additional_notes: string | null;
  issued_at: string;
}

export interface MedicalCertificateItem {
  id: string;
  certificate_number: string;
  diagnosis_summary: string;
  recommendation: string;
  rest_days: number | null;
  valid_from: string | null;
  valid_until: string | null;
  remarks: string | null;
  issued_at: string;
}

export interface PatientAppointmentDetail {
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
  symptom_duration: string | null;
  relevant_medical_history: string | null;
  is_follow_up: boolean;
  parent_appointment_id: string | null;
  consultation_fee: number;
  medical_certificate_requested: boolean;
  medical_certificate_fee: number;
  total_amount: number;
  payment_status: string;
  payment_method_name: string | null;
  payment_reference_number: string | null;
  payment_proof_url: string | null;
  requested_reschedule_at: string | null;
  reschedule_reason: string | null;
  reschedule_status: "pending" | "approved" | "rejected" | null;
  confirmed_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  consultation_link?: string | null;
  secretary_notes: string | null;
  created_at: string;
  doctor: {
    user_id: string;
    specialty: string;
    fb_link?: string | null;
    profile: { full_name: string | null } | null;
  } | null;
  attachments: AttachmentItem[];
  consultation_record: ConsultationRecordItem | ConsultationRecordItem[] | null;
  prescriptions: PrescriptionItem[];
  medical_certificates: MedicalCertificateItem[];
}

const STATUS_BADGE: Record<string, string> = {
  pending_confirmation: "bg-amber-50 text-amber-700 border-amber-200",
  pending_payment: "bg-orange-50 text-orange-700 border-orange-200",
  confirmed: "bg-sky-50 text-sky-700 border-sky-200",
  assigned_to_doctor: "bg-indigo-50 text-indigo-700 border-indigo-200",
  ongoing: "bg-teal-50 text-teal-700 border-teal-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
  rescheduled: "bg-purple-50 text-purple-700 border-purple-200",
  no_show: "bg-slate-100 text-slate-600 border-slate-200",
};

const UPCOMING_STATUSES = [
  "pending_confirmation",
  "pending_payment",
  "confirmed",
  "assigned_to_doctor",
  "ongoing",
  "rescheduled",
];

const HISTORY_STATUSES = ["completed", "cancelled", "no_show"];

const CANCELLABLE_STATUSES = [
  "pending_confirmation",
  "pending_payment",
  "confirmed",
];

type ViewTab = "upcoming" | "history" | "all";

function formatStatusLabel(status: string) {
  return status.replace(/_/g, " ");
}

function normalizeRecord(
  rec: ConsultationRecordItem | ConsultationRecordItem[] | null | undefined
): ConsultationRecordItem | null {
  if (!rec) return null;
  return Array.isArray(rec) ? (rec[0] ?? null) : rec;
}

export default function PatientAppointmentsPageView({
  profile,
  appointments: initialAppointments,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: PatientAppointmentDetail[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [appointments, setAppointments] =
    useState<PatientAppointmentDetail[]>(initialAppointments);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });
  const [viewTab, setViewTab] = useState<ViewTab>("upcoming");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Detail modal state
  const [selectedAppt, setSelectedAppt] =
    useState<PatientAppointmentDetail | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingAsset, setLoadingAsset] = useState<string | null>(null);

  // Cancel state
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Reschedule modal state
  const [rescheduleAppt, setRescheduleAppt] =
    useState<PatientAppointmentDetail | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(() =>
    getTodayDateString()
  );
  const [rescheduleTime, setRescheduleTime] = useState<string>("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const rescheduleDateOptions = useMemo(
    () => generateDateOptions(60, rescheduleDate),
    [rescheduleDate]
  );
  const rescheduleSlots = useMemo(
    () => generate15MinSlots(rescheduleDate).filter((s) => !s.disabled),
    [rescheduleDate]
  );

  const openRescheduleModal = (appt: PatientAppointmentDetail) => {
    const today = getTodayDateString();
    const initialSlots = generate15MinSlots(today).filter((s) => !s.disabled);
    setRescheduleDate(today);
    setRescheduleTime(initialSlots[0]?.value ?? "");
    setRescheduleReason("");
    setRescheduleError(null);
    setRescheduleAppt(appt);
  };

  const handleRequestReschedule = async () => {
    if (!rescheduleAppt) return;
    const chosenSlot = rescheduleSlots.find((s) => s.value === rescheduleTime);
    if (!chosenSlot) {
      setRescheduleError(
        "Please select a valid 15-minute slot at least 1 hour ahead."
      );
      return;
    }

    setRescheduleError(null);
    setRescheduling(true);

    const reasonText =
      rescheduleReason.trim() || "Patient requested reschedule";

    const { error } = await supabase
      .from("appointments")
      .update({
        status: "rescheduled",
        requested_reschedule_at: chosenSlot.iso,
        reschedule_reason: reasonText,
        reschedule_status: "pending",
      })
      .eq("id", rescheduleAppt.id);

    setRescheduling(false);

    if (error) {
      setRescheduleError(error.message);
      return;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === rescheduleAppt.id
          ? {
              ...a,
              status: "rescheduled",
              requested_reschedule_at: chosenSlot.iso,
              reschedule_reason: reasonText,
              reschedule_status: "pending",
            }
          : a
      )
    );
    setRescheduleAppt(null);
    triggerAppointmentNotification({
      event: "reschedule_requested",
      appointmentId: rescheduleAppt.id,
    });
    router.refresh();
  };

  const hasConfirmedOrOngoing = useMemo(
    () =>
      appointments.some((a) =>
        ["confirmed", "assigned_to_doctor", "ongoing"].includes(a.status)
      ),
    [appointments]
  );

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (viewTab === "upcoming" && !UPCOMING_STATUSES.includes(a.status)) {
        return false;
      }
      if (viewTab === "history" && !HISTORY_STATUSES.includes(a.status)) {
        return false;
      }
      if (statusFilter !== "all" && a.status !== statusFilter) {
        return false;
      }
      const apptDay = a.scheduled_at.slice(0, 10);
      if (dateRange.from && apptDay < dateRange.from) return false;
      if (dateRange.to && apptDay > dateRange.to) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          a.appointment_number,
          a.chief_complaint,
          a.symptoms,
          a.consultation_type,
          a.payment_reference_number,
          a.doctor?.profile?.full_name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [appointments, viewTab, statusFilter, searchQuery, dateRange]);

  const handleOpenStorageFile = async (path: string) => {
    if (signedUrls[path]) {
      window.open(signedUrls[path], "_blank", "noopener,noreferrer");
      return;
    }
    setLoadingAsset(path);
    const { data } = await supabase.storage
      .from("medical-attachments")
      .createSignedUrl(path, 300);
    setLoadingAsset(null);
    if (data?.signedUrl) {
      setSignedUrls((prev) => ({ ...prev, [path]: data.signedUrl }));
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleCancelAppointment = async (appt: PatientAppointmentDetail) => {
    if (!CANCELLABLE_STATUSES.includes(appt.status)) return;
    setCancelError(null);
    setCancellingId(appt.id);

    const { error } = await supabase
      .from("appointments")
      .update({
        status: "cancelled",
        cancellation_reason: "Cancelled by patient via portal",
      })
      .eq("id", appt.id);

    setCancellingId(null);

    if (error) {
      setCancelError(error.message);
      return;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appt.id
          ? {
              ...a,
              status: "cancelled",
              cancellation_reason: "Cancelled by patient via portal",
            }
          : a
      )
    );
    if (selectedAppt?.id === appt.id) {
      setSelectedAppt((prev) =>
        prev
          ? {
              ...prev,
              status: "cancelled",
              cancellation_reason: "Cancelled by patient via portal",
            }
          : null
      );
    }
    triggerAppointmentNotification({
      event: "appointment_cancelled",
      appointmentId: appt.id,
      reason: "Cancelled by patient via portal",
    });
    router.refresh();
  };

  const selectedRecord = selectedAppt
    ? normalizeRecord(selectedAppt.consultation_record)
    : null;

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#0D3B55]">
              Appointments &amp; Consultations
            </h1>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              View booking statuses, consultation instructions, clinical
              assessments, prescriptions, and medical certificates.
            </p>
          </div>
          <Link
            href="/dashboard/patient/book"
            className="inline-flex items-center gap-2 rounded-xl bg-[#138A72] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0F735F]"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>Book a Consultation</span>
          </Link>
        </div>

        {/* Step 5: Consultation Instructions Banner (when confirmed/ongoing) */}
        {hasConfirmedOrOngoing && (
          <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <div>
              <p className="font-bold">Consultation Instructions</p>
              <p className="mt-0.5 text-sky-800">
                You have a confirmed or ongoing consultation. Please be ready
                5–10 minutes before your scheduled slot, ensure a stable
                internet connection for Video consultations, and keep your
                current medications and symptom timeline nearby.
              </p>
            </div>
          </div>
        )}

        {cancelError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{cancelError}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECEE] bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "upcoming", label: "Upcoming Appointments" },
                { id: "history", label: "Previous Consultations" },
                { id: "all", label: "All" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewTab(tab.id);
                  setStatusFilter("all");
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  viewTab === tab.id
                    ? "bg-[#0D3B55] text-white"
                    : "bg-[#F3F8F9] text-[#4F6D7A] hover:bg-[#E4F0F3]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="status-filter"
              className="text-xs font-medium text-[#6B8794]"
            >
              Status:
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#DCE7EC] bg-[#FAFDFE] px-3 py-1.5 text-xs font-semibold text-[#0D3B55] outline-none focus:border-[#138A72]"
            >
              <option value="all">All Statuses</option>
              <option value="pending_confirmation">Pending Confirmation</option>
              <option value="pending_payment">Pending Payment</option>
              <option value="confirmed">Confirmed</option>
              <option value="assigned_to_doctor">Assigned to Doctor</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No Show</option>
            </select>
          </div>
        </div>

        {/* Appointments List */}
        {filteredAppointments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D3E3E7] bg-white p-10 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-[#9BB2BD]" />
            <p className="mt-3 text-sm font-bold text-[#0D3B55]">
              No appointments found
            </p>
            <p className="mt-1 text-xs text-[#6B8794]">
              {viewTab === "upcoming"
                ? "You have no upcoming appointments. Book a 15-minute online consultation anytime."
                : "Try switching tabs or clearing your search filter."}
            </p>
            <Link
              href="/dashboard/patient/book"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#138A72] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0F735F]"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>Book a Consultation</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAppointments.map((appt) => {
              const record = normalizeRecord(appt.consultation_record);
              const badgeClass =
                STATUS_BADGE[appt.status] ??
                "bg-slate-100 text-slate-700 border-slate-200";
              const canCancel = CANCELLABLE_STATUSES.includes(appt.status);

              return (
                <div
                  key={appt.id}
                  className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs transition hover:border-[#138A72]/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#138A72]">
                          {appt.appointment_number}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeClass}`}
                        >
                          {formatStatusLabel(appt.status)}
                        </span>
                        {appt.is_follow_up && (
                          <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                            Follow-up
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F8F9] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0D3B55]">
                          {appt.consultation_method === "video" ? (
                            <Video className="h-3 w-3 text-[#138A72]" />
                          ) : (
                            <MessageSquare className="h-3 w-3 text-[#138A72]" />
                          )}
                          {appt.consultation_method}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-[#0D3B55]">
                        <span className="inline-flex items-center gap-1.5">
                          <Stethoscope className="h-4 w-4 text-[#138A72]" />
                          {appt.doctor?.profile?.full_name ||
                            (appt.is_next_available_doctor
                              ? "Next Available Doctor"
                              : "Pending Assignment")}
                        </span>
                        <span className="text-xs font-medium capitalize text-[#5A7684]">
                          {appt.consultation_type.replace(/_/g, " ")}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4F6D7A]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[#138A72]" />
                          {new Date(appt.scheduled_at).toLocaleString("en-PH", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                        <span>
                          Total:{" "}
                          <strong className="text-[#0D3B55]">
                            ₱{Number(appt.total_amount).toLocaleString()}
                          </strong>{" "}
                          <span className="capitalize text-[#6B8794]">
                            ({appt.payment_status}
                            {appt.payment_method_name
                              ? ` · ${appt.payment_method_name}`
                              : ""}
                            )
                          </span>
                        </span>
                      </div>

                      <p className="text-xs text-[#5A7684]">
                        <strong className="text-[#0D3B55]">
                          Chief Complaint:
                        </strong>{" "}
                        {appt.chief_complaint}
                      </p>

                      {appt.reschedule_status === "pending" &&
                        appt.requested_reschedule_at && (
                          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-800">
                            <Clock className="h-3.5 w-3.5 text-purple-600" />
                            <span>
                              Reschedule requested for{" "}
                              {new Date(
                                appt.requested_reschedule_at
                              ).toLocaleString("en-PH", {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              })}{" "}
                              · Awaiting Super Admin approval
                            </span>
                          </div>
                        )}

                      {/* Completed summary badges */}
                      {appt.status === "completed" && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {record && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                              <FileText className="h-3 w-3" />
                              Clinical Record Saved
                            </span>
                          )}
                          {appt.prescriptions.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-pink-50 px-2.5 py-1 text-[11px] font-semibold text-pink-700">
                              <Pill className="h-3 w-3" />
                              {appt.prescriptions.length} Prescription
                              {appt.prescriptions.length === 1 ? "" : "s"}
                            </span>
                          )}
                          {appt.medical_certificates.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                              <FileBadge2 className="h-3 w-3" />
                              Medical Certificate Issued
                            </span>
                          )}
                          {record?.recommended_follow_up_date && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
                              <RefreshCw className="h-3 w-3" />
                              Follow-up:{" "}
                              {new Date(
                                record.recommended_follow_up_date
                              ).toLocaleDateString("en-PH", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      {["confirmed", "assigned_to_doctor", "ongoing"].includes(
                        appt.status
                      ) &&
                        (() => {
                          const targetUrl =
                            appt.consultation_method === "chat"
                              ? appt.consultation_link || appt.doctor?.fb_link
                              : appt.consultation_link;
                          if (!targetUrl) return null;
                          return (
                            <a
                              href={targetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#138A72] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0F735F]"
                            >
                              {appt.consultation_method === "video" ? (
                                <Video className="h-3.5 w-3.5" />
                              ) : (
                                <MessageSquare className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {appt.consultation_method === "chat"
                                  ? "Open Facebook Chat"
                                  : "Join Video Consultation"}
                              </span>
                            </a>
                          );
                        })()}

                      <button
                        type="button"
                        onClick={() => setSelectedAppt(appt)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-[#FAFDFE] px-3 py-2 text-xs font-semibold text-[#0D3B55] transition hover:border-[#138A72] hover:bg-[#E6F7EE]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#138A72]" />
                        <span>View Details</span>
                      </button>

                      {appt.status === "completed" && (
                        <Link
                          href="/dashboard/patient/book"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E6F7EE] px-3 py-2 text-xs font-semibold text-[#138A72] transition hover:bg-[#D1F2E1]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Request Follow-up</span>
                        </Link>
                      )}

                      {canCancel && (
                        <>
                          <button
                            type="button"
                            onClick={() => openRescheduleModal(appt)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 text-xs font-semibold text-purple-700 transition hover:bg-purple-100"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Reschedule</span>
                          </button>

                          <button
                            type="button"
                            disabled={cancellingId === appt.id}
                            onClick={() => handleCancelAppointment(appt)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                          >
                            {cancellingId === appt.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            <span>Cancel</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Appointment & Clinical Record Details Modal */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#072B2D]/60 p-4 backdrop-blur-xs">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDF3F5] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#138A72]">
                    {selectedAppt.appointment_number}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      STATUS_BADGE[selectedAppt.status] ??
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {formatStatusLabel(selectedAppt.status)}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#0D3B55]">
                  {selectedAppt.doctor?.profile?.full_name ||
                    (selectedAppt.is_next_available_doctor
                      ? "Next Available Doctor"
                      : "Pending Doctor Assignment")}
                </h2>
                <p className="text-xs capitalize text-[#6B8794]">
                  {selectedAppt.consultation_type.replace(/_/g, " ")} ·{" "}
                  {selectedAppt.consultation_method} consultation ·{" "}
                  {new Date(selectedAppt.scheduled_at).toLocaleString("en-PH", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                aria-label="Close appointment details"
                className="rounded-lg p-1.5 text-[#6B8794] hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5 text-xs">
              {/* Reason for Consultation (Step 3) */}
              <div className="rounded-xl border border-[#E2ECEE] bg-[#FAFDFE] p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#138A72]">
                  Reason for Consultation
                </h3>
                <dl className="mt-2.5 space-y-2 text-[#4F6D7A]">
                  <div>
                    <dt className="font-semibold text-[#0D3B55]">
                      Main Complaint
                    </dt>
                    <dd>{selectedAppt.chief_complaint}</dd>
                  </div>
                  {selectedAppt.symptoms && (
                    <div>
                      <dt className="font-semibold text-[#0D3B55]">Symptoms</dt>
                      <dd>{selectedAppt.symptoms}</dd>
                    </div>
                  )}
                  {selectedAppt.symptom_duration && (
                    <div>
                      <dt className="font-semibold text-[#0D3B55]">
                        Duration of Symptoms
                      </dt>
                      <dd>{selectedAppt.symptom_duration}</dd>
                    </div>
                  )}
                  {selectedAppt.relevant_medical_history && (
                    <div>
                      <dt className="font-semibold text-[#0D3B55]">
                        Relevant Medical History
                      </dt>
                      <dd>{selectedAppt.relevant_medical_history}</dd>
                    </div>
                  )}
                </dl>

                {selectedAppt.attachments.length > 0 && (
                  <div className="mt-3 border-t border-[#E2ECEE] pt-3">
                    <p className="font-semibold text-[#0D3B55]">
                      Uploaded Images / Lab Results
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedAppt.attachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => handleOpenStorageFile(att.file_path)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0D3B55] hover:border-[#138A72]"
                        >
                          {loadingAsset === att.file_path ? (
                            <Loader2 className="h-3 w-3 animate-spin text-[#138A72]" />
                          ) : (
                            <Paperclip className="h-3 w-3 text-[#138A72]" />
                          )}
                          <span>{att.file_name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Summary */}
              <div className="rounded-xl border border-[#E2ECEE] bg-white p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#138A72]">
                  Payment &amp; Billing
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[#4F6D7A] sm:grid-cols-4">
                  <div>
                    <span className="block text-[10px] text-[#6B8794]">
                      Consultation Fee
                    </span>
                    <strong className="text-[#0D3B55]">
                      ₱{Number(selectedAppt.consultation_fee).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#6B8794]">
                      Med Cert Fee
                    </span>
                    <strong className="text-[#0D3B55]">
                      ₱
                      {Number(
                        selectedAppt.medical_certificate_fee
                      ).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#6B8794]">
                      Total Amount
                    </span>
                    <strong className="text-[#138A72]">
                      ₱{Number(selectedAppt.total_amount).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#6B8794]">
                      Payment Status
                    </span>
                    <strong className="capitalize text-[#0D3B55]">
                      {selectedAppt.payment_status}
                    </strong>
                  </div>
                </div>
                {(selectedAppt.payment_method_name ||
                  selectedAppt.payment_reference_number ||
                  selectedAppt.payment_proof_url) && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF3F5] pt-2.5">
                    <div className="text-[#4F6D7A]">
                      {selectedAppt.payment_method_name && (
                        <span>
                          Method:{" "}
                          <strong className="text-[#0D3B55]">
                            {selectedAppt.payment_method_name}
                          </strong>
                        </span>
                      )}
                      {selectedAppt.payment_reference_number && (
                        <span className="ml-3">
                          Ref:{" "}
                          <strong className="font-mono text-[#0D3B55]">
                            {selectedAppt.payment_reference_number}
                          </strong>
                        </span>
                      )}
                    </div>
                    {selectedAppt.payment_proof_url && (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenStorageFile(selectedAppt.payment_proof_url!)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E6F7EE] px-2.5 py-1 text-[11px] font-semibold text-[#138A72] hover:bg-[#D1F2E1]"
                      >
                        <Eye className="h-3 w-3" />
                        <span>View Receipt</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Step 6: Clinical Assessment, Diagnosis, Treatment Plan */}
              {selectedRecord && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Consultation Record
                  </h3>
                  <dl className="mt-2.5 space-y-2 text-[#4F6D7A]">
                    {selectedRecord.clinical_assessment && (
                      <div>
                        <dt className="font-semibold text-[#0D3B55]">
                          Clinical Assessment
                        </dt>
                        <dd>{selectedRecord.clinical_assessment}</dd>
                      </div>
                    )}
                    {selectedRecord.diagnosis && (
                      <div>
                        <dt className="font-semibold text-[#0D3B55]">
                          Diagnosis
                        </dt>
                        <dd>{selectedRecord.diagnosis}</dd>
                      </div>
                    )}
                    {selectedRecord.treatment_plan && (
                      <div>
                        <dt className="font-semibold text-[#0D3B55]">
                          Treatment Plan
                        </dt>
                        <dd>{selectedRecord.treatment_plan}</dd>
                      </div>
                    )}
                    {selectedRecord.recommended_follow_up_date && (
                      <div>
                        <dt className="font-semibold text-[#0D3B55]">
                          Recommended Follow-up Date
                        </dt>
                        <dd>
                          {new Date(
                            selectedRecord.recommended_follow_up_date
                          ).toLocaleDateString("en-PH", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                          {selectedRecord.follow_up_notes
                            ? ` — ${selectedRecord.follow_up_notes}`
                            : ""}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

              {/* Prescriptions */}
              {selectedAppt.prescriptions.length > 0 && (
                <div className="rounded-xl border border-[#E2ECEE] bg-white p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#138A72]">
                    <Pill className="h-3.5 w-3.5" />
                    <span>Prescriptions</span>
                  </h3>
                  <div className="mt-2.5 space-y-3">
                    {selectedAppt.prescriptions.map((rx) => (
                      <div
                        key={rx.id}
                        className="rounded-lg bg-[#FAFDFE] p-3 ring-1 ring-[#E2ECEE]"
                      >
                        <p className="font-mono text-[11px] font-bold text-[#0D3B55]">
                          {rx.prescription_number}
                        </p>
                        <ul className="mt-1.5 space-y-1 text-[#4F6D7A]">
                          {Array.isArray(rx.medications) &&
                            rx.medications.map((med, i) => (
                              <li key={i}>
                                <strong className="text-[#0D3B55]">
                                  {med.name}
                                </strong>
                                {med.dosage ? ` · ${med.dosage}` : ""}
                                {med.frequency ? ` · ${med.frequency}` : ""}
                                {med.duration ? ` · ${med.duration}` : ""}
                                {med.instructions
                                  ? ` (${med.instructions})`
                                  : ""}
                              </li>
                            ))}
                        </ul>
                        {rx.additional_notes && (
                          <p className="mt-1.5 text-[11px] text-[#6B8794]">
                            Notes: {rx.additional_notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Medical Certificates */}
              {selectedAppt.medical_certificates.length > 0 && (
                <div className="rounded-xl border border-[#E2ECEE] bg-white p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#138A72]">
                    <FileBadge2 className="h-3.5 w-3.5" />
                    <span>Medical Certificates</span>
                  </h3>
                  <div className="mt-2.5 space-y-3">
                    {selectedAppt.medical_certificates.map((mc) => (
                      <div
                        key={mc.id}
                        className="rounded-lg bg-[#FAFDFE] p-3 ring-1 ring-[#E2ECEE]"
                      >
                        <p className="font-mono text-[11px] font-bold text-[#0D3B55]">
                          {mc.certificate_number}
                        </p>
                        <p className="mt-1 text-[#4F6D7A]">
                          <strong className="text-[#0D3B55]">Diagnosis:</strong>{" "}
                          {mc.diagnosis_summary}
                        </p>
                        <p className="mt-0.5 text-[#4F6D7A]">
                          <strong className="text-[#0D3B55]">
                            Recommendation:
                          </strong>{" "}
                          {mc.recommendation}
                          {mc.rest_days != null
                            ? ` (${mc.rest_days} day${mc.rest_days === 1 ? "" : "s"} rest)`
                            : ""}
                        </p>
                        {(mc.valid_from || mc.valid_until) && (
                          <p className="mt-0.5 text-[11px] text-[#6B8794]">
                            Valid: {mc.valid_from ?? "—"} to{" "}
                            {mc.valid_until ?? "—"}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(selectedAppt.secretary_notes ||
                selectedAppt.cancellation_reason) && (
                <div className="rounded-xl border border-[#E2ECEE] bg-slate-50 p-3 text-[#4F6D7A]">
                  {selectedAppt.secretary_notes && (
                    <p>
                      <strong className="text-[#0D3B55]">Clinic Notes:</strong>{" "}
                      {selectedAppt.secretary_notes}
                    </p>
                  )}
                  {selectedAppt.cancellation_reason && (
                    <p>
                      <strong className="text-red-700">
                        Cancellation Reason:
                      </strong>{" "}
                      {selectedAppt.cancellation_reason}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#EDF3F5] pt-4">
              {selectedAppt.status === "completed" && (
                <Link
                  href="/dashboard/patient/book"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#138A72] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F735F]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Request Follow-up Consultation</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                className="rounded-xl border border-[#DCE7EC] px-4 py-2 text-xs font-semibold text-[#0D3B55] hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Request Reschedule Modal (Requires Super Admin Approval) */}
      {rescheduleAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#072B2D]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#EDF3F5] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#0D3B55]">
                  Request Reschedule
                </h2>
                <p className="mt-0.5 text-xs text-[#6B8794]">
                  {rescheduleAppt.appointment_number} · Requires Super Admin
                  approval
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                aria-label="Close reschedule modal"
                className="rounded-lg p-1 text-[#6B8794] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl bg-[#FAFDFE] p-3 text-[#4F6D7A] ring-1 ring-[#E2ECEE]">
                <span className="font-semibold text-[#0D3B55]">
                  Current Schedule:
                </span>{" "}
                {new Date(rescheduleAppt.scheduled_at).toLocaleString("en-PH", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </div>

              <div>
                <label
                  htmlFor="reschedule-date"
                  className="mb-1 block font-semibold text-[#0D3B55]"
                >
                  Preferred New Date
                </label>
                <select
                  id="reschedule-date"
                  value={rescheduleDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setRescheduleDate(nextDate);
                    const nextSlots = generate15MinSlots(nextDate).filter(
                      (s) => !s.disabled
                    );
                    if (!nextSlots.some((s) => s.value === rescheduleTime)) {
                      setRescheduleTime(nextSlots[0]?.value ?? "");
                    }
                  }}
                  className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                >
                  {rescheduleDateOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reschedule-time"
                  className="mb-1 block font-semibold text-[#0D3B55]"
                >
                  Preferred New Time (15-min intervals)
                </label>
                <select
                  id="reschedule-time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  disabled={rescheduleSlots.length === 0}
                  className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72] disabled:bg-slate-50"
                >
                  {rescheduleSlots.length === 0 ? (
                    <option value="">No slots left today — pick next day</option>
                  ) : (
                    rescheduleSlots.map((slot) => (
                      <option key={slot.value} value={slot.value}>
                        {slot.label}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reschedule-reason"
                  className="mb-1 block font-semibold text-[#0D3B55]"
                >
                  Reason for Rescheduling (optional)
                </label>
                <textarea
                  id="reschedule-reason"
                  rows={2}
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="e.g. Schedule conflict at work"
                  className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                />
              </div>

              {rescheduleError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{rescheduleError}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#EDF3F5] pt-4">
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="rounded-xl border border-[#DCE7EC] px-4 py-2 text-xs font-semibold text-[#0D3B55] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rescheduling || !rescheduleTime}
                onClick={handleRequestReschedule}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#138A72] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F735F] disabled:opacity-60"
              >
                {rescheduling && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Submit Request</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
