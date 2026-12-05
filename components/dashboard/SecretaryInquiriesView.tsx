"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Save,
  X,
} from "lucide-react";

export interface InquiryRow {
  id: string;
  patient_id: string | null;
  sender_name: string;
  sender_email: string | null;
  sender_phone: string | null;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  assigned_to: string | null;
  resolution_notes: string | null;
  created_at: string;
}

export default function SecretaryInquiriesView({
  profile,
  inquiries: initialInquiries,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  inquiries: InquiryRow[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [inquiries, setInquiries] = useState(initialInquiries);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<InquiryRow | null>(null);
  const [nextStatus, setNextStatus] = useState<InquiryRow["status"]>("open");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const openModal = (inq: InquiryRow) => {
    setSelected(inq);
    setNextStatus(inq.status);
    setNotes(inq.resolution_notes ?? "");
  };

  const openCount = useMemo(
    () => inquiries.filter((i) => i.status === "open").length,
    [inquiries]
  );
  const inProgressCount = useMemo(
    () => inquiries.filter((i) => i.status === "in_progress").length,
    [inquiries]
  );
  const resolvedCount = useMemo(
    () =>
      inquiries.filter((i) => ["resolved", "closed"].includes(i.status)).length,
    [inquiries]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((i) => {
      if (statusFilter !== "all" && i.status !== statusFilter) return false;
      if (!q) return true;
      return [i.sender_name, i.sender_email, i.subject, i.message]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [inquiries, statusFilter, searchQuery]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);

    const { error } = await supabase
      .from("patient_inquiries")
      .update({
        status: nextStatus,
        resolution_notes: notes.trim() || null,
        assigned_to: profile.id,
      })
      .eq("id", selected.id);

    setSaving(false);
    if (!error) {
      setInquiries((prev) =>
        prev.map((i) =>
          i.id === selected.id
            ? {
                ...i,
                status: nextStatus,
                resolution_notes: notes.trim() || null,
              }
            : i
        )
      );
      setSelected(null);
      router.refresh();
    }
  };

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Patient Inquiries
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Respond to patient questions, track follow-ups, and record
            resolutions.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PastelStatCard
            title="Open Inquiries"
            value={openCount}
            subtitle="Needs Attention"
            tone="pink"
            icon={<MessageSquare className="h-4 w-4" />}
          />
          <PastelStatCard
            title="In Progress"
            value={inProgressCount}
            subtitle="Active"
            tone="peach"
            icon={<Clock className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Resolved / Closed"
            value={resolvedCount}
            subtitle="Completed"
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#E2ECEE] pb-3">
          {["all", "open", "in_progress", "resolved", "closed"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? "bg-[#073B3A] text-white"
                  : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
              }`}
            >
              {st.replace(/_/g, " ")}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E2ECEE] bg-white px-6 py-12 text-center text-xs text-[#6B8794]">
              No patient inquiries found.
            </div>
          ) : (
            filtered.map((inq) => (
              <div
                key={inq.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#EFF5F7] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0D3B55]">
                      {inq.status.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] text-[#6B8794]">
                      {new Date(inq.created_at).toLocaleString("en-PH")}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#0D3B55]">
                    {inq.subject}
                  </h4>
                  <p className="text-xs text-[#4C6B7A]">{inq.message}</p>
                  <p className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#587482]">
                    <span className="font-semibold text-[#0D3B55]">
                      {inq.sender_name}
                    </span>
                    {inq.sender_email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {inq.sender_email}
                      </span>
                    )}
                    {inq.sender_phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {inq.sender_phone}
                      </span>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openModal(inq)}
                  className="rounded-xl bg-[#073B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B5250]"
                >
                  Update Inquiry
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-xl">
            <div className="flex items-start justify-between border-b border-[#EFF5F7] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0D3B55]">
                  {selected.subject}
                </h3>
                <p className="text-[#6B8794]">From {selected.sender_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-[#587482] hover:bg-[#EFF5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div className="rounded-xl bg-[#F8FBFD] p-3 text-[#355362]">
                {selected.message}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Status
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as InquiryRow["status"])
                  }
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 capitalize text-[#0D3B55]"
                >
                  <option value="open">open</option>
                  <option value="in_progress">in progress</option>
                  <option value="resolved">resolved</option>
                  <option value="closed">closed</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Resolution Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Document how this inquiry was addressed..."
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-[#DCE7EC] px-4 py-2 font-semibold text-[#4C6B7A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2 font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
