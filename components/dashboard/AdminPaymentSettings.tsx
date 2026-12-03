"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PaymentMethodLogo from "@/components/dashboard/PaymentMethodLogo";
import type { PaymentMethodOption } from "@/lib/types/dashboard";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  QrCode,
  Trash2,
  Upload,
} from "lucide-react";

export default function AdminPaymentSettings({
  initialMethods,
}: {
  initialMethods: PaymentMethodOption[];
}) {
  const supabase = createClient();

  const [methods, setMethods] = useState<PaymentMethodOption[]>(initialMethods);
  const [name, setName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [instructions, setInstructions] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uploadQrImage = async (file: File): Promise<string | null> => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `qr-${Date.now()}-${safeName}`;
    const { error: uploadErr } = await supabase.storage
      .from("payment-qr-codes")
      .upload(path, file);

    if (uploadErr) {
      throw new Error(uploadErr.message);
    }

    const { data } = supabase.storage
      .from("payment-qr-codes")
      .getPublicUrl(path);
    return data.publicUrl;
  };

  const handleAddMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      let qrUrl: string | null = null;
      if (qrFile) {
        qrUrl = await uploadQrImage(qrFile);
      }

      const { data, error: insertErr } = await supabase
        .from("payment_methods")
        .insert({
          name: name.trim(),
          account_name: accountName.trim() || null,
          account_number: accountNumber.trim() || null,
          instructions: instructions.trim() || null,
          qr_code_url: qrUrl,
          is_active: true,
          sort_order: methods.length + 1,
        })
        .select("*")
        .single();

      if (insertErr || !data) {
        setError(insertErr?.message || "Failed to add payment method.");
        setSaving(false);
        return;
      }

      setMethods((prev) => [...prev, data as PaymentMethodOption]);
      setName("");
      setAccountName("");
      setAccountNumber("");
      setInstructions("");
      setQrFile(null);
      setMessage(`Added "${data.name}" payment method.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save payment method."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReplaceQr = async (methodId: string, file: File) => {
    setBusyId(methodId);
    setError(null);
    setMessage(null);

    try {
      const qrUrl = await uploadQrImage(file);
      const { error: updateErr } = await supabase
        .from("payment_methods")
        .update({ qr_code_url: qrUrl })
        .eq("id", methodId);

      if (updateErr) {
        setError(updateErr.message);
      } else {
        setMethods((prev) =>
          prev.map((m) =>
            m.id === methodId ? { ...m, qr_code_url: qrUrl } : m
          )
        );
        setMessage("QR code updated.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload QR code."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateDetails = async (method: PaymentMethodOption) => {
    setBusyId(method.id);
    setError(null);
    setMessage(null);

    const { error: updateErr } = await supabase
      .from("payment_methods")
      .update({
        account_name: method.account_name,
        account_number: method.account_number,
        instructions: method.instructions,
        is_active: method.is_active,
      })
      .eq("id", method.id);

    if (updateErr) {
      setError(updateErr.message);
    } else {
      setMessage(`Saved changes for ${method.name}.`);
    }
    setBusyId(null);
  };

  const handleDelete = async (methodId: string) => {
    setBusyId(methodId);
    setError(null);
    const { error: delErr } = await supabase
      .from("payment_methods")
      .delete()
      .eq("id", methodId);

    if (delErr) {
      setError(delErr.message);
    } else {
      setMethods((prev) => prev.filter((m) => m.id !== methodId));
      setMessage("Payment method removed.");
    }
    setBusyId(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E3ECEF] bg-white p-6 shadow-2xs">
        <h2 className="text-base font-bold text-[#0D3B55]">
          Payment Methods &amp; QR Codes
        </h2>
        <p className="mt-1 text-xs text-[#587482]">
          Configure GCash, Maya, or bank transfer accounts and upload QR codes
          shown to patients during Step 5 of booking.
        </p>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {message && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {/* Existing Payment Methods */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {methods.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-xl border border-[#DCE7EC] bg-[#FAFDFE] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <PaymentMethodLogo name={m.name} />
                  <div>
                    <span className="block text-sm font-bold text-[#0D3B55]">
                      {m.name}
                    </span>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        m.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {m.is_active ? "Active" : "Hidden"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMethods((prev) =>
                        prev.map((item) =>
                          item.id === m.id
                            ? { ...item, is_active: !item.is_active }
                            : item
                        )
                      )
                    }
                    className="rounded-lg border border-[#CBDCE3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D3B55] hover:bg-[#F3F8FA]"
                  >
                    {m.is_active ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleDelete(m.id)}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                    aria-label={`Delete ${m.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="flex flex-col items-center sm:col-span-5">
                  {m.qr_code_url ? (
                    <img
                      src={m.qr_code_url}
                      alt={`${m.name} QR`}
                      className="h-32 w-32 rounded-xl border border-[#DCE7EC] bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-32 w-32 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBDCE3] bg-white text-[11px] text-[#6B8794]">
                      <QrCode className="mb-1 h-6 w-6 text-[#138A72]" />
                      <span>No QR yet</span>
                    </div>
                  )}

                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#138A72]/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#138A72] hover:bg-[#E6F7EE]">
                    <Upload className="h-3 w-3" />
                    <span>{m.qr_code_url ? "Replace QR" : "Upload QR"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleReplaceQr(m.id, f);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-2.5 sm:col-span-7">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#4F6D7A]">
                      Account Name
                    </label>
                    <input
                      type="text"
                      value={m.account_name ?? ""}
                      onChange={(e) =>
                        setMethods((prev) =>
                          prev.map((item) =>
                            item.id === m.id
                              ? { ...item, account_name: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="e.g. PADA Health Clinic"
                      className="w-full rounded-lg border border-[#C6D8E1] bg-white px-3 py-1.5 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#4F6D7A]">
                      Account / Mobile Number
                    </label>
                    <input
                      type="text"
                      value={m.account_number ?? ""}
                      onChange={(e) =>
                        setMethods((prev) =>
                          prev.map((item) =>
                            item.id === m.id
                              ? { ...item, account_number: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="e.g. 0917 123 4567"
                      className="w-full rounded-lg border border-[#C6D8E1] bg-white px-3 py-1.5 font-mono text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#4F6D7A]">
                      Payment Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={m.instructions ?? ""}
                      onChange={(e) =>
                        setMethods((prev) =>
                          prev.map((item) =>
                            item.id === m.id
                              ? { ...item, instructions: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Instructions shown to patients"
                      className="w-full rounded-lg border border-[#C6D8E1] bg-white px-3 py-1.5 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleUpdateDetails(m)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D3B55] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    {busyId === m.id && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Save Details</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add New Payment Method */}
        <form
          onSubmit={handleAddMethod}
          className="mt-6 rounded-xl border border-dashed border-[#B8CBD4] bg-[#F8FBFD] p-4"
        >
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#0D3B55] uppercase">
            <Plus className="h-4 w-4 text-[#138A72]" />
            <span>Add Payment Method (e.g. GCash, Maya, BDO, BPI)</span>
          </h3>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Method Name * (e.g. BPI)"
              className="rounded-lg border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
            />
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Account Name"
              className="rounded-lg border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
            />
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Account / Mobile Number"
              className="rounded-lg border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72]"
            />
          </div>

          <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Instructions (optional)"
              className="rounded-lg border border-[#C6D8E1] bg-white px-3 py-2 text-xs text-[#0D3B55] outline-none focus:border-[#138A72] sm:col-span-2"
            />
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#9CC5D3] bg-white px-3 py-2 text-xs font-semibold text-[#0D3B55] hover:bg-[#EDF6FA]">
              <Upload className="h-3.5 w-3.5 text-[#138A72]" />
              <span className="truncate">
                {qrFile ? qrFile.name : "Upload QR Code"}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setQrFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#138A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F715D] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Add Payment Method</span>
          </button>
        </form>
      </div>
    </div>
  );
}
