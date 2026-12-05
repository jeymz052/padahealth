"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  Activity,
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  ExternalLink,
  FileBadge2,
  FileText,
  HeartPulse,
  Loader2,
  MapPin,
  Paperclip,
  Phone,
  Pill,
  Printer,
  ShieldAlert,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";

export interface PatientBaselineProfile {
  user_id: string;
  date_of_birth: string | null;
  sex: "male" | "female" | "other" | "prefer_not_to_say" | null;
  complete_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_phone: string | null;
  existing_medical_conditions: string | null;
  allergies: string | null;
  current_medications: string | null;
}

export interface AttachmentItem {
  id: string;
  uploaded_by?: string;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size_bytes: number | null;
  description: string | null;
  created_at: string;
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
  created_at: string;
  updated_at: string;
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

export interface MedicalRecordAppointment {
  id: string;
  appointment_number: string;
  patient_id: string;
  doctor_id: string | null;
  consultation_type: string;
  consultation_method: "chat" | "video";
  scheduled_at: string;
  completed_at: string | null;
  status: string;
  chief_complaint: string;
  symptoms: string | null;
  symptom_duration: string | null;
  relevant_medical_history: string | null;
  is_follow_up: boolean;
  doctor: {
    user_id: string;
    specialty: string;
    prc_license_number: string | null;
    ptr_number: string | null;
    profile?: { full_name: string | null } | null;
  } | null;
  attachments: AttachmentItem[];
  consultation_record: ConsultationRecordItem | ConsultationRecordItem[] | null;
  prescriptions: PrescriptionItem[];
  medical_certificates: MedicalCertificateItem[];
}

type RecordsTab = "records" | "prescriptions" | "certificates" | "attachments";

const CONSULTATION_TYPE_LABELS: Record<string, string> = {
  general_physician: "General Physician",
  internal_medicine: "Internal Medicine",
  pediatrics: "Pediatrics",
  ob_gyn: "OB-GYN",
};

const SEX_LABELS: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

function normalizeRecord(
  record: ConsultationRecordItem | ConsultationRecordItem[] | null
): ConsultationRecordItem | null {
  if (!record) return null;
  return Array.isArray(record) ? record[0] ?? null : record;
}

function formatDate(dateIso: string | null | undefined): string {
  if (!dateIso) return "—";
  return new Date(dateIso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(dateIso: string | null | undefined): string {
  if (!dateIso) return "—";
  return new Date(dateIso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function triggerHtmlDownload(filename: string, html: string) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function PatientMedicalRecordsView({
  profile,
  patientBaseline: initialBaseline,
  appointments,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  patientBaseline: PatientBaselineProfile | null;
  appointments: MedicalRecordAppointment[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });
  const [activeTab, setActiveTab] = useState<RecordsTab>("records");
  const [selectedAppt, setSelectedAppt] = useState<MedicalRecordAppointment | null>(null);

  // Baseline Medical Profile state & edit modal
  const [baseline, setBaseline] = useState<PatientBaselineProfile | null>(initialBaseline);
  const [editingBaseline, setEditingBaseline] = useState(false);
  const [savingBaseline, setSavingBaseline] = useState(false);
  const [baselineError, setBaselineError] = useState<string | null>(null);
  const [baselineSuccess, setBaselineSuccess] = useState<string | null>(null);

  const [formDob, setFormDob] = useState(initialBaseline?.date_of_birth ?? "");
  const [formSex, setFormSex] = useState(initialBaseline?.sex ?? "");
  const [formAddress, setFormAddress] = useState(initialBaseline?.complete_address ?? "");
  const [formEmergencyName, setFormEmergencyName] = useState(
    initialBaseline?.emergency_contact_name ?? ""
  );
  const [formEmergencyRel, setFormEmergencyRel] = useState(
    initialBaseline?.emergency_contact_relationship ?? ""
  );
  const [formEmergencyPhone, setFormEmergencyPhone] = useState(
    initialBaseline?.emergency_contact_phone ?? ""
  );
  const [formConditions, setFormConditions] = useState(
    initialBaseline?.existing_medical_conditions ?? ""
  );
  const [formAllergies, setFormAllergies] = useState(initialBaseline?.allergies ?? "");
  const [formMedications, setFormMedications] = useState(
    initialBaseline?.current_medications ?? ""
  );

  // Storage signed URLs
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingAsset, setLoadingAsset] = useState<string | null>(null);

  // Appointments that have clinical records, completed status, prescriptions, or med certs
  const clinicalAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      const rec = normalizeRecord(appt.consultation_record);
      return (
        appt.status === "completed" ||
        rec !== null ||
        appt.prescriptions.length > 0 ||
        appt.medical_certificates.length > 0
      );
    });
  }, [appointments]);

  // Flattened prescriptions, certificates, and attachments for dedicated tabs
  const allPrescriptions = useMemo(() => {
    return appointments.flatMap((appt) =>
      appt.prescriptions.map((rx) => ({ rx, appt }))
    );
  }, [appointments]);

  const allCertificates = useMemo(() => {
    return appointments.flatMap((appt) =>
      appt.medical_certificates.map((mc) => ({ mc, appt }))
    );
  }, [appointments]);

  const allAttachments = useMemo(() => {
    return appointments.flatMap((appt) =>
      appt.attachments.map((att) => ({ att, appt }))
    );
  }, [appointments]);

  const uploadedPrescriptions = useMemo(() => {
    return allAttachments.filter(
      ({ att }) => att.description === "Prescription"
    );
  }, [allAttachments]);

  const uploadedCertificates = useMemo(() => {
    return allAttachments.filter(
      ({ att }) => att.description === "Medical Certificate"
    );
  }, [allAttachments]);

  const followUpCount = useMemo(() => {
    return clinicalAppointments.filter((appt) => {
      const rec = normalizeRecord(appt.consultation_record);
      return Boolean(rec?.recommended_follow_up_date);
    }).length;
  }, [clinicalAppointments]);

  // Search filtering
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return clinicalAppointments.filter((appt) => {
      const recDay = (appt.completed_at ?? appt.scheduled_at).slice(0, 10);
      if (dateRange.from && recDay < dateRange.from) return false;
      if (dateRange.to && recDay > dateRange.to) return false;
      if (!normalizedQuery) return true;
      const rec = normalizeRecord(appt.consultation_record);
      const docName = appt.doctor?.profile?.full_name ?? "";
      const typeLabel =
        CONSULTATION_TYPE_LABELS[appt.consultation_type] ?? appt.consultation_type;
      const haystack = [
        appt.appointment_number,
        docName,
        typeLabel,
        appt.chief_complaint,
        rec?.diagnosis,
        rec?.clinical_assessment,
        rec?.treatment_plan,
        ...appt.prescriptions.map((p) => p.prescription_number),
        ...appt.medical_certificates.map((c) => c.certificate_number),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [clinicalAppointments, normalizedQuery, dateRange]);

  const filteredPrescriptions = useMemo(() => {
    if (!normalizedQuery) return allPrescriptions;
    return allPrescriptions.filter(({ rx, appt }) => {
      const docName = appt.doctor?.profile?.full_name ?? "";
      const meds = rx.medications.map((m) => m.name).join(" ");
      return [rx.prescription_number, docName, meds, appt.appointment_number]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [allPrescriptions, normalizedQuery]);

  const filteredCertificates = useMemo(() => {
    if (!normalizedQuery) return allCertificates;
    return allCertificates.filter(({ mc, appt }) => {
      const docName = appt.doctor?.profile?.full_name ?? "";
      return [
        mc.certificate_number,
        mc.diagnosis_summary,
        docName,
        appt.appointment_number,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [allCertificates, normalizedQuery]);

  const filteredAttachments = useMemo(() => {
    if (!normalizedQuery) return allAttachments;
    return allAttachments.filter(({ att, appt }) => {
      return [att.file_name, att.description, appt.appointment_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [allAttachments, normalizedQuery]);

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

  const handleDownloadStorageFile = async (path: string, fileName: string) => {
    setLoadingAsset(`dl-${path}`);
    const { data } = await supabase.storage
      .from("medical-attachments")
      .createSignedUrl(path, 300, { download: fileName });
    setLoadingAsset(null);
    if (data?.signedUrl) {
      const anchor = document.createElement("a");
      anchor.href = data.signedUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    }
  };

  const handleDownloadPrescription = (
    rx: PrescriptionItem,
    appt: MedicalRecordAppointment
  ) => {
    const doctorName = appt.doctor?.profile?.full_name
      ? `Dr. ${appt.doctor.profile.full_name}`
      : "Attending Physician";
    const medsRows = (Array.isArray(rx.medications) ? rx.medications : [])
      .map(
        (m, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${escapeHtml(m.name)}</strong>${m.dosage ? ` (${escapeHtml(m.dosage)})` : ""}</td>
          <td>${escapeHtml(m.frequency || "—")}</td>
          <td>${escapeHtml(m.duration || "—")}</td>
          <td>${escapeHtml(m.instructions || "As directed")}</td>
        </tr>`
      )
      .join("");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Prescription ${escapeHtml(rx.prescription_number)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0D3B55; margin: 40px; line-height: 1.5; }
    .header { border-bottom: 2px solid #073B3A; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; }
    .brand { font-size: 20px; font-weight: bold; color: #073B3A; }
    .meta { font-size: 12px; color: #4C6B7A; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { border: 1px solid #DCE7EC; padding: 8px 10px; text-align: left; }
    th { background: #F4F8FA; }
    .footer { margin-top: 32px; font-size: 12px; color: #4C6B7A; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">PADA Health — Electronic Prescription</div>
      <div class="meta">Rx No: <strong>${escapeHtml(rx.prescription_number)}</strong> · Appointment: ${escapeHtml(appt.appointment_number)}</div>
    </div>
    <div class="meta" style="text-align:right">
      Issued: ${escapeHtml(formatDate(rx.issued_at))}
    </div>
  </div>
  <p><strong>Patient:</strong> ${escapeHtml(profile.full_name)}<br/>
     <strong>Prescribing Physician:</strong> ${escapeHtml(doctorName)}${
      appt.doctor?.prc_license_number
        ? ` · PRC #${escapeHtml(appt.doctor.prc_license_number)}`
        : ""
    }${
      appt.doctor?.ptr_number ? ` · PTR #${escapeHtml(appt.doctor.ptr_number)}` : ""
    }</p>
  <table>
    <thead>
      <tr><th>#</th><th>Medication & Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr>
    </thead>
    <tbody>${medsRows || '<tr><td colspan="5">No medications listed.</td></tr>'}</tbody>
  </table>
  ${
    rx.additional_notes
      ? `<p style="margin-top:16px"><strong>Additional Notes:</strong> ${escapeHtml(rx.additional_notes)}</p>`
      : ""
  }
  <div class="footer">Generated via PADA Health Patient Portal.</div>
</body>
</html>`;
    triggerHtmlDownload(`${rx.prescription_number}.html`, html);
  };

  const handleDownloadCertificate = (
    mc: MedicalCertificateItem,
    appt: MedicalRecordAppointment
  ) => {
    const doctorName = appt.doctor?.profile?.full_name
      ? `Dr. ${appt.doctor.profile.full_name}`
      : "Attending Physician";
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Medical Certificate ${escapeHtml(mc.certificate_number)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0D3B55; margin: 40px; line-height: 1.6; }
    .header { border-bottom: 2px solid #073B3A; padding-bottom: 12px; margin-bottom: 24px; }
    .brand { font-size: 20px; font-weight: bold; color: #073B3A; }
    .box { border: 1px solid #DCE7EC; border-radius: 8px; padding: 16px; background: #F8FBFD; margin: 16px 0; }
    .footer { margin-top: 36px; font-size: 12px; color: #4C6B7A; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">PADA Health — Medical Certificate</div>
    <div>Certificate No: <strong>${escapeHtml(mc.certificate_number)}</strong> · Issued: ${escapeHtml(formatDate(mc.issued_at))}</div>
  </div>
  <p>This is to certify that <strong>${escapeHtml(profile.full_name)}</strong> was evaluated on <strong>${escapeHtml(formatDate(appt.completed_at ?? appt.scheduled_at))}</strong> (Appointment ${escapeHtml(appt.appointment_number)}).</p>
  <div class="box">
    <p><strong>Clinical Impression / Diagnosis:</strong><br/>${escapeHtml(mc.diagnosis_summary)}</p>
    <p><strong>Recommendation:</strong><br/>${escapeHtml(mc.recommendation)}</p>
    ${
      mc.rest_days !== null
        ? `<p><strong>Recommended Rest:</strong> ${mc.rest_days} day(s)${
            mc.valid_from || mc.valid_until
              ? ` (${escapeHtml(formatDate(mc.valid_from))} to ${escapeHtml(formatDate(mc.valid_until))})`
              : ""
          }</p>`
        : ""
    }
    ${mc.remarks ? `<p><strong>Remarks:</strong> ${escapeHtml(mc.remarks)}</p>` : ""}
  </div>
  <p style="margin-top:28px"><strong>${escapeHtml(doctorName)}</strong><br/>
  ${appt.doctor?.prc_license_number ? `PRC License #${escapeHtml(appt.doctor.prc_license_number)}<br/>` : ""}
  ${appt.doctor?.ptr_number ? `PTR #${escapeHtml(appt.doctor.ptr_number)}` : ""}</p>
  <div class="footer">Generated via PADA Health Patient Portal.</div>
</body>
</html>`;
    triggerHtmlDownload(`${mc.certificate_number}.html`, html);
  };

  const openBaselineEditor = () => {
    setFormDob(baseline?.date_of_birth ?? "");
    setFormSex(baseline?.sex ?? "");
    setFormAddress(baseline?.complete_address ?? "");
    setFormEmergencyName(baseline?.emergency_contact_name ?? "");
    setFormEmergencyRel(baseline?.emergency_contact_relationship ?? "");
    setFormEmergencyPhone(baseline?.emergency_contact_phone ?? "");
    setFormConditions(baseline?.existing_medical_conditions ?? "");
    setFormAllergies(baseline?.allergies ?? "");
    setFormMedications(baseline?.current_medications ?? "");
    setBaselineError(null);
    setEditingBaseline(true);
  };

  const handleSaveBaseline = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBaseline(true);
    setBaselineError(null);
    setBaselineSuccess(null);

    const payload = {
      user_id: profile.id,
      date_of_birth: formDob || null,
      sex: (formSex || null) as PatientBaselineProfile["sex"],
      complete_address: formAddress.trim() || null,
      emergency_contact_name: formEmergencyName.trim() || null,
      emergency_contact_relationship: formEmergencyRel.trim() || null,
      emergency_contact_phone: formEmergencyPhone.trim() || null,
      existing_medical_conditions: formConditions.trim() || null,
      allergies: formAllergies.trim() || null,
      current_medications: formMedications.trim() || null,
    };

    const { error } = await supabase
      .from("patient_profiles")
      .upsert(payload, { onConflict: "user_id" });

    setSavingBaseline(false);

    if (error) {
      setBaselineError(error.message);
      return;
    }

    setBaseline(payload);
    setEditingBaseline(false);
    setBaselineSuccess("Medical profile updated successfully.");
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
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
              Medical Records
            </h2>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              Access your consultation summaries, diagnoses, treatment plans,
              e-prescriptions, medical certificates, and lab uploads.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openBaselineEditor}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0D3B55] transition hover:bg-[#F4F8FA]"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#1D9A8E]" />
              Update Health Profile
            </button>
            <Link
              href="/dashboard/patient/book"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#178177]"
            >
              <CalendarPlus className="h-4 w-4" />
              Book Consultation
            </Link>
          </div>
        </div>

        {/* Success Banner */}
        {baselineSuccess && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#BBE5DC] bg-[#E8F8F4] px-4 py-3 text-xs font-medium text-[#116E63]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {baselineSuccess}
            </span>
            <button
              type="button"
              onClick={() => setBaselineSuccess(null)}
              className="rounded p-0.5 hover:bg-[#1D9A8E]/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <PastelStatCard
            title="Consultation Records"
            value={clinicalAppointments.length}
            subtitle="Completed"
            tone="blue"
            icon={<FileText className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Prescriptions"
            value={allPrescriptions.length + uploadedPrescriptions.length}
            subtitle="Issued"
            tone="pink"
            icon={<Pill className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Med Certificates"
            value={allCertificates.length + uploadedCertificates.length}
            subtitle="Issued"
            tone="peach"
            icon={<FileBadge2 className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Follow-Ups"
            value={followUpCount}
            subtitle="Recommended"
            tone="green"
            icon={<CalendarCheck className="h-4 w-4" />}
          />
        </div>

        {/* Patient Health Baseline Summary Card */}
        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF4F6] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F8F4] text-[#1D9A8E]">
                <HeartPulse className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0D3B55]">
                  Personal Health Baseline
                </h3>
                <p className="text-[11px] text-[#6B8794]">
                  Shared with your doctor during consultations for safer care.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openBaselineEditor}
              className="text-xs font-semibold text-[#1D9A8E] hover:underline"
            >
              Edit Details
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-[#F8FBFD] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                <UserRound className="h-3.5 w-3.5 text-[#1D9A8E]" />
                Demographics
              </p>
              <p className="mt-1.5 text-xs font-semibold text-[#0D3B55]">
                DOB: {baseline?.date_of_birth ? formatDate(baseline.date_of_birth) : "Not set"}
              </p>
              <p className="mt-0.5 text-xs text-[#4C6B7A]">
                Sex: {baseline?.sex ? SEX_LABELS[baseline.sex] ?? baseline.sex : "Not set"}
              </p>
              {baseline?.complete_address && (
                <p className="mt-1 flex items-start gap-1 text-[11px] text-[#6B8794]">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>{baseline.complete_address}</span>
                </p>
              )}
            </div>

            <div className="rounded-xl bg-[#F8FBFD] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                <Activity className="h-3.5 w-3.5 text-[#1D9A8E]" />
                Existing Conditions
              </p>
              <p className="mt-1.5 text-xs text-[#0D3B55]">
                {baseline?.existing_medical_conditions || "None reported"}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFF9F6] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#B45309]">
                <ShieldAlert className="h-3.5 w-3.5" />
                Allergies
              </p>
              <p className="mt-1.5 text-xs font-medium text-[#0D3B55]">
                {baseline?.allergies || "No known allergies"}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FBFD] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                <Phone className="h-3.5 w-3.5 text-[#1D9A8E]" />
                Current Meds & Emergency
              </p>
              <p className="mt-1.5 text-xs text-[#0D3B55]">
                <span className="font-semibold">Meds:</span>{" "}
                {baseline?.current_medications || "None"}
              </p>
              <p className="mt-1 text-[11px] text-[#587482]">
                <span className="font-semibold">Emergency:</span>{" "}
                {baseline?.emergency_contact_name
                  ? `${baseline.emergency_contact_name}${
                      baseline.emergency_contact_relationship
                        ? ` (${baseline.emergency_contact_relationship})`
                        : ""
                    }${
                      baseline.emergency_contact_phone
                        ? ` · ${baseline.emergency_contact_phone}`
                        : ""
                    }`
                  : "Not set"}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2ECEE] pb-3">
          {(
            [
              {
                key: "records",
                label: "Consultation Records",
                count: clinicalAppointments.length,
                icon: ClipboardList,
              },
              {
                key: "prescriptions",
                label: "Prescriptions",
                count: allPrescriptions.length + uploadedPrescriptions.length,
                icon: Pill,
              },
              {
                key: "certificates",
                label: "Med Certificates",
                count: allCertificates.length + uploadedCertificates.length,
                icon: FileBadge2,
              },
              {
                key: "attachments",
                label: "Labs & Uploads",
                count: allAttachments.length,
                icon: Paperclip,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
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
                <Icon className="h-3.5 w-3.5" />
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

        {/* TAB 1: CONSULTATION RECORDS */}
        {activeTab === "records" && (
          <div className="space-y-4">
            {filteredRecords.length === 0 ? (
              <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center shadow-2xs">
                <FileText className="mx-auto h-10 w-10 text-[#9AB3BF]" />
                <p className="mt-3 text-sm font-bold text-[#0D3B55]">
                  No consultation records yet
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-[#6B8794]">
                  {normalizedQuery
                    ? "No medical records matched your search query."
                    : "Once a doctor completes your consultation, your diagnosis, assessment, treatment plan, and issued documents will appear here."}
                </p>
                <Link
                  href="/dashboard/patient/book"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#178177]"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Book a Consultation
                </Link>
              </div>
            ) : (
              filteredRecords.map((appt) => {
                const record = normalizeRecord(appt.consultation_record);
                const doctorName = appt.doctor?.profile?.full_name
                  ? `Dr. ${appt.doctor.profile.full_name}`
                  : "Assigned Physician";
                const specialtyLabel =
                  CONSULTATION_TYPE_LABELS[appt.consultation_type] ??
                  appt.consultation_type;

                return (
                  <div
                    key={appt.id}
                    className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs transition hover:border-[#C5DCE2]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1D9A8E]">
                            {appt.appointment_number}
                          </span>
                          <span className="rounded-full bg-[#E6F7EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#138A72]">
                            {appt.status === "completed" ? "Completed" : appt.status.replace(/_/g, " ")}
                          </span>
                          <span className="rounded-full bg-[#F2F6F8] px-2.5 py-0.5 text-[11px] font-medium text-[#4C6B7A]">
                            {specialtyLabel}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-[#0D3B55]">
                          {record?.diagnosis || appt.chief_complaint}
                        </h4>
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#587482]">
                          <span className="inline-flex items-center gap-1 font-medium text-[#0D3B55]">
                            <Stethoscope className="h-3.5 w-3.5 text-[#1D9A8E]" />
                            {doctorName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5 text-[#6B8794]" />
                            {formatDateTime(appt.completed_at ?? appt.scheduled_at)}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {record?.recommended_follow_up_date && (
                          <Link
                            href="/dashboard/patient/book"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#BBE5DC] bg-[#E8F8F4] px-3 py-1.5 text-xs font-semibold text-[#116E63] hover:bg-[#D8F2EB]"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            Follow-up: {formatDate(record.recommended_follow_up_date)}
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedAppt(appt)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0B5250]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View Full Record
                        </button>
                      </div>
                    </div>

                    {/* Clinical Summary Grid */}
                    <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#EFF5F7] pt-4 md:grid-cols-3">
                      <div className="rounded-xl bg-[#F8FBFD] p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                          Chief Complaint
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-[#0D3B55]">
                          {record?.chief_complaint || appt.chief_complaint}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F8FBFD] p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                          Clinical Assessment
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-[#0D3B55]">
                          {record?.clinical_assessment || "Pending summary"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F8FBFD] p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                          Treatment Plan
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-[#0D3B55]">
                          {record?.treatment_plan || "See consultation details"}
                        </p>
                      </div>
                    </div>

                    {/* Issued Documents Badges */}
                    {(appt.prescriptions.length > 0 ||
                      appt.medical_certificates.length > 0 ||
                      appt.attachments.length > 0) && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {appt.prescriptions.map((rx) => (
                          <button
                            key={rx.id}
                            type="button"
                            onClick={() => setSelectedAppt(appt)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2D5EB] bg-[#FDF2FA] px-2.5 py-1 text-[11px] font-semibold text-[#9D174D] hover:bg-[#FCE7F5]"
                          >
                            <Pill className="h-3 w-3" />
                            Rx {rx.prescription_number}
                          </button>
                        ))}
                        {appt.medical_certificates.map((mc) => (
                          <button
                            key={mc.id}
                            type="button"
                            onClick={() => setSelectedAppt(appt)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5DEC9] bg-[#FFF8F1] px-2.5 py-1 text-[11px] font-semibold text-[#B45309] hover:bg-[#FEF0E2]"
                          >
                            <FileBadge2 className="h-3 w-3" />
                            Med Cert {mc.certificate_number}
                          </button>
                        ))}
                        {appt.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EFF5F7] px-2.5 py-1 text-[11px] font-medium text-[#355362]">
                            <Paperclip className="h-3 w-3" />
                            {appt.attachments.length} attachment
                            {appt.attachments.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: PRESCRIPTIONS */}
        {activeTab === "prescriptions" && (
          <div className="space-y-4">
            {uploadedPrescriptions.length > 0 && (
              <div className="space-y-3">
                {uploadedPrescriptions.map(({ att, appt }) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2D5EB] bg-white p-5 shadow-2xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#FDF2FA] px-2.5 py-0.5 text-xs font-bold text-[#9D174D]">
                          Uploaded Prescription
                        </span>
                        <span className="text-xs text-[#6B8794]">
                          {formatDate(att.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#0D3B55]">
                        {att.file_name}
                      </p>
                      <p className="text-xs text-[#587482]">
                        {appt.doctor?.profile?.full_name
                          ? `Dr. ${appt.doctor.profile.full_name}`
                          : "Attending Physician"}{" "}
                        · {appt.appointment_number}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadStorageFile(att.file_path, att.file_name)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#178177]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenStorageFile(att.file_path)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#1D9A8E]" />
                        Open
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {filteredPrescriptions.length === 0 &&
            uploadedPrescriptions.length === 0 ? (
              <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center shadow-2xs">
                <Pill className="mx-auto h-10 w-10 text-[#9AB3BF]" />
                <p className="mt-3 text-sm font-bold text-[#0D3B55]">
                  No prescriptions issued yet
                </p>
                <p className="mt-1 text-xs text-[#6B8794]">
                  E-prescriptions issued by your doctor after consultations will
                  appear here.
                </p>
              </div>
            ) : (
              filteredPrescriptions.map(({ rx, appt }) => (
                <div
                  key={rx.id}
                  className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFF5F7] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#FDF2FA] px-2.5 py-0.5 font-mono text-xs font-bold text-[#9D174D]">
                          {rx.prescription_number}
                        </span>
                        <span className="text-xs text-[#6B8794]">
                          Issued {formatDate(rx.issued_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#0D3B55]">
                        {appt.doctor?.profile?.full_name
                          ? `Dr. ${appt.doctor.profile.full_name}`
                          : "Attending Physician"}{" "}
                        <span className="text-xs font-normal text-[#6B8794]">
                          · {appt.appointment_number}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadPrescription(rx, appt)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#178177]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedAppt(appt)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#1D9A8E]" />
                        View & Print
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {Array.isArray(rx.medications) && rx.medications.length > 0 ? (
                      rx.medications.map((med, idx) => (
                        <div
                          key={`${rx.id}-med-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FBFD] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#0D3B55]">
                              {med.name}
                              {med.dosage ? ` · ${med.dosage}` : ""}
                            </p>
                            {med.instructions && (
                              <p className="mt-0.5 text-[11px] text-[#587482]">
                                {med.instructions}
                              </p>
                            )}
                          </div>
                          <div className="text-right text-[11px] font-medium text-[#355362]">
                            {[med.frequency, med.duration]
                              .filter(Boolean)
                              .join(" · ") || "As directed"}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-[#6B8794]">
                        No medication items listed.
                      </p>
                    )}
                    {rx.additional_notes && (
                      <p className="pt-1 text-xs text-[#587482]">
                        <span className="font-semibold text-[#0D3B55]">
                          Notes:
                        </span>{" "}
                        {rx.additional_notes}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: MEDICAL CERTIFICATES */}
        {activeTab === "certificates" && (
          <div className="space-y-4">
            {uploadedCertificates.length > 0 && (
              <div className="space-y-3">
                {uploadedCertificates.map(({ att, appt }) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F5DEC9] bg-white p-5 shadow-2xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#FFF8F1] px-2.5 py-0.5 text-xs font-bold text-[#B45309]">
                          Uploaded Medical Certificate
                        </span>
                        <span className="text-xs text-[#6B8794]">
                          {formatDate(att.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#0D3B55]">
                        {att.file_name}
                      </p>
                      <p className="text-xs text-[#587482]">
                        {appt.doctor?.profile?.full_name
                          ? `Dr. ${appt.doctor.profile.full_name}`
                          : "Attending Physician"}{" "}
                        · {appt.appointment_number}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadStorageFile(att.file_path, att.file_name)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#178177]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenStorageFile(att.file_path)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#1D9A8E]" />
                        Open
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {filteredCertificates.length === 0 &&
            uploadedCertificates.length === 0 ? (
              <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center shadow-2xs">
                <FileBadge2 className="mx-auto h-10 w-10 text-[#9AB3BF]" />
                <p className="mt-3 text-sm font-bold text-[#0D3B55]">
                  No medical certificates issued yet
                </p>
                <p className="mt-1 text-xs text-[#6B8794]">
                  Medical certificates requested and issued during consultations
                  will appear here.
                </p>
              </div>
            ) : (
              filteredCertificates.map(({ mc, appt }) => (
                <div
                  key={mc.id}
                  className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFF5F7] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#FFF8F1] px-2.5 py-0.5 font-mono text-xs font-bold text-[#B45309]">
                          {mc.certificate_number}
                        </span>
                        <span className="text-xs text-[#6B8794]">
                          Issued {formatDate(mc.issued_at)}
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-[#0D3B55]">
                        {mc.diagnosis_summary}
                      </h4>
                      <p className="text-xs text-[#587482]">
                        Issued by{" "}
                        {appt.doctor?.profile?.full_name
                          ? `Dr. ${appt.doctor.profile.full_name}`
                          : "Attending Physician"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadCertificate(mc, appt)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#178177]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedAppt(appt)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#1D9A8E]" />
                        View & Print
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                    <div className="rounded-xl bg-[#F8FBFD] p-3 sm:col-span-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                        Recommendation
                      </p>
                      <p className="mt-1 text-[#0D3B55]">{mc.recommendation}</p>
                    </div>
                    <div className="rounded-xl bg-[#F8FBFD] p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                        Rest & Validity
                      </p>
                      <p className="mt-1 font-semibold text-[#0D3B55]">
                        {mc.rest_days !== null ? `${mc.rest_days} day(s) rest` : "—"}
                      </p>
                      {(mc.valid_from || mc.valid_until) && (
                        <p className="mt-0.5 text-[11px] text-[#587482]">
                          {formatDate(mc.valid_from)} – {formatDate(mc.valid_until)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: LABS & UPLOADS */}
        {activeTab === "attachments" && (
          <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs">
            {filteredAttachments.length === 0 ? (
              <div className="py-10 text-center">
                <Paperclip className="mx-auto h-10 w-10 text-[#9AB3BF]" />
                <p className="mt-3 text-sm font-bold text-[#0D3B55]">
                  No uploaded lab results or images
                </p>
                <p className="mt-1 text-xs text-[#6B8794]">
                  Images or laboratory results you upload when booking a
                  consultation will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFF5F7]">
                {filteredAttachments.map(({ att, appt }) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2F6F8] text-[#0D3B55]">
                        <Paperclip className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-bold text-[#0D3B55]">
                            {att.file_name}
                          </p>
                          {att.uploaded_by && att.uploaded_by !== profile.id && (
                            <span className="rounded-full bg-[#E8F8F4] px-2 py-0.5 text-[10px] font-semibold text-[#116E63]">
                              Uploaded by Doctor
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6B8794]">
                          {appt.appointment_number} · {formatDate(att.created_at)}
                          {att.file_size_bytes
                            ? ` · ${formatFileSize(att.file_size_bytes)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadStorageFile(att.file_path, att.file_name)
                        }
                        disabled={loadingAsset === `dl-${att.file_path}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
                      >
                        {loadingAsset === `dl-${att.file_path}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenStorageFile(att.file_path)}
                        disabled={loadingAsset === att.file_path}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA] disabled:opacity-60"
                      >
                        {loadingAsset === att.file_path ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5 text-[#1D9A8E]" />
                        )}
                        Open
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* FULL CONSULTATION RECORD MODAL */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFF5F7] pb-4 print:border-black">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D9A8E]">
                    {selectedAppt.appointment_number}
                  </span>
                  <span className="rounded-full bg-[#E6F7EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#138A72]">
                    {CONSULTATION_TYPE_LABELS[selectedAppt.consultation_type] ??
                      selectedAppt.consultation_type}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-[#0D3B55]">
                  Consultation Medical Record
                </h3>
                <p className="text-xs text-[#587482]">
                  {selectedAppt.doctor?.profile?.full_name
                    ? `Dr. ${selectedAppt.doctor.profile.full_name}`
                    : "Attending Physician"}
                  {selectedAppt.doctor?.prc_license_number
                    ? ` · PRC #${selectedAppt.doctor.prc_license_number}`
                    : ""}{" "}
                  · {formatDateTime(selectedAppt.completed_at ?? selectedAppt.scheduled_at)}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#1D9A8E]" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAppt(null)}
                  className="rounded-lg p-1.5 text-[#587482] hover:bg-[#F2F6F8]"
                  aria-label="Close record"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-5 text-xs">
              {/* Clinical Assessment & Plan */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F8FBFD] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                    Chief Complaint
                  </p>
                  <p className="mt-1 text-[#0D3B55]">
                    {selectedRecord?.chief_complaint || selectedAppt.chief_complaint}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FBFD] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                    Diagnosis
                  </p>
                  <p className="mt-1 font-semibold text-[#0D3B55]">
                    {selectedRecord?.diagnosis || "Not specified"}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FBFD] p-3.5 sm:col-span-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                    Clinical Assessment
                  </p>
                  <p className="mt-1 whitespace-pre-line text-[#0D3B55]">
                    {selectedRecord?.clinical_assessment || "No clinical assessment recorded."}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FBFD] p-3.5 sm:col-span-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                    Treatment Plan
                  </p>
                  <p className="mt-1 whitespace-pre-line text-[#0D3B55]">
                    {selectedRecord?.treatment_plan || "No treatment plan recorded."}
                  </p>
                </div>
                {selectedRecord?.clinical_notes && (
                  <div className="rounded-xl bg-[#F8FBFD] p-3.5 sm:col-span-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B8794]">
                      Clinical Notes
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[#0D3B55]">
                      {selectedRecord.clinical_notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Follow-up Recommendation */}
              {selectedRecord?.recommended_follow_up_date && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BBE5DC] bg-[#E8F8F4] p-4">
                  <div>
                    <p className="font-bold text-[#0D3B55]">
                      Recommended Follow-Up:{" "}
                      {formatDate(selectedRecord.recommended_follow_up_date)}
                    </p>
                    {selectedRecord.follow_up_notes && (
                      <p className="mt-0.5 text-[#355362]">
                        {selectedRecord.follow_up_notes}
                      </p>
                    )}
                  </div>
                  <Link
                    href="/dashboard/patient/book"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#178177] print:hidden"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Request Follow-Up
                  </Link>
                </div>
              )}

              {/* Prescriptions */}
              {selectedAppt.prescriptions.length > 0 && (
                <div className="space-y-3">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                    <Pill className="h-4 w-4 text-[#9D174D]" />
                    Prescriptions
                  </h4>
                  {selectedAppt.prescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="rounded-xl border border-[#F2D5EB] bg-[#FDF9FC] p-4"
                    >
                      <div className="flex items-center justify-between border-b border-[#F2D5EB] pb-2">
                        <span className="font-mono font-bold text-[#9D174D]">
                          {rx.prescription_number}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-[#6B8794]">
                            Issued {formatDate(rx.issued_at)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadPrescription(rx, selectedAppt)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#9D174D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#831843] print:hidden"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </button>
                        </div>
                      </div>
                      <div className="mt-2.5 space-y-2">
                        {Array.isArray(rx.medications) &&
                          rx.medications.map((med, i) => (
                            <div
                              key={`${rx.id}-modal-med-${i}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2"
                            >
                              <div>
                                <p className="font-bold text-[#0D3B55]">
                                  {med.name}
                                  {med.dosage ? ` (${med.dosage})` : ""}
                                </p>
                                {med.instructions && (
                                  <p className="text-[11px] text-[#587482]">
                                    {med.instructions}
                                  </p>
                                )}
                              </div>
                              <span className="text-[11px] font-medium text-[#355362]">
                                {[med.frequency, med.duration]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </div>
                          ))}
                      </div>
                      {rx.additional_notes && (
                        <p className="mt-2.5 text-[11px] text-[#587482]">
                          <span className="font-semibold text-[#0D3B55]">
                            Notes:
                          </span>{" "}
                          {rx.additional_notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Medical Certificates */}
              {selectedAppt.medical_certificates.length > 0 && (
                <div className="space-y-3">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                    <FileBadge2 className="h-4 w-4 text-[#B45309]" />
                    Medical Certificates
                  </h4>
                  {selectedAppt.medical_certificates.map((mc) => (
                    <div
                      key={mc.id}
                      className="rounded-xl border border-[#F5DEC9] bg-[#FFFBF7] p-4"
                    >
                      <div className="flex items-center justify-between border-b border-[#F5DEC9] pb-2">
                        <span className="font-mono font-bold text-[#B45309]">
                          {mc.certificate_number}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-[#6B8794]">
                            Issued {formatDate(mc.issued_at)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadCertificate(mc, selectedAppt)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#B45309] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#92400E] print:hidden"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </button>
                        </div>
                      </div>
                      <div className="mt-2.5 space-y-1.5 text-[#0D3B55]">
                        <p>
                          <span className="font-semibold">Diagnosis:</span>{" "}
                          {mc.diagnosis_summary}
                        </p>
                        <p>
                          <span className="font-semibold">Recommendation:</span>{" "}
                          {mc.recommendation}
                        </p>
                        {mc.rest_days !== null && (
                          <p>
                            <span className="font-semibold">Rest Period:</span>{" "}
                            {mc.rest_days} day(s)
                            {mc.valid_from || mc.valid_until
                              ? ` (${formatDate(mc.valid_from)} to ${formatDate(
                                  mc.valid_until
                                )})`
                              : ""}
                          </p>
                        )}
                        {mc.remarks && (
                          <p>
                            <span className="font-semibold">Remarks:</span>{" "}
                            {mc.remarks}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Attachments */}
              {selectedAppt.attachments.length > 0 && (
                <div className="space-y-2 print:hidden">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                    <Paperclip className="h-4 w-4 text-[#1D9A8E]" />
                    Uploaded Lab Results & Images
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedAppt.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-[#F8FBFD] px-3 py-1.5 text-xs font-semibold text-[#0D3B55]"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenStorageFile(att.file_path)}
                          className="inline-flex items-center gap-1.5 hover:text-[#1D9A8E]"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#1D9A8E]" />
                          {att.file_name}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadStorageFile(att.file_path, att.file_name)
                          }
                          aria-label={`Download ${att.file_name}`}
                          className="ml-1 rounded-md p-1 text-[#1D9A8E] hover:bg-[#E8F8F4]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT PERSONAL HEALTH BASELINE MODAL */}
      {editingBaseline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFF5F7] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0D3B55]">
                  Update Health Profile
                </h3>
                <p className="text-xs text-[#6B8794]">
                  Keep your medical history and emergency contact up to date.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBaseline(false)}
                className="rounded-lg p-1.5 text-[#587482] hover:bg-[#F2F6F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBaseline} className="mt-4 space-y-4 text-xs">
              {baselineError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{baselineError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={formDob}
                    onChange={(e) => setFormDob(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Sex
                  </label>
                  <select
                    value={formSex}
                    onChange={(e) => setFormSex(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  >
                    <option value="">Select sex</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Complete Address
                </label>
                <input
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="House/Unit, Street, Barangay, City, Province"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={formEmergencyName}
                    onChange={(e) => setFormEmergencyName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Relationship
                  </label>
                  <input
                    type="text"
                    value={formEmergencyRel}
                    onChange={(e) => setFormEmergencyRel(e.target.value)}
                    placeholder="e.g. Spouse, Parent"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Emergency Phone
                  </label>
                  <input
                    type="tel"
                    value={formEmergencyPhone}
                    onChange={(e) => setFormEmergencyPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Existing Medical Conditions
                </label>
                <textarea
                  rows={2}
                  value={formConditions}
                  onChange={(e) => setFormConditions(e.target.value)}
                  placeholder="e.g. Hypertension, Type 2 Diabetes, Asthma"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Allergies
                </label>
                <textarea
                  rows={2}
                  value={formAllergies}
                  onChange={(e) => setFormAllergies(e.target.value)}
                  placeholder="e.g. Penicillin, seafood, NSAIDs"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Current Medications
                </label>
                <textarea
                  rows={2}
                  value={formMedications}
                  onChange={(e) => setFormMedications(e.target.value)}
                  placeholder="e.g. Losartan 50mg once daily"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBaseline(false)}
                  className="rounded-xl border border-[#DCE7EC] bg-white px-4 py-2 text-xs font-semibold text-[#4C6B7A] hover:bg-[#F4F8FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBaseline}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
                >
                  {savingBaseline && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
