"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";

export interface StaffDocumentAttachment {
  id: string;
  appointment_id: string;
  uploaded_by: string;
  file_name: string;
  file_path: string;
  description: string | null;
  created_at: string;
  appointment: {
    appointment_number: string;
    patient?: { full_name: string | null } | null;
  } | null;
}

export interface StaffDocumentAppointment {
  id: string;
  appointment_number: string;
  patient_id: string;
  patient: { full_name: string | null } | null;
}

export default function SecretaryDocumentsView({
  profile,
  attachments: initialAttachments,
  appointments,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  attachments: StaffDocumentAttachment[];
  appointments: StaffDocumentAppointment[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [attachments, setAttachments] = useState(initialAttachments);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedApptId, setSelectedApptId] = useState(
    appointments[0]?.id ?? ""
  );
  const [docCategory, setDocCategory] = useState("Prescription");
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteDoc, setConfirmDeleteDoc] =
    useState<StaffDocumentAttachment | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attachments.filter((a) => {
      if (selectedDate) {
        const docDay = new Date(a.created_at).toLocaleDateString("en-CA");
        if (docDay !== selectedDate) return false;
      }
      if (!q) return true;
      return [
        a.file_name,
        a.description,
        a.appointment?.appointment_number,
        a.appointment?.patient?.full_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [attachments, searchQuery, selectedDate]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const appt = appointments.find((a) => a.id === selectedApptId);
    if (!file || !appt) return;

    setUploading(true);
    setMessage(null);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${appt.patient_id}/${appt.id}/staff-${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("medical-attachments")
      .upload(filePath, file, { upsert: false });

    if (uploadError) {
      setUploading(false);
      return;
    }

    const { data: row } = await supabase
      .from("appointment_attachments")
      .insert({
        appointment_id: appt.id,
        uploaded_by: profile.id,
        file_name: file.name,
        file_path: filePath,
        mime_type: file.type || null,
        file_size_bytes: file.size,
        description: docCategory,
      })
      .select(
        `
        id,
        appointment_id,
        uploaded_by,
        file_name,
        file_path,
        description,
        created_at
      `
      )
      .single();

    setUploading(false);
    if (row) {
      setAttachments((prev) => [
        {
          ...(row as Omit<StaffDocumentAttachment, "appointment">),
          appointment: {
            appointment_number: appt.appointment_number,
            patient: appt.patient,
          },
        },
        ...prev,
      ]);
      setMessage(`${file.name} uploaded to ${appt.appointment_number}.`);
      e.target.value = "";
      router.refresh();
    }
  };

  const handleDelete = async (att: StaffDocumentAttachment) => {
    setDeletingId(att.id);
    setMessage(null);
    try {
      const res = await fetch("/api/staff/documents/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attachmentId: att.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setMessage(json.error ?? "Failed to delete document.");
        setDeletingId(null);
        return;
      }

      setAttachments((prev) => prev.filter((item) => item.id !== att.id));
      setMessage(`${att.file_name} deleted.`);
      setConfirmDeleteDoc(null);
      router.refresh();
    } catch {
      setMessage("Failed to delete document.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpen = async (path: string, downloadName?: string) => {
    const { data } = await supabase.storage
      .from("medical-attachments")
      .createSignedUrl(
        path,
        300,
        downloadName ? { download: downloadName } : undefined
      );
    if (!data?.signedUrl) return;
    if (downloadName) {
      const a = document.createElement("a");
      a.href = data.signedUrl;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
              Consultation Documents
            </h2>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              Upload, process, and review prescriptions, medical certificates,
              and lab results across appointments.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-xs">
            <CalendarDays className="h-4 w-4 text-[#138A72]" />
            <label htmlFor="doc-date-filter" className="font-semibold text-[#4C6B7A]">
              Day:
            </label>
            <input
              id="doc-date-filter"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent font-semibold text-[#0D3B55] outline-none"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                title="Clear date filter"
                className="rounded p-0.5 text-[#6B8794] hover:bg-[#F2F6F8] hover:text-[#0D3B55]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-xl border border-[#BBE5DC] bg-[#E8F8F4] px-4 py-3 text-xs font-medium text-[#116E63]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{message}</span>
          </div>
        )}

        {/* Upload Document Card */}
        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
          <h3 className="mb-3 font-bold text-[#0D3B55]">
            Upload / Process Document
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={selectedApptId}
              onChange={(e) => setSelectedApptId(e.target.value)}
              className="rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
            >
              {appointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.appointment_number} — {a.patient?.full_name ?? "Patient"}
                </option>
              ))}
            </select>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              className="rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
            >
              <option value="Prescription">Prescription</option>
              <option value="Medical Certificate">Medical Certificate</option>
              <option value="Clinical File">Lab / Clinical File</option>
            </select>
            <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#073B3A] px-4 py-2 font-semibold text-white hover:bg-[#0B5250]">
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Upload File
              <input
                type="file"
                onChange={handleUpload}
                disabled={uploading || !selectedApptId}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Documents List */}
        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-[#6B8794]">
              No documents found.
            </div>
          ) : (
            <div className="divide-y divide-[#EFF5F7]">
              {filtered.map((att) => (
                <div
                  key={att.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2F6F8] text-[#0D3B55]">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[#0D3B55]">
                          {att.file_name}
                        </p>
                        {att.description && (
                          <span className="rounded-full bg-[#E8F8F4] px-2 py-0.5 text-[10px] font-semibold text-[#116E63]">
                            {att.description}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B8794]">
                        {att.appointment?.appointment_number ?? "Appointment"} ·{" "}
                        {att.appointment?.patient?.full_name ?? "Patient"} ·{" "}
                        {new Date(att.created_at).toLocaleDateString("en-PH")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpen(att.file_path, att.file_name)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#1D9A8E] px-3 py-1.5 font-semibold text-white hover:bg-[#178177]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpen(att.file_path)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#1D9A8E]" />
                      Open
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === att.id}
                      onClick={() => setConfirmDeleteDoc(att)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50/70 px-3 py-1.5 font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                    >
                      {deletingId === att.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {confirmDeleteDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#072B2D]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE7EC] bg-white p-6 text-xs shadow-2xl">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[#0D3B55]">
                  Delete Consultation Document
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A7684]">
                  This will permanently delete the file from storage and remove
                  it from the appointment. This cannot be undone.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingId === confirmDeleteDoc.id}
                onClick={() => setConfirmDeleteDoc(null)}
                className="rounded-lg p-1 text-[#6B8794] hover:bg-[#F3F8FA] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#E2ECEE] bg-[#F8FBFD] p-3.5">
              <p className="truncate text-sm font-bold text-[#0D3B55]">
                {confirmDeleteDoc.file_name}
              </p>
              <p className="mt-0.5 text-xs text-[#5A7684]">
                {confirmDeleteDoc.appointment?.appointment_number ??
                  "Appointment"}{" "}
                &bull;{" "}
                {confirmDeleteDoc.appointment?.patient?.full_name ?? "Patient"}
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingId === confirmDeleteDoc.id}
                onClick={() => setConfirmDeleteDoc(null)}
                className="rounded-xl border border-[#DCE7EC] bg-white px-4 py-2 font-semibold text-[#4C6B7A] hover:bg-[#F4F8FA] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId === confirmDeleteDoc.id}
                onClick={() => handleDelete(confirmDeleteDoc)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-60"
              >
                {deletingId === confirmDeleteDoc.id ? (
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
