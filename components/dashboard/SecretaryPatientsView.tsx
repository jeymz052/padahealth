"use client";

import { useMemo, useState } from "react";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Eye,
  Pill,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";

interface PatientProfileBaseline {
  date_of_birth: string | null;
  sex: string | null;
  complete_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  existing_medical_conditions: string | null;
  allergies: string | null;
  current_medications: string | null;
}

export interface SecretaryPatientVisit {
  id: string;
  appointment_number: string;
  consultation_type: string;
  consultation_method: string;
  scheduled_at: string;
  status: string;
  chief_complaint: string;
  doctor: {
    profile: { full_name: string } | { full_name: string }[] | null;
  } | null;
}

export interface SecretaryPatientRecord {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string | null;
  created_at: string;
  patient_profile: PatientProfileBaseline | PatientProfileBaseline[] | null;
  appointments: SecretaryPatientVisit[];
}

type PatientSortOption =
  | "recent_visit"
  | "oldest_visit"
  | "recent_registered"
  | "name_asc"
  | "most_visits";

function normalizeOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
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

export default function SecretaryPatientsView({
  profile,
  patients,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  patients: SecretaryPatientRecord[];
  unreadNotifications: number;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });
  const [sortBy, setSortBy] = useState<PatientSortOption>("recent_visit");
  const [dateFilterField, setDateFilterField] = useState<
    "last_visit" | "registered"
  >("last_visit");
  const [visitFilter, setVisitFilter] = useState<
    "all" | "with_visits" | "no_visits"
  >("all");
  const [selected, setSelected] = useState<SecretaryPatientRecord | null>(null);

  const enriched = useMemo(() => {
    return patients.map((p) => {
      const sortedVisits = [...(p.appointments ?? [])].sort(
        (a, b) =>
          new Date(b.scheduled_at).getTime() -
          new Date(a.scheduled_at).getTime()
      );
      const lastVisitAt = sortedVisits[0]?.scheduled_at ?? null;
      return {
        ...p,
        baseline: normalizeOne(p.patient_profile),
        sortedVisits,
        lastVisitAt,
        visitCount: sortedVisits.length,
      };
    });
  }, [patients]);

  const withVisitsCount = useMemo(
    () => enriched.filter((p) => p.visitCount > 0).length,
    [enriched]
  );

  const completedVisitsTotal = useMemo(
    () =>
      enriched.reduce(
        (sum, p) =>
          sum + p.sortedVisits.filter((v) => v.status === "completed").length,
        0
      ),
    [enriched]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = enriched.filter((p) => {
      if (visitFilter === "with_visits" && p.visitCount === 0) return false;
      if (visitFilter === "no_visits" && p.visitCount > 0) return false;

      const rawDate =
        dateFilterField === "registered"
          ? p.created_at
          : p.lastVisitAt || p.created_at;
      const dateTarget = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(rawDate));
      if (dateRange.from && dateTarget < dateRange.from) return false;
      if (dateRange.to && dateTarget > dateRange.to) return false;

      if (!q) return true;
      return [
        p.full_name,
        p.email,
        p.mobile_number,
        p.baseline?.existing_medical_conditions,
        p.baseline?.allergies,
        ...p.sortedVisits.map((v) => v.appointment_number),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") {
        return a.full_name.localeCompare(b.full_name);
      }
      if (sortBy === "most_visits") {
        return b.visitCount - a.visitCount;
      }
      if (sortBy === "recent_registered") {
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      const aTime = a.lastVisitAt
        ? new Date(a.lastVisitAt).getTime()
        : new Date(a.created_at).getTime();
      const bTime = b.lastVisitAt
        ? new Date(b.lastVisitAt).getTime()
        : new Date(b.created_at).getTime();

      if (sortBy === "oldest_visit") {
        return aTime - bTime;
      }
      return bTime - aTime;
    });
  }, [enriched, visitFilter, dateRange, dateFilterField, searchQuery, sortBy]);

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
            Patients Directory
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Browse all registered patients, filter by dates, and sort by most
            recent visit or registration.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PastelStatCard
            title="Total Patients"
            value={enriched.length}
            subtitle="Registered"
            tone="blue"
            icon={<Users className="h-4 w-4" />}
          />
          <PastelStatCard
            title="With Consultations"
            value={withVisitsCount}
            subtitle="Active Patients"
            tone="green"
            icon={<CalendarCheck className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Completed Visits"
            value={completedVisitsTotal}
            subtitle="All Time"
            tone="peach"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        {/* Filters & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2ECEE] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "all", label: "All Patients", count: enriched.length },
                {
                  key: "with_visits",
                  label: "With Consultations",
                  count: withVisitsCount,
                },
                {
                  key: "no_visits",
                  label: "No Visits Yet",
                  count: enriched.length - withVisitsCount,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setVisitFilter(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  visitFilter === t.key
                    ? "bg-[#073B3A] text-white"
                    : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    visitFilter === t.key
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
              <select
                aria-label="Filter date field"
                value={dateFilterField}
                onChange={(e) =>
                  setDateFilterField(
                    e.target.value as "last_visit" | "registered"
                  )
                }
                className="bg-transparent text-[11px] font-semibold text-[#5A7684] outline-none"
              >
                <option value="last_visit">Last Visit:</option>
                <option value="registered">Registered:</option>
              </select>
              <input
                type="date"
                aria-label="Filter from date"
                value={dateRange.from}
                onChange={(e) =>
                  setDateRange((prev) => ({ ...prev, from: e.target.value }))
                }
                className="bg-transparent text-xs font-medium text-[#0D3B55] outline-none"
              />
              <span className="text-[11px] text-[#94A8B3]">to</span>
              <input
                type="date"
                aria-label="Filter to date"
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
                htmlFor="patients-sort"
                className="text-[11px] font-semibold text-[#5A7684]"
              >
                Sort by:
              </label>
              <select
                id="patients-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as PatientSortOption)}
                className="rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D3B55] outline-none focus:border-[#138A72]"
              >
                <option value="recent_visit">Most Recent Visit</option>
                <option value="oldest_visit">Oldest Visit</option>
                <option value="recent_registered">Recently Registered</option>
                <option value="name_asc">Name (A–Z)</option>
                <option value="most_visits">Most Consultations</option>
              </select>
            </div>
          </div>
        </div>

        {/* Patients Table */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center text-xs text-[#6B8794]">
            No patients match the current search or date filter.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E2ECEE] bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EDF3F5] bg-[#F7FAFC] text-[11px] font-bold uppercase tracking-wider text-[#5A7684]">
                  <tr>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Medical Baseline</th>
                    <th className="px-4 py-3">Consultations</th>
                    <th className="px-4 py-3">Last Visit</th>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF3F5]">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFDFE]">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#0D3B55]">{p.full_name}</p>
                        <p className="text-[11px] text-[#6B8794]">
                          {p.baseline?.sex ? `${p.baseline.sex} · ` : ""}
                          {computeAge(p.baseline?.date_of_birth)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#4F6D7A]">
                        <p>{p.email}</p>
                        <p className="text-[11px] text-[#6B8794]">
                          {p.mobile_number || "No mobile"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        {p.baseline?.existing_medical_conditions ||
                        p.baseline?.allergies ? (
                          <div className="space-y-0.5 text-[11px]">
                            {p.baseline?.existing_medical_conditions && (
                              <p className="line-clamp-1 text-[#0D3B55]">
                                <span className="font-semibold">Cond:</span>{" "}
                                {p.baseline.existing_medical_conditions}
                              </p>
                            )}
                            {p.baseline?.allergies && (
                              <p className="line-clamp-1 text-amber-700">
                                <span className="font-semibold">Allergy:</span>{" "}
                                {p.baseline.allergies}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#94A8B3]">
                            Not filled yet
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-[#E6F7EE] px-2.5 py-0.5 text-[11px] font-bold text-[#138A72]">
                          {p.visitCount}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[#4F6D7A]">
                        {formatDate(p.lastVisitAt)}
                      </td>
                      <td className="px-4 py-3.5 text-[#6B8794]">
                        {formatDate(p.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(p)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0D3B55] transition hover:border-[#138A72] hover:bg-[#E6F7EE]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#138A72]" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Patient Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#072B2D]/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDF3F5] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#0D3B55]">
                  {selected.full_name}
                </h3>
                <p className="mt-0.5 text-xs text-[#6B8794]">
                  {selected.email} &bull;{" "}
                  {selected.mobile_number || "No mobile number"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-[#6B8794] hover:bg-[#F3F8FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const base = normalizeOne(selected.patient_profile);
              const visits = [...(selected.appointments ?? [])].sort(
                (a, b) =>
                  new Date(b.scheduled_at).getTime() -
                  new Date(a.scheduled_at).getTime()
              );
              return (
                <div className="mt-5 space-y-5 text-xs">
                  <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F7FAFC] p-4 sm:grid-cols-3">
                    <div>
                      <p className="flex items-center gap-1 font-bold text-[#0D3B55]">
                        <ShieldAlert className="h-3.5 w-3.5 text-[#138A72]" />
                        Conditions
                      </p>
                      <p className="mt-1 text-[#4F6D7A]">
                        {base?.existing_medical_conditions || "None listed"}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold text-[#0D3B55]">Allergies</p>
                      <p className="mt-1 text-[#4F6D7A]">
                        {base?.allergies || "None listed"}
                      </p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 font-bold text-[#0D3B55]">
                        <Pill className="h-3.5 w-3.5 text-[#138A72]" />
                        Medications
                      </p>
                      <p className="mt-1 text-[#4F6D7A]">
                        {base?.current_medications || "None listed"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5A7684]">
                      <CalendarDays className="h-3.5 w-3.5 text-[#138A72]" />
                      Consultation History ({visits.length})
                    </h4>
                    {visits.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#DCE7EC] p-4 text-center text-[#6B8794]">
                        No consultations recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {visits.map((v) => {
                          const docName = normalizeOne(v.doctor?.profile)
                            ?.full_name;
                          return (
                            <div
                              key={v.id}
                              className="rounded-xl border border-[#EDF3F5] bg-[#FAFDFE] p-3.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono font-bold text-[#138A72]">
                                  {v.appointment_number}
                                </span>
                                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0D3B55] shadow-2xs">
                                  {v.status.replace(/_/g, " ")}
                                </span>
                              </div>
                              <p className="mt-1 font-semibold text-[#0D3B55]">
                                {formatDate(v.scheduled_at)} &bull;{" "}
                                {docName || "Next Available Doctor"}
                              </p>
                              <p className="mt-0.5 text-[#5A7684]">
                                {v.chief_complaint}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
