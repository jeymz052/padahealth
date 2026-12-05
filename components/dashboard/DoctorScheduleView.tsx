"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";

export interface DoctorProfileRow {
  user_id: string;
  specialty: string;
  prc_license_number: string | null;
  ptr_number: string | null;
  bio: string | null;
  supports_chat: boolean;
  supports_video: boolean;
  is_available: boolean;
  is_accepting_patients: boolean;
}

export interface DoctorScheduleRow {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

const DAYS_OF_WEEK = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export default function DoctorScheduleView({
  profile,
  doctorProfile,
  schedules: initialSchedules,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  doctorProfile: DoctorProfileRow | null;
  schedules: DoctorScheduleRow[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [isAvailable, setIsAvailable] = useState(
    doctorProfile?.is_available ?? true
  );
  const [isAccepting, setIsAccepting] = useState(
    doctorProfile?.is_accepting_patients ?? true
  );
  const [supportsChat, setSupportsChat] = useState(
    doctorProfile?.supports_chat ?? true
  );
  const [supportsVideo, setSupportsVideo] = useState(
    doctorProfile?.supports_video ?? true
  );
  const [prcNumber, setPrcNumber] = useState(
    doctorProfile?.prc_license_number ?? ""
  );
  const [ptrNumber, setPtrNumber] = useState(doctorProfile?.ptr_number ?? "");
  const [bio, setBio] = useState(doctorProfile?.bio ?? "");

  const [schedules, setSchedules] = useState(initialSchedules);
  const [newDay, setNewDay] = useState("1");
  const [newStart, setNewStart] = useState("09:00");
  const [newEnd, setNewEnd] = useState("17:00");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const { error } = await supabase
      .from("doctor_profiles")
      .update({
        is_available: isAvailable,
        is_accepting_patients: isAccepting,
        supports_chat: supportsChat,
        supports_video: supportsVideo,
        prc_license_number: prcNumber.trim() || null,
        ptr_number: ptrNumber.trim() || null,
        bio: bio.trim() || null,
      })
      .eq("user_id", profile.id);

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    setFeedback({ type: "success", text: "Availability & profile saved." });
    router.refresh();
  };

  const handleAddShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newEnd <= newStart) {
      setFeedback({
        type: "error",
        text: "End time must be after start time.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const { data, error } = await supabase
      .from("doctor_schedules")
      .insert({
        doctor_id: profile.id,
        day_of_week: Number.parseInt(newDay, 10),
        start_time: newStart,
        end_time: newEnd,
        is_active: true,
      })
      .select()
      .single();

    setSaving(false);
    if (error || !data) {
      setFeedback({
        type: "error",
        text: error?.message ?? "Failed to add shift.",
      });
      return;
    }

    setSchedules((prev) =>
      [...prev, data as DoctorScheduleRow].sort(
        (a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)
      )
    );
    setFeedback({ type: "success", text: "Shift added to weekly schedule." });
    router.refresh();
  };

  const handleToggleShift = async (shift: DoctorScheduleRow) => {
    const nextActive = !shift.is_active;
    const { error } = await supabase
      .from("doctor_schedules")
      .update({ is_active: nextActive })
      .eq("id", shift.id);

    if (!error) {
      setSchedules((prev) =>
        prev.map((s) => (s.id === shift.id ? { ...s, is_active: nextActive } : s))
      );
    }
  };

  const handleDeleteShift = async (shiftId: string) => {
    const { error } = await supabase
      .from("doctor_schedules")
      .delete()
      .eq("id", shiftId);

    if (!error) {
      setSchedules((prev) => prev.filter((s) => s.id !== shiftId));
    }
  };

  return (
    <DashboardShell profile={profile} unreadNotifications={unreadNotifications}>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Availability & Weekly Schedule
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Manage your live consultation availability, supported consultation
            methods, and weekly clinic hours.
          </p>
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
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Availability & Credentials */}
          <form
            onSubmit={handleSaveSettings}
            className="space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs lg:col-span-5"
          >
            <h3 className="text-sm font-bold text-[#0D3B55]">
              Consultation Availability
            </h3>

            <div className="space-y-2.5">
              {[
                {
                  label: "Currently Online / Available",
                  checked: isAvailable,
                  onChange: setIsAvailable,
                },
                {
                  label: "Accepting New Patients",
                  checked: isAccepting,
                  onChange: setIsAccepting,
                },
                {
                  label: "Supports Chat Consultation",
                  checked: supportsChat,
                  onChange: setSupportsChat,
                },
                {
                  label: "Supports Video Consultation",
                  checked: supportsVideo,
                  onChange: setSupportsVideo,
                },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-center justify-between rounded-xl bg-[#F8FBFD] px-3.5 py-2.5 font-semibold text-[#0D3B55]"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="h-4 w-4 accent-[#1D9A8E]"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  PRC License #
                </label>
                <input
                  type="text"
                  value={prcNumber}
                  onChange={(e) => setPrcNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  PTR #
                </label>
                <input
                  type="text"
                  value={ptrNumber}
                  onChange={(e) => setPtrNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#0D3B55]">
                Doctor Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Brief clinical background shown to patients..."
                className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2.5 font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Availability
            </button>
          </form>

          {/* Weekly Shift Schedule */}
          <div className="space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs lg:col-span-7">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
              <CalendarClock className="h-4 w-4 text-[#1D9A8E]" />
              Weekly Clinic Shifts
            </h3>

            <form
              onSubmit={handleAddShift}
              className="grid grid-cols-1 gap-2.5 rounded-xl bg-[#F8FBFD] p-3.5 sm:grid-cols-4"
            >
              <select
                value={newDay}
                onChange={(e) => setNewDay(e.target.value)}
                className="rounded-xl border border-[#DCE7EC] bg-white px-3 py-2 text-[#0D3B55]"
              >
                {DAYS_OF_WEEK.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="rounded-xl border border-[#DCE7EC] bg-white px-3 py-2 text-[#0D3B55]"
                required
              />
              <input
                type="time"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="rounded-xl border border-[#DCE7EC] bg-white px-3 py-2 text-[#0D3B55]"
                required
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#073B3A] px-3 py-2 font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Shift
              </button>
            </form>

            {schedules.length === 0 ? (
              <p className="py-6 text-center text-[#6B8794]">
                No weekly shifts configured yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EFF5F7]">
                {schedules.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-bold text-[#0D3B55]">
                        {DAYS_OF_WEEK[s.day_of_week] ?? "Day"}
                      </p>
                      <p className="text-[11px] text-[#587482]">
                        {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleShift(s)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          s.is_active
                            ? "bg-[#E6F7EE] text-[#138A72]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {s.is_active ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteShift(s.id)}
                        className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                        title="Delete shift"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
