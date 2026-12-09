"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AppointmentRow } from "@/lib/types/dashboard";
import { Eye, Link2, Loader2, X } from "lucide-react";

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
  onApprovePayment,
  onSaveConsultationLink,
  updatingId,
}: {
  title: string;
  appointments: AppointmentRow[];
  perspective: "patient" | "doctor" | "staff" | "admin";
  searchQuery?: string;
  onStatusAction?: (appointmentId: string, nextStatus: string) => void;
  onApprovePayment?: (appointmentId: string) => void;
  onSaveConsultationLink?: (
    appointmentId: string,
    link: string | null
  ) => Promise<void> | void;
  updatingId?: string | null;
}) {
  const supabase = createClient();
  const [filter, setFilter] = useState<FilterTab>("all");
  const [sortBy, setSortBy] = useState<"schedule_desc" | "schedule_asc">(
    "schedule_desc"
  );
  const [linkModal, setLinkModal] = useState<{
    appt: AppointmentRow;
    value: string;
  } | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [receiptModal, setReceiptModal] = useState<{
    appt: AppointmentRow;
    url: string | null;
    loading: boolean;
  } | null>(null);

  const openReceiptModal = async (appt: AppointmentRow) => {
    setReceiptModal({ appt, url: null, loading: true });
    if (!appt.payment_proof_url) {
      setReceiptModal({ appt, url: null, loading: false });
      return;
    }

    const { data } = await supabase.storage
      .from("medical-attachments")
      .createSignedUrl(appt.payment_proof_url, 300);

    setReceiptModal({
      appt,
      url: data?.signedUrl ?? null,
      loading: false,
    });
  };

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
        a.payment_reference_number,
        a.patient?.full_name,
        a.doctor?.profile?.full_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }

    return true;
  }).sort((a, b) => {
    const aTime = new Date(a.scheduled_at).getTime();
    const bTime = new Date(b.scheduled_at).getTime();
    return sortBy === "schedule_asc" ? aTime - bTime : bTime - aTime;
  });

  return (
    <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[#0D3B55]">{title}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Sort appointments by date"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "schedule_desc" | "schedule_asc")
            }
            className="rounded-xl border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0D3B55] outline-none focus:border-[#138A72]"
          >
            <option value="schedule_desc">Latest Schedule</option>
            <option value="schedule_asc">Earliest Schedule</option>
          </select>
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
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#F7FAFC] p-8 text-center text-xs text-[#6B8794]">
          No appointments match your current filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E9F0F3] text-[11px] font-semibold uppercase tracking-wider text-[#6B8794]">
                <th className="py-2.5 pr-3">Ref #</th>
                <th className="py-2.5 pr-3">
                  {perspective === "patient" ? "Doctor" : "Patient"}
                </th>
                <th className="py-2.5 pr-3">Date &amp; Time</th>
                <th className="py-2.5 pr-3">Concern</th>
                <th className="py-2.5 pr-3">Fee &amp; Payment</th>
                <th className="py-2.5 pr-3">Status</th>
                {(onStatusAction || onApprovePayment || onSaveConsultationLink) && (
                  <th className="py-2.5 text-right">Action</th>
                )}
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
                    <td className="max-w-[160px] truncate py-3 pr-3 text-[#4F6D7A]">
                      {appt.chief_complaint}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-[#0D3B55]">
                        ₱{Number(appt.total_amount).toLocaleString()}
                      </span>
                      {appt.payment_method_name && (
                        <span className="mt-0.5 block text-[10px] text-[#587482]">
                          {appt.payment_method_name}
                          {appt.payment_reference_number
                            ? ` · ${appt.payment_reference_number}`
                            : ""}
                        </span>
                      )}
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
                    {(onStatusAction || onApprovePayment || onSaveConsultationLink) && (
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {perspective === "admin" && appt.payment_proof_url && (
                            <button
                              type="button"
                              onClick={() => openReceiptModal(appt)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#CBDCE3] bg-white px-2 py-1 text-[11px] font-semibold text-[#0D3B55] hover:bg-[#F3F8FA]"
                            >
                              <Eye className="h-3 w-3" />
                              <span>Receipt</span>
                            </button>
                          )}

                          {perspective === "admin" &&
                            onApprovePayment &&
                            appt.payment_status !== "paid" &&
                            ["pending_payment", "pending_confirmation"].includes(
                              appt.status
                            ) && (
                              <button
                                type="button"
                                disabled={updatingId === appt.id}
                                onClick={() => onApprovePayment(appt.id)}
                                className="rounded-lg bg-[#138A72] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#0F715D] disabled:opacity-50"
                              >
                                Mark Paid &amp; Confirm
                              </button>
                            )}

                          {perspective === "staff" &&
                            onSaveConsultationLink && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLinkModal({
                                    appt,
                                    value: appt.consultation_link ?? "",
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                  appt.consultation_link
                                    ? "border-[#138A72]/40 bg-[#E6F7EE] text-[#138A72] hover:bg-[#D1F2E1]"
                                    : "border-[#CBDCE3] bg-white text-[#0D3B55] hover:bg-[#F3F8FA]"
                                }`}
                              >
                                <Link2 className="h-3 w-3" />
                                <span>
                                  {appt.consultation_method === "video"
                                    ? "Meeting Link"
                                    : "Chat Link"}
                                </span>
                              </button>
                            )}

                          {perspective === "staff" &&
                            onStatusAction &&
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

                          {perspective === "staff" &&
                            onStatusAction &&
                            [
                              "confirmed",
                              "assigned_to_doctor",
                              "ongoing",
                              "rescheduled",
                            ].includes(appt.status) && (
                              <button
                                type="button"
                                disabled={updatingId === appt.id}
                                onClick={() =>
                                  onStatusAction(appt.id, "completed")
                                }
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Mark Done
                              </button>
                            )}

                          {perspective === "doctor" &&
                            onStatusAction &&
                            ["confirmed", "assigned_to_doctor"].includes(
                              appt.status
                            ) && (
                              <button
                                type="button"
                                disabled={updatingId === appt.id}
                                onClick={() =>
                                  onStatusAction(appt.id, "ongoing")
                                }
                                className="rounded-lg bg-[#0D3B55] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                              >
                                Start
                              </button>
                            )}

                          {perspective === "doctor" &&
                            onStatusAction &&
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
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Staff Meeting / Chat Link Modal */}
      {linkModal && onSaveConsultationLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EDF3F5] pb-3">
              <div>
                <h4 className="text-sm font-bold text-[#0D3B55]">
                  {linkModal.appt.consultation_method === "video"
                    ? "Meeting Link"
                    : "Chat Link"}{" "}
                  · {linkModal.appt.appointment_number}
                </h4>
                <p className="text-[11px] text-[#6B8794]">
                  {linkModal.appt.patient?.full_name || "Patient"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLinkModal(null)}
                className="rounded-lg p-1 text-[#6B8794] hover:bg-[#F2F6F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingLink(true);
                await onSaveConsultationLink(
                  linkModal.appt.id,
                  linkModal.value.trim() || null
                );
                setSavingLink(false);
                setLinkModal(null);
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0D3B55]">
                  Consultation URL
                </label>
                <input
                  type="url"
                  value={linkModal.value}
                  onChange={(e) =>
                    setLinkModal((prev) =>
                      prev ? { ...prev, value: e.target.value } : null
                    )
                  }
                  placeholder="https://meet.google.com/... or chat room URL"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                />
                <p className="mt-1 text-[11px] text-[#6B8794]">
                  Patients will see a clickable Go to Appointment link once confirmed or assigned.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLinkModal(null)}
                  className="rounded-xl border border-[#DCE7EC] px-3.5 py-2 text-xs font-semibold text-[#4C6B7A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLink}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#138A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F715D] disabled:opacity-60"
                >
                  {savingLink && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Super Admin Receipt Preview Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E3ECEF] pb-3">
              <div>
                <h4 className="text-sm font-bold text-[#0D3B55]">
                  Payment Receipt · {receiptModal.appt.appointment_number}
                </h4>
                <p className="text-[11px] text-[#587482]">
                  {receiptModal.appt.payment_method_name} · Ref:{" "}
                  <span className="font-mono font-semibold">
                    {receiptModal.appt.payment_reference_number || "N/A"}
                  </span>{" "}
                  · ₱{Number(receiptModal.appt.total_amount).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="rounded-lg p-1 text-[#587482] hover:bg-[#F3F8FA]"
                aria-label="Close receipt preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 flex min-h-48 items-center justify-center rounded-xl border border-[#E3ECEF] bg-[#F8FBFD] p-2">
              {receiptModal.loading ? (
                <Loader2 className="h-6 w-6 animate-spin text-[#138A72]" />
              ) : receiptModal.url ? (
                <img
                  src={receiptModal.url}
                  alt="Patient Payment Receipt"
                  className="max-h-80 w-auto rounded-lg object-contain"
                />
              ) : (
                <p className="text-xs text-[#6B8794]">
                  Unable to load receipt image.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="rounded-xl border border-[#DCE7EC] px-4 py-2 text-xs font-semibold text-[#0D3B55]"
              >
                Close
              </button>
              {onApprovePayment &&
                receiptModal.appt.payment_status !== "paid" && (
                  <button
                    type="button"
                    disabled={updatingId === receiptModal.appt.id}
                    onClick={() => {
                      onApprovePayment(receiptModal.appt.id);
                      setReceiptModal(null);
                    }}
                    className="rounded-xl bg-[#138A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F715D] disabled:opacity-50"
                  >
                    Mark Paid &amp; Confirm
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
