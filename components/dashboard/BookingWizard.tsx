"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PaymentMethodLogo from "@/components/dashboard/PaymentMethodLogo";
import type {
  AppointmentRow,
  ConsultationTypeOption,
  DoctorOption,
  PaymentMethodOption,
} from "@/lib/types/dashboard";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileBadge2,
  Loader2,
  MessageSquare,
  Paperclip,
  QrCode,
  Stethoscope,
  Trash2,
  Upload,
  UserCheck,
  Video,
  Wallet,
  X,
  ZoomIn,
} from "lucide-react";

const STEPS = [
  { num: 1, label: "Consultation" },
  { num: 2, label: "Doctor" },
  { num: 3, label: "Schedule" },
  { num: 4, label: "Reason & Files" },
  { num: 5, label: "Pay & Confirm" },
] as const;

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function getTodayDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function generate15MinSlots(dateStr: string) {
  const slots: {
    value: string;
    label: string;
    iso: string;
    disabled: boolean;
  }[] = [];
  if (!dateStr) return slots;

  const minAllowedMs = Date.now() + 60 * 60 * 1000;

  for (let hour = 0; hour < 24; hour++) {
    for (let min = 0; min < 60; min += 15) {
      const hh = pad2(hour);
      const mm = pad2(min);
      const dt = new Date(`${dateStr}T${hh}:${mm}:00`);
      const disabled = dt.getTime() < minAllowedMs;
      const period = hour >= 12 ? "PM" : "AM";
      const h12 = hour % 12 === 0 ? 12 : hour % 12;
      slots.push({
        value: `${hh}:${mm}`,
        label: `${h12}:${mm} ${period}`,
        iso: dt.toISOString(),
        disabled,
      });
    }
  }
  return slots;
}

export default function BookingWizard({
  patientId,
  doctors,
  consultationTypes,
  medCertFee,
  defaultMedicalHistory = "",
  paymentMethods = [],
  initialDateOverride,
  initialTimeOverride,
  onClose,
  onSuccess,
}: {
  patientId?: string;
  doctors: DoctorOption[];
  consultationTypes: ConsultationTypeOption[];
  medCertFee: number;
  defaultMedicalHistory?: string;
  paymentMethods?: PaymentMethodOption[];
  initialDateOverride?: string;
  initialTimeOverride?: string;
  onClose?: () => void;
  onSuccess: (created: AppointmentRow) => void;
}) {
  const supabase = createClient();
  const isGuest = !patientId;
  const draftKey = patientId
    ? `pada_booking_draft_${patientId}`
    : "pada_guest_booking_draft";

  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<AppointmentRow | null>(null);

  // Step 1: Consultation Type + Med Cert
  const [consultationType, setConsultationType] = useState<string>(
    consultationTypes[0]?.code ?? "general_physician"
  );
  const [requestMedCert, setRequestMedCert] = useState(false);

  // Step 2: Doctor Selection
  const [doctorMode, setDoctorMode] = useState<"next_available" | "specific">(
    "next_available"
  );
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("");

  // Step 3: Method & Preferred Date/Time
  const [method, setMethod] = useState<"chat" | "video">("chat");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");

  // Step 4: Reason for Consultation + Attachments
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [symptomDuration, setSymptomDuration] = useState("");
  const [medicalHistory, setMedicalHistory] = useState(defaultMedicalHistory);
  const [files, setFiles] = useState<File[]>([]);

  // Step 5: Payment
  const [livePaymentMethods, setLivePaymentMethods] =
    useState<PaymentMethodOption[]>(paymentMethods);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(
    paymentMethods[0]?.id ?? ""
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);

  useEffect(() => {
    if (isGuest) return;
    supabase
      .from("payment_methods")
      .select(
        "id, name, account_name, account_number, instructions, qr_code_url, is_active, sort_order"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setLivePaymentMethods(data as PaymentMethodOption[]);
          setSelectedPaymentId((prev) =>
            data.some((m) => m.id === prev) ? prev : data[0].id
          );
        }
      });
  }, [isGuest, supabase]);

  // Restore saved draft (and any guest/landing handoff) on mount
  useEffect(() => {
    const today = getTodayDateString();
    let initialDate = initialDateOverride && initialDateOverride >= today ? initialDateOverride : today;
    let initialTime = initialTimeOverride || "";

    try {
      // If signed in, check guest draft first (handoff from landing page popup)
      const guestRaw = !isGuest ? localStorage.getItem("pada_guest_booking_draft") : null;
      const savedDraftRaw = guestRaw || localStorage.getItem(draftKey);
      if (savedDraftRaw) {
        const d = JSON.parse(savedDraftRaw);
        if (d.step && [1, 2, 3, 4, 5].includes(d.step)) setStep(d.step);
        if (d.consultationType) setConsultationType(d.consultationType);
        if (typeof d.requestMedCert === "boolean")
          setRequestMedCert(d.requestMedCert);
        if (d.doctorMode === "specific" || d.doctorMode === "next_available")
          setDoctorMode(d.doctorMode);
        if (d.selectedDoctorId) setSelectedDoctorId(d.selectedDoctorId);
        if (d.method === "chat" || d.method === "video") setMethod(d.method);
        if (d.selectedDate && d.selectedDate >= today)
          initialDate = d.selectedDate;
        if (d.selectedTime) initialTime = d.selectedTime;
        if (typeof d.chiefComplaint === "string")
          setChiefComplaint(d.chiefComplaint);
        if (typeof d.symptoms === "string") setSymptoms(d.symptoms);
        if (typeof d.symptomDuration === "string")
          setSymptomDuration(d.symptomDuration);
        if (typeof d.medicalHistory === "string")
          setMedicalHistory(d.medicalHistory);
        if (d.selectedPaymentId) setSelectedPaymentId(d.selectedPaymentId);
        if (typeof d.paymentReference === "string")
          setPaymentReference(d.paymentReference);
      }

      const pendingRaw = localStorage.getItem("pada_pending_booking");
      if (pendingRaw && !initialDateOverride) {
        const parsed = JSON.parse(pendingRaw) as {
          date?: string;
          time?: string;
        };
        if (parsed.date && parsed.date >= today) initialDate = parsed.date;
        if (parsed.time) initialTime = parsed.time;
      }
    } catch {
      // ignore storage errors
    }

    setSelectedDate(initialDate);
    if (initialTime) setSelectedTime(initialTime);
    setHydrated(true);
  }, [draftKey, isGuest, initialDateOverride, initialTimeOverride]);

  // Persist draft automatically on every change so page reload retains info
  useEffect(() => {
    if (!hydrated || confirmedAppointment) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          step,
          consultationType,
          requestMedCert,
          doctorMode,
          selectedDoctorId,
          method,
          selectedDate,
          selectedTime,
          chiefComplaint,
          symptoms,
          symptomDuration,
          medicalHistory,
          selectedPaymentId,
          paymentReference,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    hydrated,
    confirmedAppointment,
    draftKey,
    step,
    consultationType,
    requestMedCert,
    doctorMode,
    selectedDoctorId,
    method,
    selectedDate,
    selectedTime,
    chiefComplaint,
    symptoms,
    symptomDuration,
    medicalHistory,
    selectedPaymentId,
    paymentReference,
  ]);

  const slots = useMemo(
    () => generate15MinSlots(selectedDate),
    [selectedDate]
  );

  useEffect(() => {
    if (slots.length === 0) return;
    const current = slots.find((s) => s.value === selectedTime && !s.disabled);
    if (!current) {
      const firstValid = slots.find((s) => !s.disabled);
      setSelectedTime(firstValid?.value ?? "");
    }
  }, [slots, selectedTime]);

  const selectedTypeObj = consultationTypes.find(
    (t) => t.code === consultationType
  );
  const baseFee = Number(selectedTypeObj?.base_fee ?? 400);
  const totalFee = baseFee + (requestMedCert ? medCertFee : 0);

  const matchingDoctors = useMemo(() => {
    const exact = doctors.filter((d) => d.specialty === consultationType);
    return exact.length > 0 ? exact : doctors;
  }, [doctors, consultationType]);

  const selectedDoctor = doctors.find((d) => d.user_id === selectedDoctorId);
  const selectedPaymentMethod =
    livePaymentMethods.find((p) => p.id === selectedPaymentId) ??
    livePaymentMethods[0];
  const selectedSlotObj = slots.find((s) => s.value === selectedTime);

  const handleNext = () => {
    setError(null);
    if (step === 2 && doctorMode === "specific" && !selectedDoctorId) {
      setError("Please select a doctor or choose Next Available Doctor.");
      return;
    }
    if (
      step === 3 &&
      (!selectedDate || !selectedTime || selectedSlotObj?.disabled)
    ) {
      setError(
        "Please select a valid 15-minute time slot at least 1 hour ahead."
      );
      return;
    }
    if (step === 4 && !chiefComplaint.trim()) {
      setError("Please enter your main complaint before continuing.");
      return;
    }
    setStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    if (incoming.length > 0) {
      setFiles((prev) => [...prev, ...incoming].slice(0, 5));
    }
    e.target.value = "";
  };

  const handleSubmit = async () => {
    if (!selectedSlotObj || selectedSlotObj.disabled) {
      setError("Selected time slot is no longer at least 1 hour ahead.");
      return;
    }

    if (livePaymentMethods.length > 0) {
      if (!paymentReference.trim()) {
        setError(
          "Please pay the full amount and enter your payment reference number."
        );
        return;
      }
      if (!paymentProofFile) {
        setError("Please upload your payment receipt screenshot.");
        return;
      }
    }

    setError(null);
    setSubmitting(true);

    try {
      const isNextAvail =
        doctorMode === "next_available" ||
        !selectedDoctorId ||
        (selectedDoctor ? !selectedDoctor.is_available : false);

      let uploadedProofPath: string | null = null;
      if (paymentProofFile) {
        const safeName = paymentProofFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const proofPath = `${patientId}/payment-proofs/${Date.now()}-${safeName}`;
        const { error: proofErr } = await supabase.storage
          .from("medical-attachments")
          .upload(proofPath, paymentProofFile);
        if (!proofErr) {
          uploadedProofPath = proofPath;
        }
      }

      const { data: inserted, error: insertError } = await supabase
        .from("appointments")
        .insert({
          patient_id: patientId,
          doctor_id: isNextAvail ? null : selectedDoctorId,
          is_next_available_doctor: isNextAvail,
          consultation_type: consultationType,
          consultation_method: method,
          scheduled_at: selectedSlotObj.iso,
          status: "pending_payment",
          payment_status: "unpaid",
          payment_method_id: selectedPaymentMethod?.id ?? null,
          payment_method_name: selectedPaymentMethod?.name ?? null,
          payment_reference_number: paymentReference.trim() || null,
          payment_proof_url: uploadedProofPath,
          chief_complaint: chiefComplaint.trim(),
          symptoms: symptoms.trim() || null,
          symptom_duration: symptomDuration.trim() || null,
          relevant_medical_history: medicalHistory.trim() || null,
          consultation_fee: baseFee,
          medical_certificate_requested: requestMedCert,
          medical_certificate_fee: requestMedCert ? medCertFee : 0,
        })
        .select(
          `
          id,
          appointment_number,
          patient_id,
          doctor_id,
          is_next_available_doctor,
          consultation_type,
          consultation_method,
          scheduled_at,
          status,
          chief_complaint,
          total_amount,
          payment_status,
          payment_method_name,
          payment_reference_number,
          medical_certificate_requested,
          doctor:doctor_profiles!appointments_doctor_id_fkey(
            user_id,
            specialty,
            profile:profiles!doctor_profiles_user_id_fkey(full_name)
          )
        `
        )
        .single();

      if (insertError || !inserted) {
        setError(
          insertError?.message || "Could not submit booking. Please try again."
        );
        setSubmitting(false);
        return;
      }

      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${patientId}/${inserted.id}/${Date.now()}-${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from("medical-attachments")
          .upload(storagePath, file);

        if (!uploadErr) {
          await supabase.from("appointment_attachments").insert({
            appointment_id: inserted.id,
            uploaded_by: patientId,
            file_name: file.name,
            file_path: storagePath,
            mime_type: file.type || null,
            file_size_bytes: file.size,
          });
        }
      }

      try {
        localStorage.removeItem("pada_pending_booking");
        localStorage.removeItem("pada_guest_booking_draft");
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }

      const createdRow = inserted as unknown as AppointmentRow;
      setConfirmedAppointment(createdRow);
      onSuccess(createdRow);
    } catch {
      setError("Something went wrong while creating your appointment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#CBEEDB] bg-white p-5 shadow-[0_12px_36px_-6px_rgba(11,59,83,0.12)] sm:p-7">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-[#E8F0F3] pb-4">
        <div>
          <span className="text-[11px] font-bold tracking-wider text-[#138A72] uppercase">
            Online Booking · 24/7 Care
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-[#0D3B55] sm:text-xl">
            Book a Consultation
          </h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DCE7EC] p-1.5 text-[#587482] transition hover:bg-[#F4F8FA] hover:text-[#0D3B55]"
            aria-label="Close booking wizard"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Stepper Above */}
      {!confirmedAppointment && (
        <div className="my-5">
          <div className="grid grid-cols-5 gap-2">
            {STEPS.map((s) => {
              const isDone = step > s.num;
              const isActive = step === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num < step) setStep(s.num as 1 | 2 | 3 | 4 | 5);
                  }}
                  disabled={s.num > step}
                  className="flex flex-col items-center gap-1.5 text-center disabled:cursor-default"
                >
                  <div className="flex w-full items-center">
                    <div
                      className={`h-0.5 flex-1 ${
                        s.num === 1
                          ? "bg-transparent"
                          : isDone || isActive
                            ? "bg-[#138A72]"
                            : "bg-[#DCE7EC]"
                      }`}
                    />
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                        isDone
                          ? "bg-[#138A72] text-white"
                          : isActive
                            ? "bg-[#0D3B55] text-white ring-4 ring-[#138A72]/20"
                            : "bg-[#EEF4F7] text-[#6B8794]"
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" /> : s.num}
                    </span>
                    <div
                      className={`h-0.5 flex-1 ${
                        s.num === 5
                          ? "bg-transparent"
                          : isDone
                            ? "bg-[#138A72]"
                            : "bg-[#DCE7EC]"
                      }`}
                    />
                  </div>
                  <span
                    className={`hidden text-[11px] font-semibold sm:block ${
                      isActive
                        ? "text-[#0D3B55]"
                        : isDone
                          ? "text-[#138A72]"
                          : "text-[#7E98A5]"
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* ================= CONFIRMATION SCREEN ================= */}
      {confirmedAppointment ? (
        <div className="py-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E6F7EE] text-[#138A72]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-xl font-bold text-[#0D3B55]">
            Booking Submitted for Payment Verification!
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#4F6D7A] sm:text-sm">
            Your booking status is{" "}
            <span className="font-semibold text-amber-700">
              PENDING PAYMENT APPROVAL
            </span>
            . Once our Super Admin verifies your payment as received, your
            appointment will be marked{" "}
            <span className="font-semibold text-[#138A72]">CONFIRMED</span>.
          </p>

          <div className="mx-auto mt-5 max-w-md rounded-xl border border-[#CBEEDB] bg-[#F4FBF8] p-4 text-left text-xs">
            <div className="flex items-center justify-between border-b border-[#DCECE5] pb-2">
              <span className="text-[#587482]">Appointment Number</span>
              <span className="font-mono text-sm font-bold text-[#0D3B55]">
                {confirmedAppointment.appointment_number}
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5 text-[#355362]">
              <p>
                <span className="font-semibold">Consultation:</span>{" "}
                <span className="capitalize">
                  {confirmedAppointment.consultation_type.replace("_", " ")}
                </span>{" "}
                ({confirmedAppointment.consultation_method.toUpperCase()})
              </p>
              <p>
                <span className="font-semibold">Schedule:</span>{" "}
                {new Date(confirmedAppointment.scheduled_at).toLocaleString(
                  "en-PH",
                  {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  }
                )}
              </p>
              {confirmedAppointment.payment_method_name && (
                <p>
                  <span className="font-semibold">Payment:</span>{" "}
                  {confirmedAppointment.payment_method_name} · Ref:{" "}
                  <span className="font-mono">
                    {confirmedAppointment.payment_reference_number || "N/A"}
                  </span>
                </p>
              )}
              <p>
                <span className="font-semibold">Total Paid:</span> ₱
                {Number(confirmedAppointment.total_amount).toLocaleString()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (onClose) {
                onClose();
              } else {
                window.location.assign("/dashboard/patient");
              }
            }}
            className="mt-6 rounded-xl bg-[#0D3B55] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            Go to My Appointments
          </button>
        </div>
      ) : (
        <>
          {/* ================= STEP 1: CONSULTATION TYPE ================= */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[#4F6D7A]">
                Select your consultation type:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {consultationTypes.map((type) => {
                  const active = consultationType === type.code;
                  return (
                    <button
                      key={type.code}
                      type="button"
                      onClick={() => setConsultationType(type.code)}
                      className={`flex items-start justify-between rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-[#138A72] bg-[#E6F7EE]/55 ring-2 ring-[#138A72]/20"
                          : "border-[#DCE7EC] bg-[#FAFDFE] hover:border-[#138A72]/40"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Stethoscope className="h-4 w-4 text-[#138A72]" />
                          <span className="text-sm font-bold text-[#0D3B55]">
                            {type.name}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#6B8794]">
                          {type.description || "Online medical consultation"}
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#0D3B55] shadow-2xs">
                        ₱{Number(type.base_fee).toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DCE7EC] bg-[#F8FBFD] p-3.5">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={requestMedCert}
                    onChange={(e) => setRequestMedCert(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBDCE3] text-[#138A72] focus:ring-[#138A72]"
                  />
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#0D3B55]">
                      <FileBadge2 className="h-4 w-4 text-[#138A72]" />
                      <span>Request Medical Certificate (+₱{medCertFee})</span>
                    </p>
                    <p className="text-[11px] text-[#6B8794]">
                      Issued if clinically appropriate after consultation.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#138A72]">
                  +₱{medCertFee}
                </span>
              </label>
            </div>
          )}

          {/* ================= STEP 2: DOCTOR SELECTION ================= */}
          {step === 2 && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[#4F6D7A]">
                Choose a specific doctor or select the next available doctor:
              </p>

              <button
                type="button"
                onClick={() => {
                  setDoctorMode("next_available");
                  setSelectedDoctorId("");
                }}
                className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                  doctorMode === "next_available"
                    ? "border-[#138A72] bg-[#E6F7EE]/55 ring-2 ring-[#138A72]/20"
                    : "border-[#DCE7EC] bg-[#FAFDFE] hover:border-[#138A72]/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#138A72] text-white">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#0D3B55]">
                      Next Available Doctor (Recommended)
                    </p>
                    <p className="text-xs text-[#6B8794]">
                      Automatically assigns the earliest available physician for
                      your selected specialty.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold text-[#059669]">
                  Fastest
                </span>
              </button>

              {matchingDoctors.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {matchingDoctors.map((doc) => {
                    const active =
                      doctorMode === "specific" &&
                      selectedDoctorId === doc.user_id;
                    return (
                      <button
                        key={doc.user_id}
                        type="button"
                        onClick={() => {
                          setDoctorMode("specific");
                          setSelectedDoctorId(doc.user_id);
                        }}
                        className={`rounded-xl border p-3.5 text-left transition ${
                          active
                            ? "border-[#138A72] bg-[#E6F7EE]/55 ring-2 ring-[#138A72]/20"
                            : "border-[#DCE7EC] bg-white hover:border-[#138A72]/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[#0D3B55]">
                            {doc.profile?.full_name || "PADA Physician"}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              doc.is_available
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {doc.is_available
                              ? "Available"
                              : "Next avail. fallback"}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] capitalize text-[#6B8794]">
                          {doc.specialty.replace("_", " ")} · Chat &amp; Video
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= STEP 3: METHOD & DATE/TIME ================= */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#4F6D7A]">
                  Consultation Method:
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod("chat")}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                      method === "chat"
                        ? "border-[#138A72] bg-[#E6F7EE]/55 ring-2 ring-[#138A72]/20"
                        : "border-[#DCE7EC] bg-white"
                    }`}
                  >
                    <MessageSquare className="h-5 w-5 text-[#138A72]" />
                    <div>
                      <p className="text-xs font-bold text-[#0D3B55]">
                        Chat Consultation
                      </p>
                      <p className="text-[11px] text-[#6B8794]">
                        Real-time messaging
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod("video")}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                      method === "video"
                        ? "border-[#138A72] bg-[#E6F7EE]/55 ring-2 ring-[#138A72]/20"
                        : "border-[#DCE7EC] bg-white"
                    }`}
                  >
                    <Video className="h-5 w-5 text-[#138A72]" />
                    <div>
                      <p className="text-xs font-bold text-[#0D3B55]">
                        Video Consultation
                      </p>
                      <p className="text-[11px] text-[#6B8794]">
                        Face-to-face call
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="booking-date"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#4F6D7A]"
                  >
                    <Calendar className="h-3.5 w-3.5 text-[#138A72]" />
                    <span>Preferred Date</span>
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    min={getTodayDateString()}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3 py-2.5 text-sm text-[#0D3B55] outline-none focus:border-[#138A72]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#4F6D7A]">
                      <Clock className="h-3.5 w-3.5 text-[#138A72]" />
                      <span>Preferred Time (15-min intervals)</span>
                    </span>
                    <span className="text-[11px] font-medium text-[#138A72]">
                      At least 1 hr ahead
                    </span>
                  </div>
                  <div className="grid max-h-44 grid-cols-4 gap-1.5 overflow-y-auto rounded-xl border border-[#DCE7EC] bg-[#FAFDFE] p-2 sm:grid-cols-6">
                    {slots.map((slot) => (
                      <button
                        key={slot.value}
                        type="button"
                        disabled={slot.disabled}
                        onClick={() => setSelectedTime(slot.value)}
                        className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                          selectedTime === slot.value && !slot.disabled
                            ? "bg-[#138A72] text-white shadow-2xs"
                            : slot.disabled
                              ? "cursor-not-allowed bg-slate-100 text-slate-300 line-through"
                              : "bg-white text-[#0D3B55] hover:bg-[#E6F7EE]"
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 4: REASON & ATTACHMENTS ================= */}
          {step === 4 && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0D3B55]">
                  Main Complaint <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="e.g. Fever and sore throat"
                  className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3.5 py-2 text-sm text-[#0D3B55] outline-none focus:border-[#138A72]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0D3B55]">
                    Symptoms
                  </label>
                  <textarea
                    rows={2}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="e.g. 38.5°C fever, dry cough, body aches"
                    className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3.5 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0D3B55]">
                    Duration of Symptoms
                  </label>
                  <input
                    type="text"
                    value={symptomDuration}
                    onChange={(e) => setSymptomDuration(e.target.value)}
                    placeholder="e.g. 2 days"
                    className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3.5 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0D3B55]">
                  Relevant Medical History
                </label>
                <textarea
                  rows={2}
                  value={medicalHistory}
                  onChange={(e) => setMedicalHistory(e.target.value)}
                  placeholder="Existing conditions, allergies, or current medications"
                  className="w-full rounded-xl border border-[#C6D8E1] bg-white px-3.5 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#0D3B55]">
                  Upload Images or Laboratory Results (Optional, max 5)
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#9CC5D3] bg-[#F8FBFD] px-4 py-3 text-xs font-semibold text-[#0D3B55] transition hover:bg-[#EDF6FA]">
                  <Upload className="h-4 w-4 text-[#138A72]" />
                  <span>Choose images or PDF lab results</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={handleFileAdd}
                    className="hidden"
                  />
                </label>
                {files.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {files.map((file, idx) => (
                      <div
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between rounded-lg bg-[#F3F8FA] px-3 py-1.5 text-xs text-[#355362]"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Paperclip className="h-3.5 w-3.5 text-[#138A72]" />
                          <span className="truncate">{file.name}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-500 hover:text-red-700"
                          aria-label="Remove file"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= STEP 5: PAY IN FULL & CONFIRM ================= */}
          {step === 5 && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="rounded-xl border border-[#DCE7EC] bg-[#FAFDFE] p-4 text-xs">
                <div className="mb-2.5 flex items-center justify-between border-b border-[#E3ECEF] pb-2">
                  <h3 className="text-sm font-bold text-[#0D3B55]">
                    Review Your Booking
                  </h3>
                  <span className="text-base font-bold text-[#138A72]">
                    Total: ₱{totalFee.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-[#6B8794]">Consultation: </span>
                    <span className="font-semibold text-[#0D3B55]">
                      {selectedTypeObj?.name} (₱{baseFee})
                      {requestMedCert ? ` + Med Cert (₱${medCertFee})` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B8794]">Doctor: </span>
                    <span className="font-semibold text-[#0D3B55]">
                      {doctorMode === "specific" && selectedDoctor
                        ? selectedDoctor.profile?.full_name
                        : "Next Available Doctor"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B8794]">Schedule: </span>
                    <span className="font-semibold text-[#0D3B55]">
                      {selectedDate} · {selectedSlotObj?.label} (
                      {method.toUpperCase()})
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B8794]">Complaint: </span>
                    <span className="font-semibold text-[#0D3B55]">
                      {chiefComplaint}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Method Selection & QR Code (or Guest Sign-In Gate) */}
              {isGuest ? (
                <div className="rounded-xl border border-[#CBEEDB] bg-[#F7FCFA] p-5 text-center">
                  <Wallet className="mx-auto h-7 w-7 text-[#138A72]" />
                  <h3 className="mt-2 text-sm font-bold text-[#0D3B55]">
                    Sign in or Create an Account to Complete Payment
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-[#4F6D7A]">
                    Your booking details are saved. Sign in or register to
                    proceed directly to Step 5 payment (₱
                    {totalFee.toLocaleString()}).
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.setItem(
                            "pada_guest_booking_draft",
                            JSON.stringify({
                              step: 5,
                              consultationType,
                              requestMedCert,
                              doctorMode,
                              selectedDoctorId,
                              method,
                              selectedDate,
                              selectedTime,
                              chiefComplaint,
                              symptoms,
                              symptomDuration,
                              medicalHistory,
                            })
                          );
                        } catch {
                          // ignore
                        }
                        window.location.assign(
                          "/auth?next=/dashboard/patient/book"
                        );
                      }}
                      className="rounded-xl border border-[#0D3B55] bg-white px-5 py-2.5 text-xs font-semibold text-[#0D3B55] transition hover:bg-[#F3F8FA]"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.setItem(
                            "pada_guest_booking_draft",
                            JSON.stringify({
                              step: 5,
                              consultationType,
                              requestMedCert,
                              doctorMode,
                              selectedDoctorId,
                              method,
                              selectedDate,
                              selectedTime,
                              chiefComplaint,
                              symptoms,
                              symptomDuration,
                              medicalHistory,
                            })
                          );
                        } catch {
                          // ignore
                        }
                        window.location.assign(
                          "/auth?mode=signup&next=/dashboard/patient/book"
                        );
                      }}
                      className="rounded-xl bg-[#138A72] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0F715D]"
                    >
                      Create Account &amp; Pay
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#CBEEDB] bg-[#F7FCFA] p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-[#138A72]" />
                    <h3 className="text-sm font-bold text-[#0D3B55]">
                      Pay in Full (₱{totalFee.toLocaleString()})
                    </h3>
                  </div>

                  {livePaymentMethods.length === 0 ? (
                    <p className="text-xs text-[#6B8794]">
                      Payment methods are being configured by the administrator.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {livePaymentMethods.map((pm) => {
                          const active = selectedPaymentMethod?.id === pm.id;
                          return (
                            <button
                              key={pm.id}
                              type="button"
                              onClick={() => setSelectedPaymentId(pm.id)}
                              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                                active
                                  ? "border-[#138A72] bg-white ring-2 ring-[#138A72]/25 shadow-xs"
                                  : "border-[#DCE7EC] bg-white/75 hover:border-[#138A72]/50 hover:bg-white"
                              }`}
                            >
                              <PaymentMethodLogo name={pm.name} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-[#0D3B55]">
                                  {pm.name}
                                </p>
                                <p className="truncate text-[10px] text-[#587482]">
                                  {pm.account_number &&
                                  !pm.account_number
                                    .toLowerCase()
                                    .includes("super admin")
                                    ? pm.account_number
                                    : "Scan QR to Pay"}
                                </p>
                              </div>
                              {active && (
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#138A72] text-white">
                                  <Check className="h-3 w-3" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {selectedPaymentMethod && (
                        <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-[#DCE7EC] bg-white p-4 sm:grid-cols-12">
                          <div className="flex flex-col items-center justify-center sm:col-span-5">
                            {selectedPaymentMethod.qr_code_url ? (
                              <button
                                type="button"
                                onClick={() => setQrZoomOpen(true)}
                                className="group relative flex flex-col items-center rounded-xl border border-[#E3ECEF] bg-white p-2 transition hover:border-[#138A72] hover:shadow-sm"
                              >
                                <img
                                  src={selectedPaymentMethod.qr_code_url}
                                  alt={`${selectedPaymentMethod.name} QR Code`}
                                  className="h-44 w-44 rounded-lg object-contain"
                                />
                                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#F3F8FA] px-2.5 py-0.5 text-[10px] font-semibold text-[#0D3B55] group-hover:bg-[#E6F7EE] group-hover:text-[#138A72]">
                                  <ZoomIn className="h-3 w-3" />
                                  Click QR to enlarge
                                </span>
                              </button>
                            ) : (
                              <div className="flex h-40 w-40 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBDCE3] bg-[#F8FBFD] p-3 text-center text-[11px] text-[#6B8794]">
                                <QrCode className="mb-1.5 h-8 w-8 text-[#138A72]" />
                                <span>
                                  QR code not uploaded yet — use account details
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="space-y-2.5 text-xs sm:col-span-7">
                            <div>
                              <p className="text-[11px] font-bold tracking-wider text-[#138A72] uppercase">
                                {selectedPaymentMethod.name} Account Details
                              </p>
                              {selectedPaymentMethod.account_name && (
                                <p className="mt-1 text-[#0D3B55]">
                                  <span className="font-semibold">Name:</span>{" "}
                                  {selectedPaymentMethod.account_name}
                                </p>
                              )}
                              {selectedPaymentMethod.account_number &&
                                !selectedPaymentMethod.account_number
                                  .toLowerCase()
                                  .includes("super admin") && (
                                  <p className="text-[#0D3B55]">
                                    <span className="font-semibold">
                                      Number:
                                    </span>{" "}
                                    <span className="font-mono font-bold">
                                      {selectedPaymentMethod.account_number}
                                    </span>
                                  </p>
                                )}
                              {selectedPaymentMethod.instructions && (
                                <p className="mt-1 text-[11px] text-[#587482]">
                                  {selectedPaymentMethod.instructions}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="mb-1 block text-xs font-semibold text-[#0D3B55]">
                                Payment Reference Number{" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={paymentReference}
                                onChange={(e) =>
                                  setPaymentReference(e.target.value)
                                }
                                placeholder="Enter GCash / Maya / Bank Ref No."
                                className="w-full rounded-lg border border-[#C6D8E1] bg-white px-3 py-2 font-mono text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                              />
                            </div>

                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-[#0D3B55]">
                                Upload Payment Receipt{" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#9CC5D3] bg-[#F8FBFD] px-3 py-2 text-[11px] font-semibold text-[#0D3B55] hover:bg-[#EDF6FA]">
                                <Upload className="h-3.5 w-3.5 text-[#138A72]" />
                                <span className="truncate">
                                  {paymentProofFile
                                    ? paymentProofFile.name
                                    : "Attach payment receipt screenshot"}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    setPaymentProofFile(
                                      e.target.files?.[0] ?? null
                                    )
                                  }
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Footer Navigation Buttons */}
          <div className="mt-6 flex items-center justify-between border-t border-[#E8F0F3] pt-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5);
                }}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-4 py-2 text-xs font-semibold text-[#0D3B55] transition hover:bg-[#F4F8FA]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#138A72]">
                Estimated Total: ₱{totalFee.toLocaleString()}
              </span>
            )}

            {step < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D3B55] px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
              >
                <span>Next Step</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : !isGuest ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#138A72] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F715D] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Submit Payment &amp; Book</span>
              </button>
            ) : null}
          </div>
        </>
      )}
      {/* Enlarged QR Code Modal */}
      {qrZoomOpen && selectedPaymentMethod?.qr_code_url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E8F0F3] pb-3">
              <div className="flex items-center gap-2.5">
                <PaymentMethodLogo name={selectedPaymentMethod.name} size="sm" />
                <span className="text-sm font-bold text-[#0D3B55]">
                  Scan {selectedPaymentMethod.name} QR
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQrZoomOpen(false)}
                className="rounded-lg p-1 text-[#587482] hover:bg-[#F3F8FA]"
                aria-label="Close enlarged QR"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 flex justify-center">
              <img
                src={selectedPaymentMethod.qr_code_url}
                alt={`${selectedPaymentMethod.name} QR Code Enlarged`}
                className="h-72 w-72 rounded-xl border border-[#DCE7EC] object-contain p-2"
              />
            </div>

            <div className="rounded-xl bg-[#F8FBFD] p-3 text-xs text-[#0D3B55]">
              {selectedPaymentMethod.account_name && (
                <p className="font-semibold">
                  {selectedPaymentMethod.account_name}
                </p>
              )}
              {selectedPaymentMethod.account_number && (
                <p className="mt-0.5 font-mono font-bold text-[#138A72]">
                  {selectedPaymentMethod.account_number}
                </p>
              )}
              <p className="mt-1 text-[11px] font-semibold text-[#4F6D7A]">
                Amount to Pay: ₱{totalFee.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
