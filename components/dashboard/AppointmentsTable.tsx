"use client";

import { useState } from "react";
import type { AppointmentRow } from "@/lib/types/dashboard";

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

type FilterTab = "all" | "pending" | "confirmed" | "completed";

export default function AppointmentsTable({
  title,
  appointments,
  perspective,
  searchQuery = "",
  onStatusAction,
  updatingId,
}: {
  title: string;
  appointments: AppointmentRow[];
  perspective: "patient" | "doctor" | "staff";
  searchQuery?: string;
  onStatusAction?: (appointmentId: string, nextStatus: string) => void;
  updatingId?: string | null;
}) {
  const [filter, setFilter] = useState<FilterTab>("all");

  const filtered = appointments.filter((a) => {
    if (
      filter === "pending" &&
      !["pending_confirmation", "pending_payment"].includes(a.status)
    ) {
      return false;
    }
    if (
      filter === "confirmed" &&
      !["confirmed", "assigned_to_doctor", "ongoing"].includes(a.status)
    ) {
      return false;
    }
    if (filter === "completed" && a.status !== "completed") {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = [
        a.appointment_number,
        a.chief_complaint,
        a.consultation_type,
        a.patient?.full_name,
        a.doctor?.profile?.full_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }

    return true;
  });

  return (
    <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[#0D3B55]">{title}</h3>
        <div className="flex items-center gap-1.5 rounded-xl bg-[#F2F6F8] p-1">
          {(["all", "pending", "confirmed", "completed"] as FilterTab[]).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                  filter === tab
                    ? "bg-[#138A72] text-white shadow-2xs"
                    : "text-[#587482] hover:text-[#0D3B55]"
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#F7FAFC] p-8 text-center text-xs text-[#6B8794]">
          No appointments match your current filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E9F0F3] text-[11px] font-semibold uppercase tracking-wider text-[#6B8794]">
                <th className="py-2.5 pr-3">Ref #</th>
                <th className="py-2.5 pr-3">
                  {perspective === "patient" ? "Doctor" : "Patient"}
                </th>
                <th className="py-2.5 pr-3">Date &amp; Time</th>
                <th className="py-2.5 pr-3">Concern</th>
                <th className="py-2.5 pr-3">Fee</th>
                <th className="py-2.5 pr-3">Status</th>
                {onStatusAction && <th className="py-2.5 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F5F7]">
              {filtered.slice(0, 10).map((appt) => {
                const dt = new Date(appt.scheduled_at);
                const personName =
                  perspective === "patient"
                    ? appt.doctor?.profile?.full_name || "Next Available"
                    : appt.patient?.full_name || "Patient";

                return (
                  <tr key={appt.id} className="hover:bg-[#FAFDFE]">
                    <td className="py-3 pr-3 font-mono font-semibold text-[#0D3B55]">
                      {appt.appointment_number}
                    </td>
                    <td className="py-3 pr-3 font-medium text-[#18435A]">
                      {personName}
                    </td>
                    <td className="py-3 pr-3 text-[#4F6D7A]">
                      {dt.toLocaleDateString("en-PH", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}{" "}
                      ·{" "}
                      {dt.toLocaleTimeString("en-PH", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="max-w-[180px] truncate py-3 pr-3 text-[#4F6D7A]">
                      {appt.chief_complaint}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#0D3B55]">
                      ₱{Number(appt.total_amount).toLocaleString()}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                          STATUS_BADGE[appt.status] ??
                          "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {appt.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    {onStatusAction && (
                      <td className="py-3 text-right">
                        {perspective === "staff" &&
                          appt.status === "pending_confirmation" && (
                            <button
                              type="button"
                              disabled={updatingId === appt.id}
                              onClick={() =>
                                onStatusAction(appt.id, "confirmed")
                              }
                              className="rounded-lg bg-[#138A72] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#0F715D] disabled:opacity-50"
                            >
                              Confirm
                            </button>
                          )}
                        {perspective === "doctor" &&
                          ["confirmed", "assigned_to_doctor"].includes(
                            appt.status
                          ) && (
                            <button
                              type="button"
                              disabled={updatingId === appt.id}
                              onClick={() => onStatusAction(appt.id, "ongoing")}
                              className="rounded-lg bg-[#0D3B55] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                            >
                              Start
                            </button>
                          )}
                        {perspective === "doctor" &&
                          appt.status === "ongoing" && (
                            <button
                              type="button"
                              disabled={updatingId === appt.id}
                              onClick={() =>
                                onStatusAction(appt.id, "completed")
                              }
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Complete
                            </button>
                          )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
