"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  formatConsultationTypeLabel,
  type ConsultationTypeOption,
  type DashboardProfile,
} from "@/lib/types/dashboard";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";

interface DoctorNested {
  specialty: string;
  prc_license_number: string | null;
  is_available: boolean;
  is_accepting_patients: boolean;
}

export interface StaffMemberRow {
  id: string;
  role: "doctor" | "secretary" | "super_admin";
  has_admin_access?: boolean;
  full_name: string;
  email: string;
  mobile_number: string | null;
  is_active: boolean;
  created_at: string;
  doctor_profile: DoctorNested | DoctorNested[] | null;
}

const DEFAULT_SPECIALTY_OPTIONS = [
  { code: "general_physician", name: "General Physician" },
  { code: "internal_medicine", name: "Internal Medicine" },
  { code: "pediatrics", name: "Pediatrics" },
  { code: "ob_gyn", name: "OB-GYN" },
];

function normalizeOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default function AdminStaffView({
  profile,
  staff: initialStaff,
  consultationTypes = [],
  unreadNotifications,
}: {
  profile: DashboardProfile;
  staff: StaffMemberRow[];
  consultationTypes?: ConsultationTypeOption[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const specialtyOptions =
    consultationTypes.length > 0
      ? consultationTypes
      : DEFAULT_SPECIALTY_OPTIONS;

  const [staff, setStaff] = useState(initialStaff);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  // Create staff modal
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"doctor" | "secretary" | "super_admin">(
    "doctor"
  );
  const [mobile, setMobile] = useState("");
  const [specialty, setSpecialty] = useState("general_physician");
  const [prcNumber, setPrcNumber] = useState("");
  const [creating, setCreating] = useState(false);
  const [confirmDeleteMember, setConfirmDeleteMember] =
    useState<StaffMemberRow | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const doctorsCount = useMemo(
    () => staff.filter((s) => s.role === "doctor").length,
    [staff]
  );
  const secretariesCount = useMemo(
    () => staff.filter((s) => s.role === "secretary").length,
    [staff]
  );
  const adminsCount = useMemo(
    () => staff.filter((s) => s.role === "super_admin").length,
    [staff]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter !== "all" && s.role !== roleFilter) return false;
      if (!q) return true;
      const doc = normalizeOne(s.doctor_profile);
      return [s.full_name, s.email, s.role, doc?.specialty, doc?.prc_license_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [staff, roleFilter, searchQuery]);

  const handleToggleActive = async (member: StaffMemberRow) => {
    setFeedback(null);
    const nextActive = !member.is_active;
    const { data, error } = await supabase
      .from("profiles")
      .update({ is_active: nextActive })
      .eq("id", member.id)
      .select("id")
      .maybeSingle();

    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    if (!data) {
      setFeedback({
        type: "error",
        text: "Unable to update member status. Please check your permissions.",
      });
      return;
    }

    setStaff((prev) =>
      prev.map((s) =>
        s.id === member.id ? { ...s, is_active: nextActive } : s
      )
    );
    setFeedback({
      type: "success",
      text: `${member.full_name} has been ${nextActive ? "activated" : "deactivated"}.`,
    });
    router.refresh();
  };

  const handleDeleteStaff = async (member: StaffMemberRow) => {
    setDeletingId(member.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/delete-staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: member.id }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to delete staff account.",
        });
        return;
      }

      setStaff((prev) => prev.filter((item) => item.id !== member.id));
      setFeedback({
        type: "success",
        text: `${member.full_name} was permanently deleted.`,
      });
      setConfirmDeleteMember(null);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Failed to delete staff account.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);

    const res = await fetch("/api/admin/create-staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        email,
        password,
        role,
        mobileNumber: mobile,
        specialty,
        prcLicenseNumber: prcNumber,
      }),
    });

    const json = (await res.json()) as { id?: string; error?: string };
    setCreating(false);

    if (!res.ok || !json.id) {
      setFeedback({
        type: "error",
        text: json.error ?? "Failed to create account.",
      });
      return;
    }

    setStaff((prev) => [
      {
        id: json.id!,
        role,
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile_number: mobile.trim() || null,
        is_active: true,
        created_at: new Date().toISOString(),
        doctor_profile:
          role === "doctor"
            ? {
                specialty,
                prc_license_number: prcNumber.trim() || null,
                is_available: true,
                is_accepting_patients: true,
              }
            : null,
      },
      ...prev,
    ]);
    setShowCreate(false);
    setFullName("");
    setEmail("");
    setPassword("");
    setMobile("");
    setPrcNumber("");
    setFeedback({ type: "success", text: "Staff account created." });
    router.refresh();
  };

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
              Doctors & Staff Management
            </h2>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              Create doctor, secretary, and administrator accounts and manage
              account status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#178177]"
          >
            <Plus className="h-4 w-4" />
            Add Doctor / Staff
          </button>
        </div>

        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PastelStatCard
            title="Doctors"
            value={doctorsCount}
            subtitle="Physicians"
            tone="blue"
            icon={<Stethoscope className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Secretaries"
            value={secretariesCount}
            subtitle="Admin Staff"
            tone="peach"
            icon={<UserCheck className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Super Admins"
            value={adminsCount}
            subtitle="Owners"
            tone="green"
            icon={<ShieldCheck className="h-4 w-4" />}
          />
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#E2ECEE] pb-3">
          {(
            [
              { key: "all", label: "All Staff" },
              { key: "doctor", label: "Doctors" },
              { key: "secretary", label: "Secretaries" },
              { key: "super_admin", label: "Super Admins" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setRoleFilter(t.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                roleFilter === t.key
                  ? "bg-[#073B3A] text-white"
                  : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#EEF4F6] text-[11px] font-semibold uppercase text-[#6B8794]">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Specialty / PRC</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F6F8]">
                {filtered.map((member) => {
                  const doc = normalizeOne(member.doctor_profile);
                  return (
                    <tr key={member.id}>
                      <td className="py-3 pr-4 font-bold text-[#0D3B55]">
                        {member.full_name}
                      </td>
                      <td className="py-3 pr-4 capitalize text-[#4C6B7A]">
                        <span>{member.role.replace(/_/g, " ")}</span>
                        {member.role === "doctor" && member.has_admin_access && (
                          <span className="ml-1.5 inline-flex items-center rounded-full bg-[#E8F8F4] px-2 py-0.5 text-[10px] font-bold text-[#116E63]">
                            Owner Admin
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#4C6B7A]">
                        {member.email}
                      </td>
                      <td className="py-3 pr-4 text-[#4C6B7A]">
                        {doc
                          ? `${formatConsultationTypeLabel(doc.specialty)}${
                              doc.prc_license_number
                                ? ` · PRC ${doc.prc_license_number}`
                                : ""
                            }`
                          : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            member.is_active
                              ? "bg-[#E6F7EE] text-[#138A72]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {member.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {member.id !== profile.id && (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(member)}
                              className="rounded-lg border border-[#DCE7EC] px-2.5 py-1 font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                            >
                              {member.is_active ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === member.id}
                              onClick={() => setConfirmDeleteMember(member)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                            >
                              {deletingId === member.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFF5F7] pb-3">
              <h3 className="flex items-center gap-1.5 text-base font-bold text-[#0D3B55]">
                <Users className="h-4 w-4 text-[#1D9A8E]" />
                Create Staff Account
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Role *
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(
                        e.target.value as "doctor" | "secretary" | "super_admin"
                      )
                    }
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                  >
                    <option value="doctor">Doctor</option>
                    <option value="secretary">Secretary</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder="Dr. Juan Dela Cruz"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@padahealth.ph"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Initial Password *
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    required
                    placeholder="Min 8 characters"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="09XX XXX XXXX"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>

              {role === "doctor" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Specialty
                    </label>
                    <select
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                    >
                      {specialtyOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      PRC License #
                    </label>
                    <input
                      type="text"
                      value={prcNumber}
                      onChange={(e) => setPrcNumber(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-[#DCE7EC] px-4 py-2 font-semibold text-[#4C6B7A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2 font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeleteMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#072B2D]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-2xl">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[#0D3B55]">
                  Delete Staff Account
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A7684]">
                  This will permanently remove their login credentials, profile,
                  and schedules. This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingId === confirmDeleteMember.id}
                onClick={() => setConfirmDeleteMember(null)}
                className="rounded-lg p-1 text-[#6B8794] hover:bg-[#F3F8FA] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#E2ECEE] bg-[#F8FBFD] p-3.5">
              <p className="text-sm font-bold text-[#0D3B55]">
                {confirmDeleteMember.full_name}
              </p>
              <p className="mt-0.5 text-xs text-[#5A7684]">
                {confirmDeleteMember.email} &bull;{" "}
                <span className="capitalize">
                  {confirmDeleteMember.role.replace(/_/g, " ")}
                </span>
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingId === confirmDeleteMember.id}
                onClick={() => setConfirmDeleteMember(null)}
                className="rounded-xl border border-[#DCE7EC] bg-white px-4 py-2 font-semibold text-[#4C6B7A] hover:bg-[#F4F8FA] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId === confirmDeleteMember.id}
                onClick={() => handleDeleteStaff(confirmDeleteMember)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-60"
              >
                {deletingId === confirmDeleteMember.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
