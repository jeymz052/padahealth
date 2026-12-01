"use client";

import { useEffect, useMemo, useState } from "react";
import type { AppointmentRow } from "@/lib/types/dashboard";
import { Video, MessageSquare, Clock } from "lucide-react";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function UpcomingAppointmentsRail({
  appointments,
  perspective,
}: {
  appointments: AppointmentRow[];
  perspective: "patient" | "doctor" | "staff";
}) {
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [weekDays, setWeekDays] = useState<
    { key: string; dayNum: number; dayName: string; monthName: string }[]
  >([]);

  useEffect(() => {
    const today = new Date();
    setWeekDays(
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        return {
          key: d.toISOString().slice(0, 10),
          dayNum: d.getDate(),
          dayName: DAY_NAMES[d.getDay()],
          monthName: d.toLocaleString("en-US", {
            month: "long",
            year: "numeric",
          }),
        };
      })
    );
  }, []);

  const upcoming = useMemo(() => {
    const activeStatuses = new Set([
      "pending_confirmation",
      "pending_payment",
      "confirmed",
      "assigned_to_doctor",
      "ongoing",
      "rescheduled",
    ]);
    return appointments
      .filter((a) => activeStatuses.has(a.status))
      .sort(
        (a, b) =>
          new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      )
      .slice(0, 6);
  }, [appointments]);

  return (
    <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#0D3B55]">
          Upcoming Appointments
        </h3>
        <span className="text-xs font-medium text-[#6B8794]">
          {weekDays[selectedDayIdx]?.monthName}
        </span>
      </div>

      {/* 7-day strip */}
      <div className="mb-4 grid grid-cols-7 gap-1">
        {weekDays.map((day, idx) => {
          const isSelected = idx === selectedDayIdx;
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedDayIdx(idx)}
              className={`flex flex-col items-center rounded-xl py-2 text-xs transition ${
                isSelected
                  ? "bg-[#138A72] font-bold text-white shadow-xs"
                  : "text-[#4F6D7A] hover:bg-[#F3F8FA]"
              }`}
            >
              <span>{day.dayNum}</span>
              <span className="mt-0.5 text-[10px] opacity-80">
                {day.dayName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Appointments list */}
      {upcoming.length === 0 ? (
        <div className="rounded-xl bg-[#F7FAFC] p-4 text-center text-xs text-[#6B8794]">
          No upcoming appointments scheduled.
        </div>
      ) : (
        <div className="space-y-2.5">
          {upcoming.map((appt) => {
            const dt = new Date(appt.scheduled_at);
            const timeLabel = dt.toLocaleTimeString("en-PH", {
              hour: "numeric",
              minute: "2-digit",
            });
            const primaryName =
              perspective === "patient"
                ? appt.doctor?.profile?.full_name || "Next Available Doctor"
                : appt.patient?.full_name || "Patient";

            return (
              <div
                key={appt.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF3F6] bg-[#FAFDFE] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#0D3B55]">
                    {primaryName}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6B8794]">
                    <Clock className="h-3 w-3" />
                    <span>{timeLabel}</span>
                    <span>·</span>
                    <span className="capitalize">
                      {appt.consultation_type.replace("_", " ")}
                    </span>
                  </p>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    appt.consultation_method === "video"
                      ? "bg-[#E6F7EE] text-[#138A72]"
                      : "bg-[#E7F3FF] text-[#1B6CA8]"
                  }`}
                >
                  {appt.consultation_method === "video" ? (
                    <Video className="h-3 w-3" />
                  ) : (
                    <MessageSquare className="h-3 w-3" />
                  )}
                  <span className="capitalize">{appt.consultation_method}</span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
