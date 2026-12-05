"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  CalendarClock,
  Plus,
  Stethoscope,
  Trash2,
} from "lucide-react";

export interface StaffDoctorRow {
  user_id: string;
  specialty: string;
  supports_chat: boolean;
  supports_video: boolean;
  is_available: boolean;
  is_accepting_patients: boolean;
  profile: { full_name: string; email: string } | null;
}

export interface StaffScheduleRow {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export default function SecretarySchedulesView({
  profile,
  doctors: initialDoctors,
  schedules: initialSchedules,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  doctors: StaffDoctorRow[];
  schedules: StaffScheduleRow[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [doctors, setDoctors] = useState(initialDoctors);
  const [schedules, setSchedules] = useState(initialSchedules);
  const [selectedDocId, setSelectedDocId] = useState(
    initialDoctors[0]?.user_id ?? ""
  );
  const [newDay, setNewDay] = useState("1");
  const [newStart, setNewStart] = useState("08:00");
  const [newEnd, setNewEnd] = useState("17:00");
  const [saving, setSaving] = useState(false);

  const handleToggleAvailability = async (doc: StaffDoctorRow) => {
    const nextVal = !doc.is_available;
    const { error } = await supabase
      .from("doctor_profiles")
      .update({ is_available: nextVal })
      .eq("user_id", doc.user_id);

    if (!error) {
      setDoctors((prev) =>
        prev.map((d) =>
          d.user_id === doc.user_id ? { ...d, is_available: nextVal } : d
        )
      );
      router.refresh();
    }
  };

  const handleAddShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId || newEnd <= newStart) return;
    setSaving(true);
    const { data, error } = await supabase
      .from("doctor_schedules")
      .insert({
        doctor_id: selectedDocId,
        day_of_week: Number.parseInt(newDay, 10),
        start_time: newStart,
        end_time: newEnd,
        is_active: true,
      })
      .select()
      .single();

    setSaving(false);
    if (!error && data) {
      setSchedules((prev) =>
        [...prev, data as StaffScheduleRow].sort(
          (a, b) =>
            a.day_of_week - b.day_of_week ||
            a.start_time.localeCompare(b.start_time)
        )
      );
      router.refresh();
    }
  };

  const handleDeleteShift = async (id: string) => {
    const { error } = await supabase
      .from("doctor_schedules")
      .delete()
      .eq("id", id);
    if (!error) {
      setSchedules((prev) => prev.filter((s) => s.id !== id));
    }
  };

  return (
    <DashboardShell profile={profile} unreadNotifications={unreadNotifications}>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Doctor Schedules & Availability
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Coordinate shifts and toggle live doctor availability across the
            clinic.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {doctors.map((doc) => {
            const docShifts = schedules.filter(
              (s) => s.doctor_id === doc.user_id
            );
            return (
              <div
                key={doc.user_id}
                className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#EFF5F7] pb-3">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                      <Stethoscope className="h-4 w-4 text-[#1D9A8E]" />
                      Dr. {doc.profile?.full_name ?? "Physician"}
                    </h3>
                    <p className="capitalize text-[#6B8794]">
                      {doc.specialty.replace(/_/g, " ")} ·{" "}
                      {doc.profile?.email ?? ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleAvailability(doc)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      doc.is_available
                        ? "bg-[#E6F7EE] text-[#138A72]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {doc.is_available ? "Online" : "Offline"}
                  </button>
                </div>

                <div className="mt-3 space-y-1.5">
                  {docShifts.length === 0 ? (
                    <p className="text-[#6B8794]">No shifts assigned.</p>
                  ) : (
                    docShifts.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg bg-[#F8FBFD] px-3 py-1.5"
                      >
                        <span className="font-semibold text-[#0D3B55]">
                          {DAYS[s.day_of_week]} · {s.start_time.slice(0, 5)} –{" "}
                          {s.end_time.slice(0, 5)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteShift(s.id)}
                          className="rounded p-1 text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Shift Form */}
        <form
          onSubmit={handleAddShift}
          className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs"
        >
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
            <CalendarClock className="h-4 w-4 text-[#1D9A8E]" />
            Add Doctor Shift
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] sm:col-span-2"
            >
              {doctors.map((d) => (
                <option key={d.user_id} value={d.user_id}>
                  Dr. {d.profile?.full_name ?? "Physician"}
                </option>
              ))}
            </select>
            <select
              value={newDay}
              onChange={(e) => setNewDay(e.target.value)}
              className="rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
            >
              {DAYS.map((day, idx) => (
                <option key={day} value={idx}>
                  {day}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <input
                type="time"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="w-full rounded-xl border border-[#DCE7EC] px-2.5 py-2 text-[#0D3B55]"
              />
              <input
                type="time"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="w-full rounded-xl border border-[#DCE7EC] px-2.5 py-2 text-[#0D3B55]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#073B3A] px-4 py-2 font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Shift
            </button>
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}
