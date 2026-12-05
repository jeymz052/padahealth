"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  CalendarCheck,
  CheckCircle2,
  FileBadge2,
  History,
  Pill,
  ShieldAlert,
  Stethoscope,
  Users,
  X,
} from "lucide-react";

interface PatientProfileNested {
  date_of_birth: string | null;
  sex: string | null;
  complete_address: string | null;
  existing_medical_conditions: string | null;
  allergies: string | null;
  current_medications: string | null;
}

export interface DoctorPatientAppointment {
  id: string;
  appointment_number: string;
  patient_id: string;
  consultation_type: string;
  consultation_method: "chat" | "video";
  scheduled_at: string;
  completed_at: string | null;
  status: string;
  chief_complaint: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    mobile_number: string | null;
    patient_profile: PatientProfileNested | PatientProfileNested[] | null;
  } | null;
  consultation_record:
    | {
        id: string;
        chief_complaint: string;
        diagnosis: string | null;
        treatment_plan: string | null;
        recommended_follow_up_date: string | null;
        created_at: string;
      }
    | {
        id: string;
        chief_complaint: string;
        diagnosis: string | null;
        treatment_plan: string | null;
        recommended_follow_up_date: string | null;
        created_at: string;
      }[]
    | null;
  prescriptions: { id: string; prescription_number: string; issued_at: string }[];
  medical_certificates: {
    id: string;
    certificate_number: string;
    diagnosis_summary: string;
    issued_at: string;
  }[];
}

interface PatientGroup {
  patientId: string;
  fullName: string;
  email: string;
  mobile: string | null;
  baseline: PatientProfileNested | null;
  visits: DoctorPatientAppointment[];
  lastVisitAt: string;
  lastDiagnosis: string | null;
  nextFollowUp: string | null;
}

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
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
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

export default function DoctorPatientsView({
  profile,
  appointments,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: DoctorPatientAppointment[];
  unreadNotifications: number;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientGroup | null>(null);

  const patientGroups = useMemo(() => {
    const map = new Map<string, PatientGroup>();
    for (const appt of appointments) {
      if (!appt.patient_id) continue;
      const rec = normalizeOne(appt.consultation_record);
      const existing = map.get(appt.patient_id);
      if (!existing) {
        map.set(appt.patient_id, {
          patientId: appt.patient_id,
          fullName: appt.patient?.full_name ?? "Patient",
          email: appt.patient?.email ?? "",
          mobile: appt.patient?.mobile_number ?? null,
          baseline: normalizeOne(appt.patient?.patient_profile),
          visits: [appt],
          lastVisitAt: appt.completed_at ?? appt.scheduled_at,
          lastDiagnosis: rec?.diagnosis ?? null,
          nextFollowUp: rec?.recommended_follow_up_date ?? null,
        });
      } else {
        existing.visits.push(appt);
        if (!existing.lastDiagnosis && rec?.diagnosis) {
          existing.lastDiagnosis = rec.diagnosis;
        }
        if (!existing.nextFollowUp && rec?.recommended_follow_up_date) {
          existing.nextFollowUp = rec.recommended_follow_up_date;
        }
      }
    }
    return Array.from(map.values());
  }, [appointments]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patientGroups;
    return patientGroups.filter((p) =>
      [p.fullName, p.email, p.mobile, p.lastDiagnosis, p.baseline?.allergies]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [patientGroups, searchQuery]);

  const completedTotal = useMemo(
    () => appointments.filter((a) => a.status === "completed").length,
    [appointments]
  );

  const followUpPatientsCount = useMemo(
    () => patientGroups.filter((p) => Boolean(p.nextFollowUp)).length,
    [patientGroups]
  );

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
              My Patients
            </h2>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              Review your active and previous patients, medical histories, past
              diagnoses, and follow-up schedules.
            </p>
          </div>
          <Link
            href="/dashboard/doctor/consultations"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#178177]"
          >
            <Stethoscope className="h-4 w-4" />
            Consultations Queue
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PastelStatCard
            title="Total Patients"
            value={patientGroups.length}
            subtitle="Unique"
            tone="blue"
            icon={<Users className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Completed Visits"
            value={completedTotal}
            subtitle="Records"
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Follow-Ups Set"
            value={followUpPatientsCount}
            subtitle="Patients"
            tone="peach"
            icon={<CalendarCheck className="h-4 w-4" />}
          />
        </div>

        {filteredPatients.length === 0 ? (
          <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center shadow-2xs">
            <Users className="mx-auto h-10 w-10 text-[#9AB3BF]" />
            <p className="mt-3 text-sm font-bold text-[#0D3B55]">
              No patients found
            </p>
            <p className="mt-1 text-xs text-[#6B8794]">
              Patients assigned to your consultations will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredPatients.map((p) => (
              <div
                key={p.patientId}
                className="flex flex-col justify-between rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#0D3B55]">
                        {p.fullName}
                      </h3>
                      <p className="text-xs text-[#6B8794]">
                        {computeAge(p.baseline?.date_of_birth)} ·{" "}
                        <span className="capitalize">
                          {p.baseline?.sex?.replace(/_/g, " ") || "Sex not set"}
                        </span>{" "}
                        · {p.visits.length} visit{p.visits.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPatient(p)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5250]"
                    >
                      <History className="h-3.5 w-3.5" />
                      View History
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-[#355362]">
                    <p>
                      <span className="font-semibold text-[#0D3B55]">
                        Last Visit:
                      </span>{" "}
                      {formatDate(p.lastVisitAt)}
                    </p>
                    <p>
                      <span className="font-semibold text-[#0D3B55]">
                        Latest Diagnosis:
                      </span>{" "}
                      {p.lastDiagnosis || "Pending diagnosis"}
                    </p>
                    {p.baseline?.allergies && (
                      <p className="inline-flex items-center gap-1 rounded-lg bg-[#FFF9F6] px-2 py-1 text-[11px] font-medium text-[#B45309]">
                        <ShieldAlert className="h-3 w-3" />
                        Allergies: {p.baseline.allergies}
                      </p>
                    )}
                  </div>
                </div>

                {p.nextFollowUp && (
                  <div className="mt-3 rounded-xl bg-[#E8F8F4] px-3 py-2 text-[11px] font-semibold text-[#116E63]">
                    Recommended Follow-Up: {formatDate(p.nextFollowUp)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* PATIENT HISTORY MODAL */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFF5F7] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#0D3B55]">
                  {selectedPatient.fullName}
                </h3>
                <p className="text-xs text-[#587482]">
                  {selectedPatient.email}
                  {selectedPatient.mobile ? ` · ${selectedPatient.mobile}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F8FBFD] p-4 sm:grid-cols-3">
                <div>
                  <p className="font-semibold text-[#6B8794]">Conditions</p>
                  <p className="mt-0.5 text-[#0D3B55]">
                    {selectedPatient.baseline?.existing_medical_conditions ||
                      "None reported"}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#B45309]">Allergies</p>
                  <p className="mt-0.5 text-[#0D3B55]">
                    {selectedPatient.baseline?.allergies || "No known allergies"}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#6B8794]">
                    Current Medications
                  </p>
                  <p className="mt-0.5 text-[#0D3B55]">
                    {selectedPatient.baseline?.current_medications || "None"}
                  </p>
                </div>
              </div>

              <h4 className="text-sm font-bold text-[#0D3B55]">
                Consultation History ({selectedPatient.visits.length})
              </h4>
              <div className="space-y-3">
                {selectedPatient.visits.map((v) => {
                  const rec = normalizeOne(v.consultation_record);
                  return (
                    <div
                      key={v.id}
                      className="rounded-xl border border-[#E2ECEE] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#1D9A8E]">
                          {v.appointment_number}
                        </span>
                        <span className="text-[11px] text-[#6B8794]">
                          {formatDate(v.completed_at ?? v.scheduled_at)} ·{" "}
                          <span className="capitalize">
                            {v.status.replace(/_/g, " ")}
                          </span>
                        </span>
                      </div>
                      <p className="mt-1.5 font-bold text-[#0D3B55]">
                        {rec?.diagnosis || v.chief_complaint}
                      </p>
                      {rec?.treatment_plan && (
                        <p className="mt-1 text-[#355362]">
                          <span className="font-semibold">Plan:</span>{" "}
                          {rec.treatment_plan}
                        </p>
                      )}
                      {(v.prescriptions.length > 0 ||
                        v.medical_certificates.length > 0) && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {v.prescriptions.map((rx) => (
                            <span
                              key={rx.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FDF2FA] px-2 py-0.5 text-[11px] font-semibold text-[#9D174D]"
                            >
                              <Pill className="h-3 w-3" />
                              {rx.prescription_number}
                            </span>
                          ))}
                          {v.medical_certificates.map((mc) => (
                            <span
                              key={mc.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FFF8F1] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]"
                            >
                              <FileBadge2 className="h-3 w-3" />
                              {mc.certificate_number}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
