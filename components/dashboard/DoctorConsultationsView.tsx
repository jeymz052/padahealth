"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { triggerAppointmentNotification } from "@/lib/notifications/client";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  formatConsultationTypeLabel,
  type DashboardProfile,
} from "@/lib/types/dashboard";
import {
  Activity,
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  FileBadge2,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Paperclip,
  Pill,
  Play,
  Save,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Upload,
  UserRound,
  Video,
  X,
} from "lucide-react";

interface PatientProfileNested {
  date_of_birth: string | null;
  sex: string | null;
  complete_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_phone: string | null;
  existing_medical_conditions: string | null;
  allergies: string | null;
  current_medications: string | null;
}

interface PatientNested {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string | null;
  patient_profile: PatientProfileNested | PatientProfileNested[] | null;
}

export interface ConsultationRecordRow {
  id: string;
  chief_complaint: string;
  clinical_assessment: string | null;
  diagnosis: string | null;
  treatment_plan: string | null;
  clinical_notes: string | null;
  recommended_follow_up_date: string | null;
  follow_up_notes: string | null;
  created_at: string;
}

export interface PrescriptionMed {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
}

export interface PrescriptionRow {
  id: string;
  prescription_number: string;
  medications: PrescriptionMed[];
  additional_notes: string | null;
  issued_at: string;
}

export interface MedicalCertificateRow {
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

export interface AttachmentRow {
  id: string;
  uploaded_by: string;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size_bytes: number | null;
  description: string | null;
  created_at: string;
}

export interface DoctorAppointmentDetail {
  id: string;
  appointment_number: string;
  patient_id: string;
  doctor_id: string | null;
  consultation_type: string;
  consultation_method: "chat" | "video";
  scheduled_at: string;
  status: string;
  chief_complaint: string;
  symptoms: string | null;
  symptom_duration: string | null;
  relevant_medical_history: string | null;
  is_follow_up: boolean;
  medical_certificate_requested: boolean;
  consultation_link?: string | null;
  started_at: string | null;
  completed_at: string | null;
  patient: PatientNested | null;
  attachments: AttachmentRow[];
  consultation_record: ConsultationRecordRow | ConsultationRecordRow[] | null;
  prescriptions: PrescriptionRow[];
  medical_certificates: MedicalCertificateRow[];
}

export interface PatientHistorySummary {
  id: string;
  appointment_id: string;
  patient_id: string;
  chief_complaint: string;
  diagnosis: string | null;
  treatment_plan: string | null;
  recommended_follow_up_date: string | null;
  created_at: string;
}

type FilterTab =
  | "all"
  | "today"
  | "pending"
  | "ongoing"
  | "completed"
  | "follow_ups";

const CONSULTATION_TYPE_LABELS: Record<string, string> = {
  general_physician: "General Physician",
  internal_medicine: "Internal Medicine",
  pediatrics: "Pediatrics",
  ob_gyn: "OB-GYN",
};

const STATUS_BADGES: Record<string, string> = {
  pending_confirmation: "bg-amber-50 text-amber-700 border-amber-200",
  pending_payment: "bg-orange-50 text-orange-700 border-orange-200",
  confirmed: "bg-sky-50 text-sky-700 border-sky-200",
  assigned_to_doctor: "bg-indigo-50 text-indigo-700 border-indigo-200",
  ongoing: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
  rescheduled: "bg-purple-50 text-purple-700 border-purple-200",
  no_show: "bg-slate-100 text-slate-600 border-slate-200",
};

function normalizeOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

function computeAge(dob: string | null | undefined): string {
  if (!dob) return "—";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return `${age} yrs`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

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

export default function DoctorConsultationsView({
  profile,
  appointments: initialAppointments,
  previousRecords,
  doctorFbLink: initialDoctorFbLink = null,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: DoctorAppointmentDetail[];
  previousRecords: PatientHistorySummary[];
  doctorFbLink?: string | null;
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [appointments, setAppointments] = useState(initialAppointments);
  const [doctorFbLink, setDoctorFbLink] = useState(initialDoctorFbLink ?? "");
  const [consultationLinkInput, setConsultationLinkInput] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [todayStr, setTodayStr] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Consultation form state
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [clinicalAssessment, setClinicalAssessment] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");

  // Action states
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
  }, []);

  const selectedAppt = useMemo(
    () => appointments.find((a) => a.id === selectedId) ?? null,
    [appointments, selectedId]
  );

  const openAppointment = (appt: DoctorAppointmentDetail) => {
    const rec = normalizeOne(appt.consultation_record);
    setSelectedId(appt.id);
    setChiefComplaint(rec?.chief_complaint ?? appt.chief_complaint ?? "");
    setClinicalAssessment(rec?.clinical_assessment ?? "");
    setDiagnosis(rec?.diagnosis ?? "");
    setTreatmentPlan(rec?.treatment_plan ?? "");
    setClinicalNotes(rec?.clinical_notes ?? "");
    setFollowUpDate(rec?.recommended_follow_up_date ?? "");
    setFollowUpNotes(rec?.follow_up_notes ?? "");
    setConsultationLinkInput(appt.consultation_link ?? "");
    setFeedback(null);
  };

  const handleSaveConsultationLink = async () => {
    if (!selectedAppt) return;
    setSavingLink(true);
    setFeedback(null);

    if (selectedAppt.consultation_method === "chat") {
      const trimmedFb = doctorFbLink.trim() || null;
      const { error: fbErr } = await supabase
        .from("doctor_profiles")
        .update({ fb_link: trimmedFb })
        .eq("user_id", profile.id);

      if (fbErr) {
        setSavingLink(false);
        setFeedback({ type: "error", text: fbErr.message });
        return;
      }

      const { error: apptErr } = await supabase
        .from("appointments")
        .update({ consultation_link: trimmedFb })
        .eq("id", selectedAppt.id);

      setSavingLink(false);
      if (apptErr) {
        setFeedback({ type: "error", text: apptErr.message });
        return;
      }

      setAppointments((prev) =>
        prev.map((a) =>
          a.id === selectedAppt.id ? { ...a, consultation_link: trimmedFb } : a
        )
      );
      setFeedback({ type: "success", text: "Doctor Facebook chat link saved." });
      if (trimmedFb) {
        triggerAppointmentNotification({
          event: "consultation_link_ready",
          appointmentId: selectedAppt.id,
        });
      }
      router.refresh();
      return;
    }

    const trimmedVideo = consultationLinkInput.trim() || null;
    const { error } = await supabase
      .from("appointments")
      .update({ consultation_link: trimmedVideo })
      .eq("id", selectedAppt.id);

    setSavingLink(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppt.id ? { ...a, consultation_link: trimmedVideo } : a
      )
    );
    setFeedback({ type: "success", text: "Video consultation link saved." });
    if (trimmedVideo) {
      triggerAppointmentNotification({
        event: "consultation_link_ready",
        appointmentId: selectedAppt.id,
      });
    }
    router.refresh();
  };

  // Counts
  const todaysCount = useMemo(
    () =>
      todayStr
        ? appointments.filter((a) => a.scheduled_at.slice(0, 10) === todayStr).length
        : 0,
    [appointments, todayStr]
  );

  const pendingCount = useMemo(
    () =>
      appointments.filter((a) =>
        [
          "pending_confirmation",
          "pending_payment",
          "confirmed",
          "assigned_to_doctor",
        ].includes(a.status)
      ).length,
    [appointments]
  );

  const ongoingCount = useMemo(
    () => appointments.filter((a) => a.status === "ongoing").length,
    [appointments]
  );

  const completedCount = useMemo(
    () => appointments.filter((a) => a.status === "completed").length,
    [appointments]
  );

  const followUpsCount = useMemo(
    () =>
      appointments.filter((a) => {
        const rec = normalizeOne(a.consultation_record);
        return Boolean(rec?.recommended_follow_up_date) || a.is_follow_up;
      }).length,
    [appointments]
  );

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((appt) => {
      if (activeTab === "today" && todayStr) {
        if (appt.scheduled_at.slice(0, 10) !== todayStr) return false;
      } else if (activeTab === "pending") {
        if (
          ![
            "pending_confirmation",
            "pending_payment",
            "confirmed",
            "assigned_to_doctor",
          ].includes(appt.status)
        ) {
          return false;
        }
      } else if (activeTab === "ongoing") {
        if (appt.status !== "ongoing") return false;
      } else if (activeTab === "completed") {
        if (appt.status !== "completed") return false;
      } else if (activeTab === "follow_ups") {
        const rec = normalizeOne(appt.consultation_record);
        if (!rec?.recommended_follow_up_date && !appt.is_follow_up) return false;
      }

      const apptDay = appt.scheduled_at.slice(0, 10);
      if (dateRange.from && apptDay < dateRange.from) return false;
      if (dateRange.to && apptDay > dateRange.to) return false;

      if (!q) return true;
      const rec = normalizeOne(appt.consultation_record);
      return [
        appt.appointment_number,
        appt.patient?.full_name,
        appt.patient?.email,
        appt.chief_complaint,
        rec?.diagnosis,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [appointments, activeTab, searchQuery, todayStr, dateRange]);

  const ensureConsultationRecord = async (
    appt: DoctorAppointmentDetail
  ): Promise<string | null> => {
    const existing = normalizeOne(appt.consultation_record);
    const payload = {
      appointment_id: appt.id,
      patient_id: appt.patient_id,
      doctor_id: profile.id,
      chief_complaint: chiefComplaint.trim() || appt.chief_complaint,
      clinical_assessment: clinicalAssessment.trim() || null,
      diagnosis: diagnosis.trim() || null,
      treatment_plan: treatmentPlan.trim() || null,
      clinical_notes: clinicalNotes.trim() || null,
      recommended_follow_up_date: followUpDate || null,
      follow_up_notes: followUpNotes.trim() || null,
    };

    const { data, error } = await supabase
      .from("consultation_records")
      .upsert(payload, { onConflict: "appointment_id" })
      .select()
      .single();

    if (error || !data) {
      setFeedback({
        type: "error",
        text: error?.message ?? "Failed to save consultation record.",
      });
      return existing?.id ?? null;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appt.id
          ? { ...a, consultation_record: data as ConsultationRecordRow }
          : a
      )
    );

    return (data as ConsultationRecordRow).id;
  };

  const handleStartConsultation = async (appt: DoctorAppointmentDetail) => {
    setSaving(true);
    setFeedback(null);
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("appointments")
      .update({ status: "ongoing", started_at: nowIso })
      .eq("id", appt.id);

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appt.id ? { ...a, status: "ongoing", started_at: nowIso } : a
      )
    );
    setFeedback({ type: "success", text: "Consultation started." });
    triggerAppointmentNotification({
      event: "consultation_started",
      appointmentId: appt.id,
    });
    router.refresh();
  };

  const handleSaveNotes = async () => {
    if (!selectedAppt) return;
    setSaving(true);
    setFeedback(null);
    const id = await ensureConsultationRecord(selectedAppt);
    setSaving(false);
    if (id) {
      setFeedback({
        type: "success",
        text: "Clinical notes, diagnosis, and follow-up date saved.",
      });
      router.refresh();
    }
  };

  const handleCompleteConsultation = async () => {
    if (!selectedAppt) return;
    setSaving(true);
    setFeedback(null);

    const recordId = await ensureConsultationRecord(selectedAppt);
    if (!recordId) {
      setSaving(false);
      return;
    }

    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("appointments")
      .update({ status: "completed", completed_at: nowIso })
      .eq("id", selectedAppt.id);

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppt.id
          ? { ...a, status: "completed", completed_at: nowIso }
          : a
      )
    );
    triggerAppointmentNotification({
      event: "consultation_completed",
      appointmentId: selectedAppt.id,
    });
    setFeedback({
      type: "success",
      text: "Consultation marked as completed and saved to the patient's profile.",
    });
    router.refresh();
  };

  const handleUploadDoctorFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    category: "Prescription" | "Medical Certificate" | "Clinical File"
  ) => {
    const file = e.target.files?.[0];
    if (!file || !selectedAppt) return;

    setUploadingTarget(category);
    setFeedback(null);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const prefix = category.toLowerCase().replace(/\s+/g, "-");
    const filePath = `${selectedAppt.patient_id}/${selectedAppt.id}/${prefix}-${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("medical-attachments")
      .upload(filePath, file, { upsert: false });

    if (uploadError) {
      setUploadingTarget(null);
      setFeedback({ type: "error", text: uploadError.message });
      return;
    }

    const { data: attRow, error: insertError } = await supabase
      .from("appointment_attachments")
      .insert({
        appointment_id: selectedAppt.id,
        uploaded_by: profile.id,
        file_name: file.name,
        file_path: filePath,
        mime_type: file.type || null,
        file_size_bytes: file.size,
        description: category,
      })
      .select()
      .single();

    setUploadingTarget(null);
    if (insertError || !attRow) {
      setFeedback({
        type: "error",
        text: insertError?.message ?? "Failed to save uploaded file.",
      });
      return;
    }

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppt.id
          ? { ...a, attachments: [...a.attachments, attRow as AttachmentRow] }
          : a
      )
    );
    setFeedback({
      type: "success",
      text: `${category} "${file.name}" uploaded and shared with patient.`,
    });
    e.target.value = "";
    router.refresh();
  };

  const handleDeleteAttachment = async (att: AttachmentRow) => {
    if (!selectedAppt) return;
    setFeedback(null);
    await supabase.storage.from("medical-attachments").remove([att.file_path]);
    const { error } = await supabase
      .from("appointment_attachments")
      .delete()
      .eq("id", att.id);

    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppt.id
          ? {
              ...a,
              attachments: a.attachments.filter((item) => item.id !== att.id),
            }
          : a
      )
    );
    setFeedback({ type: "success", text: `${att.file_name} removed.` });
    router.refresh();
  };

  const handleOpenFile = async (path: string, downloadName?: string) => {
    const { data } = await supabase.storage
      .from("medical-attachments")
      .createSignedUrl(
        path,
        300,
        downloadName ? { download: downloadName } : undefined
      );
    if (!data?.signedUrl) return;
    if (downloadName) {
      const a = document.createElement("a");
      a.href = data.signedUrl;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  const selectedPatientProfile = selectedAppt
    ? normalizeOne(selectedAppt.patient?.patient_profile)
    : null;

  const selectedPatientHistory = useMemo(() => {
    if (!selectedAppt) return [];
    return previousRecords.filter(
      (r) =>
        r.patient_id === selectedAppt.patient_id &&
        r.appointment_id !== selectedAppt.id
    );
  }, [previousRecords, selectedAppt]);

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
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
              Consultations & Appointments
            </h2>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              Review patient profiles, conduct consultations, record diagnoses,
              issue prescriptions & medical certificates, and schedule follow-ups.
            </p>
          </div>
        </div>

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <PastelStatCard
            title="Today's Visits"
            value={todaysCount}
            subtitle="Today"
            tone="blue"
            icon={<CalendarClock className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Pending Queue"
            value={pendingCount}
            subtitle="Waiting"
            tone="peach"
            icon={<Clock className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Ongoing"
            value={ongoingCount}
            subtitle="In Progress"
            tone="pink"
            icon={<Stethoscope className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Completed"
            value={completedCount}
            subtitle="Records Saved"
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2ECEE] pb-3">
          {(
            [
              { key: "all", label: "All Assigned", count: appointments.length },
              { key: "today", label: "Today's", count: todaysCount },
              { key: "pending", label: "Pending", count: pendingCount },
              { key: "ongoing", label: "Ongoing", count: ongoingCount },
              { key: "completed", label: "Completed", count: completedCount },
              { key: "follow_ups", label: "Follow-Up Patients", count: followUpsCount },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#073B3A] text-white shadow-xs"
                    : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-[#EFF5F7] text-[#355362]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Appointment Cards */}
        {filteredAppointments.length === 0 ? (
          <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center shadow-2xs">
            <Stethoscope className="mx-auto h-10 w-10 text-[#9AB3BF]" />
            <p className="mt-3 text-sm font-bold text-[#0D3B55]">
              No consultations found
            </p>
            <p className="mt-1 text-xs text-[#6B8794]">
              Assigned appointments matching this filter will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAppointments.map((appt) => {
              const rec = normalizeOne(appt.consultation_record);
              const badgeClass =
                STATUS_BADGES[appt.status] ??
                "bg-slate-100 text-slate-700 border-slate-200";
              return (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2ECEE] bg-white p-4 shadow-2xs transition hover:border-[#C5DCE2]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1D9A8E]">
                        {appt.appointment_number}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeClass}`}
                      >
                        {appt.status.replace(/_/g, " ")}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F6F8] px-2.5 py-0.5 text-[11px] font-medium text-[#355362]">
                        {appt.consultation_method === "video" ? (
                          <Video className="h-3 w-3 text-[#1D9A8E]" />
                        ) : (
                          <MessageSquare className="h-3 w-3 text-[#1D9A8E]" />
                        )}
                        {appt.consultation_method.toUpperCase()}
                      </span>
                      {appt.medical_certificate_requested && (
                        <span className="rounded-full bg-[#FFF8F1] px-2.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                          Med Cert Requested
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-bold text-[#0D3B55]">
                      {appt.patient?.full_name ?? "Patient"}{" "}
                      <span className="text-xs font-normal text-[#6B8794]">
                        · {formatConsultationTypeLabel(appt.consultation_type)}
                      </span>
                    </p>
                    <p className="line-clamp-1 text-xs text-[#4C6B7A]">
                      <span className="font-semibold">Chief Complaint:</span>{" "}
                      {appt.chief_complaint}
                      {rec?.diagnosis ? ` · Dx: ${rec.diagnosis}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right text-xs">
                      <p className="font-semibold text-[#0D3B55]">
                        {formatDateTime(appt.scheduled_at)}
                      </p>
                      <p className="text-[11px] text-[#6B8794]">
                        {appt.prescriptions.length} Rx ·{" "}
                        {appt.medical_certificates.length} Cert
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAppointment(appt)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5250]"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Open Consultation
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CONSULTATION MANAGEMENT WORKSPACE MODAL */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5">
          <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#DCE7EC] bg-[#F8FBFD] shadow-2xl">
            {/* Sticky Modal Header */}
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2ECEE] bg-white px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D9A8E]">
                    {selectedAppt.appointment_number}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      STATUS_BADGES[selectedAppt.status] ??
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {selectedAppt.status.replace(/_/g, " ")}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-bold text-[#0D3B55]">
                  {selectedAppt.patient?.full_name ?? "Patient"} — Consultation
                  Profile
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedAppt.status !== "ongoing" &&
                  selectedAppt.status !== "completed" &&
                  selectedAppt.status !== "cancelled" && (
                    <button
                      type="button"
                      onClick={() => handleStartConsultation(selectedAppt)}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6CA8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#155687] disabled:opacity-60"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start Consultation
                    </button>
                  )}
                {selectedAppt.status !== "completed" &&
                  selectedAppt.status !== "cancelled" && (
                    <button
                      type="button"
                      onClick={handleCompleteConsultation}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Mark Completed
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-5 p-6 text-xs">
              {feedback && (
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 font-medium ${
                    feedback.type === "success"
                      ? "border-[#BBE5DC] bg-[#E8F8F4] text-[#116E63]"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {feedback.type === "success" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    {feedback.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    className="rounded p-0.5"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* PATIENT INFORMATION + MEDICAL INFORMATION */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left: Patient Info & Medical Baseline */}
                <div className="space-y-4 lg:col-span-5">
                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-4">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0D3B55]">
                      <UserRound className="h-3.5 w-3.5 text-[#1D9A8E]" />
                      Patient Information
                    </h4>
                    <div className="mt-3 space-y-1.5 text-[#355362]">
                      <p>
                        <span className="font-semibold text-[#0D3B55]">
                          Full Name:
                        </span>{" "}
                        {selectedAppt.patient?.full_name ?? "—"}
                      </p>
                      <p>
                        <span className="font-semibold text-[#0D3B55]">
                          Age / Sex:
                        </span>{" "}
                        {computeAge(selectedPatientProfile?.date_of_birth)} ·{" "}
                        <span className="capitalize">
                          {selectedPatientProfile?.sex?.replace(/_/g, " ") || "—"}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold text-[#0D3B55]">
                          Email:
                        </span>{" "}
                        {selectedAppt.patient?.email ?? "—"}
                      </p>
                      <p>
                        <span className="font-semibold text-[#0D3B55]">
                          Mobile:
                        </span>{" "}
                        {selectedAppt.patient?.mobile_number ?? "—"}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-4">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0D3B55]">
                      <Activity className="h-3.5 w-3.5 text-[#1D9A8E]" />
                      Medical Information
                    </h4>
                    <div className="mt-3 space-y-2 text-[#355362]">
                      <div>
                        <span className="font-semibold text-[#0D3B55]">
                          Chief Complaint:
                        </span>
                        <p className="mt-0.5 rounded-lg bg-[#F8FBFD] p-2">
                          {selectedAppt.chief_complaint}
                        </p>
                      </div>
                      {selectedAppt.symptoms && (
                        <p>
                          <span className="font-semibold text-[#0D3B55]">
                            Symptoms:
                          </span>{" "}
                          {selectedAppt.symptoms}
                          {selectedAppt.symptom_duration
                            ? ` (${selectedAppt.symptom_duration})`
                            : ""}
                        </p>
                      )}
                      {selectedAppt.relevant_medical_history && (
                        <p>
                          <span className="font-semibold text-[#0D3B55]">
                            Relevant History:
                          </span>{" "}
                          {selectedAppt.relevant_medical_history}
                        </p>
                      )}
                      <p>
                        <span className="font-semibold text-[#0D3B55]">
                          Existing Conditions:
                        </span>{" "}
                        {selectedPatientProfile?.existing_medical_conditions ||
                          "None reported"}
                      </p>
                      <p className="rounded-lg bg-[#FFF9F6] p-2 text-[#B45309]">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Allergies:
                        </span>{" "}
                        {selectedPatientProfile?.allergies || "No known allergies"}
                      </p>
                      <p>
                        <span className="font-semibold text-[#0D3B55]">
                          Current Medications:
                        </span>{" "}
                        {selectedPatientProfile?.current_medications || "None"}
                      </p>
                    </div>
                  </div>

                  {/* Previous Consultations & Diagnoses */}
                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-4">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0D3B55]">
                      <History className="h-3.5 w-3.5 text-[#1D9A8E]" />
                      Previous Consultations & Diagnoses
                    </h4>
                    {selectedPatientHistory.length === 0 ? (
                      <p className="mt-2 text-[#6B8794]">
                        No previous consultation records on file.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {selectedPatientHistory.slice(0, 5).map((prev) => (
                          <div
                            key={prev.id}
                            className="rounded-xl bg-[#F8FBFD] p-2.5"
                          >
                            <p className="font-semibold text-[#0D3B55]">
                              {prev.diagnosis || prev.chief_complaint}
                            </p>
                            <p className="text-[11px] text-[#6B8794]">
                              {formatDate(prev.created_at)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Attachments & Doctor File Upload */}
                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0D3B55]">
                        <Paperclip className="h-3.5 w-3.5 text-[#1D9A8E]" />
                        Labs & Uploaded Files
                      </h4>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8F8F4] px-2.5 py-1 text-[11px] font-semibold text-[#116E63] hover:bg-[#D7F2EA]">
                        {uploadingTarget === "Clinical File" ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Upload className="h-3 w-3" />
                        )}
                        Upload File
                        <input
                          type="file"
                          onChange={(e) => handleUploadDoctorFile(e, "Clinical File")}
                          disabled={uploadingTarget !== null}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {selectedAppt.attachments.length === 0 ? (
                      <p className="mt-2 text-[#6B8794]">No files attached.</p>
                    ) : (
                      <div className="mt-2.5 space-y-1.5">
                        {selectedAppt.attachments.map((att) => (
                          <div
                            key={att.id}
                            className="flex items-center justify-between rounded-lg bg-[#F8FBFD] px-2.5 py-1.5"
                          >
                            <span className="truncate font-medium text-[#0D3B55]">
                              {att.file_name}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenFile(att.file_path)}
                                className="rounded p-1 text-[#1D9A8E] hover:bg-white"
                                title="Open"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenFile(att.file_path, att.file_name)
                                }
                                className="rounded p-1 text-[#0D3B55] hover:bg-white"
                                title="Download"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Clinical Notes, Rx, Med Cert, Follow-up */}
                <div className="space-y-4 lg:col-span-7">
                  {/* Consultation Link (FB for Chat / Video Link for Video) */}
                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFF5F7] pb-3">
                      <div>
                        <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                          {selectedAppt.consultation_method === "chat" ? (
                            <MessageSquare className="h-4 w-4 text-[#1D9A8E]" />
                          ) : (
                            <Video className="h-4 w-4 text-[#1D9A8E]" />
                          )}
                          {selectedAppt.consultation_method === "chat"
                            ? "Doctor Facebook Chat Link"
                            : "Video Consultation Link"}
                        </h4>
                        <p className="text-[11px] text-[#6B8794]">
                          {selectedAppt.consultation_method === "chat"
                            ? "Patients with chat appointments will be redirected to your Facebook page/Messenger link."
                            : "Paste your Google Meet, Zoom, or video room link so the patient can join."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveConsultationLink}
                        disabled={savingLink}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
                      >
                        {savingLink ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save Link
                      </button>
                    </div>
                    <div className="mt-3">
                      {selectedAppt.consultation_method === "chat" ? (
                        <input
                          type="url"
                          value={doctorFbLink}
                          onChange={(e) => setDoctorFbLink(e.target.value)}
                          placeholder="https://m.me/your-page or https://facebook.com/your-page"
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      ) : (
                        <input
                          type="url"
                          value={consultationLinkInput}
                          onChange={(e) => setConsultationLinkInput(e.target.value)}
                          placeholder="https://meet.google.com/xxx-xxxx-xxx"
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      )}
                    </div>
                  </div>

                  {/* Clinical Notes & Diagnosis */}
                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-[#EFF5F7] pb-3">
                      <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                        <FileText className="h-4 w-4 text-[#1D9A8E]" />
                        Clinical Assessment, Diagnosis & Follow-Up
                      </h4>
                      <button
                        type="button"
                        onClick={handleSaveNotes}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Record
                      </button>
                    </div>

                    <div className="mt-4 space-y-3">
                      <div>
                        <label className="mb-1 block font-semibold text-[#0D3B55]">
                          Chief Complaint
                        </label>
                        <input
                          type="text"
                          value={chiefComplaint}
                          onChange={(e) => setChiefComplaint(e.target.value)}
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#0D3B55]">
                          Diagnosis
                        </label>
                        <input
                          type="text"
                          value={diagnosis}
                          onChange={(e) => setDiagnosis(e.target.value)}
                          placeholder="e.g. Acute Upper Respiratory Tract Infection"
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#0D3B55]">
                          Clinical Assessment
                        </label>
                        <textarea
                          rows={2}
                          value={clinicalAssessment}
                          onChange={(e) => setClinicalAssessment(e.target.value)}
                          placeholder="Objective findings & clinical assessment..."
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#0D3B55]">
                          Treatment Plan
                        </label>
                        <textarea
                          rows={2}
                          value={treatmentPlan}
                          onChange={(e) => setTreatmentPlan(e.target.value)}
                          placeholder="Medications, lifestyle advice, warning signs..."
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#0D3B55]">
                          Clinical Notes
                        </label>
                        <textarea
                          rows={2}
                          value={clinicalNotes}
                          onChange={(e) => setClinicalNotes(e.target.value)}
                          placeholder="Additional consultation notes..."
                          className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 flex items-center gap-1 font-semibold text-[#0D3B55]">
                            <CalendarCheck className="h-3.5 w-3.5 text-[#1D9A8E]" />
                            Recommended Follow-Up Date
                          </label>
                          <input
                            type="date"
                            value={followUpDate}
                            onChange={(e) => setFollowUpDate(e.target.value)}
                            className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-[#0D3B55]">
                            Follow-Up Notes
                          </label>
                          <input
                            type="text"
                            value={followUpNotes}
                            onChange={(e) => setFollowUpNotes(e.target.value)}
                            placeholder="e.g. Repeat CBC prior to visit"
                            className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Upload Prescription Section */}
                  <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                          <Pill className="h-4 w-4 text-[#9D174D]" />
                          Prescription Upload
                        </h4>
                        <p className="text-[11px] text-[#6B8794]">
                          Upload your prepared prescription (PDF or image) for
                          the patient to download.
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9D174D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#831843]">
                        {uploadingTarget === "Prescription" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        Upload Prescription
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          onChange={(e) =>
                            handleUploadDoctorFile(e, "Prescription")
                          }
                          disabled={uploadingTarget !== null}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {selectedAppt.attachments.filter(
                      (a) => a.description === "Prescription"
                    ).length > 0 && (
                      <div className="mt-3 space-y-2">
                        {selectedAppt.attachments
                          .filter((a) => a.description === "Prescription")
                          .map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center justify-between rounded-xl border border-[#F2D5EB] bg-[#FDF9FC] px-3.5 py-2.5"
                            >
                              <span className="truncate font-semibold text-[#0D3B55]">
                                {att.file_name}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenFile(att.file_path)}
                                  className="rounded-lg p-1.5 text-[#1D9A8E] hover:bg-white"
                                  title="Open"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenFile(att.file_path, att.file_name)
                                  }
                                  className="rounded-lg p-1.5 text-[#0D3B55] hover:bg-white"
                                  title="Download"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAttachment(att)}
                                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                                  title="Remove"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Upload Medical Certificate Section (only when requested) */}
                  {selectedAppt.medical_certificate_requested && (
                    <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                            <FileBadge2 className="h-4 w-4 text-[#B45309]" />
                            Medical Certificate Upload
                          </h4>
                          <p className="text-[11px] text-[#6B8794]">
                            Upload your signed medical certificate (PDF or image)
                            for the patient to download.
                          </p>
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#92400E]">
                          {uploadingTarget === "Medical Certificate" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          Upload Med Certificate
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={(e) =>
                              handleUploadDoctorFile(e, "Medical Certificate")
                            }
                            disabled={uploadingTarget !== null}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {selectedAppt.attachments.filter(
                        (a) => a.description === "Medical Certificate"
                      ).length > 0 && (
                        <div className="mt-3 space-y-2">
                          {selectedAppt.attachments
                            .filter((a) => a.description === "Medical Certificate")
                            .map((att) => (
                              <div
                                key={att.id}
                                className="flex items-center justify-between rounded-xl border border-[#F5DEC9] bg-[#FFFBF7] px-3.5 py-2.5"
                              >
                                <span className="truncate font-semibold text-[#0D3B55]">
                                  {att.file_name}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenFile(att.file_path)}
                                    className="rounded-lg p-1.5 text-[#1D9A8E] hover:bg-white"
                                    title="Open"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenFile(att.file_path, att.file_name)
                                    }
                                    className="rounded-lg p-1.5 text-[#0D3B55] hover:bg-white"
                                    title="Download"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAttachment(att)}
                                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                                    title="Remove"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
