"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import AdminPaymentSettings from "@/components/dashboard/AdminPaymentSettings";
import type {
  DashboardProfile,
  PaymentMethodOption,
} from "@/lib/types/dashboard";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  Settings,
  Wallet,
} from "lucide-react";

export interface SystemSettingsRow {
  id: number;
  clinic_name: string;
  clinic_address: string;
  operating_hours: string;
  medical_certificate_fee: number;
  booking_interval_minutes: number;
  min_booking_lead_minutes: number;
}

export interface ConsultationTypeRow {
  code: string;
  name: string;
  tier: "gp" | "specialist";
  base_fee: number;
  description: string | null;
  is_active: boolean;
}

export default function AdminSettingsView({
  profile,
  systemSettings,
  consultationTypes: initialTypes,
  paymentMethods,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  systemSettings: SystemSettingsRow | null;
  consultationTypes: ConsultationTypeRow[];
  paymentMethods: PaymentMethodOption[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  // System settings state
  const [clinicName, setClinicName] = useState(
    systemSettings?.clinic_name ?? "PADA Health"
  );
  const [clinicAddress, setClinicAddress] = useState(
    systemSettings?.clinic_address ?? ""
  );
  const [operatingHours, setOperatingHours] = useState(
    systemSettings?.operating_hours ?? "24 hours"
  );
  const [medCertFee, setMedCertFee] = useState(
    String(systemSettings?.medical_certificate_fee ?? 200)
  );
  const [intervalMins, setIntervalMins] = useState(
    String(systemSettings?.booking_interval_minutes ?? 15)
  );
  const [leadMins, setLeadMins] = useState(
    String(systemSettings?.min_booking_lead_minutes ?? 60)
  );

  // Consultation pricing state
  const [types, setTypes] = useState<ConsultationTypeRow[]>(initialTypes);
  const [savingSystem, setSavingSystem] = useState(false);
  const [savingPricingCode, setSavingPricingCode] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaveSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSystem(true);
    setFeedback(null);

    const { error } = await supabase
      .from("system_settings")
      .update({
        clinic_name: clinicName.trim(),
        clinic_address: clinicAddress.trim(),
        operating_hours: operatingHours.trim(),
        medical_certificate_fee: Number.parseFloat(medCertFee) || 0,
        booking_interval_minutes: Number.parseInt(intervalMins, 10) || 15,
        min_booking_lead_minutes: Number.parseInt(leadMins, 10) || 60,
        updated_by: profile.id,
      })
      .eq("id", 1);

    setSavingSystem(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    setFeedback({ type: "success", text: "System settings updated." });
    router.refresh();
  };

  const handleSaveType = async (ct: ConsultationTypeRow) => {
    setSavingPricingCode(ct.code);
    setFeedback(null);

    const { error } = await supabase
      .from("consultation_types")
      .update({
        name: ct.name,
        base_fee: Number(ct.base_fee) || 0,
        description: ct.description,
        is_active: ct.is_active,
      })
      .eq("code", ct.code);

    setSavingPricingCode(null);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }
    setFeedback({
      type: "success",
      text: `Updated pricing for ${ct.name}.`,
    });
    router.refresh();
  };

  return (
    <DashboardShell profile={profile} unreadNotifications={unreadNotifications}>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Consultation Pricing & System Settings
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Configure consultation fees, medical certificate fee, clinic
            operating rules, and payment methods.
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
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* System Settings */}
          <form
            onSubmit={handleSaveSystem}
            className="space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs lg:col-span-5"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
              <Settings className="h-4 w-4 text-[#1D9A8E]" />
              Clinic & Booking Settings
            </h3>

            <div>
              <label className="mb-1 block font-semibold text-[#0D3B55]">
                Clinic Name
              </label>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#0D3B55]">
                Clinic Address
              </label>
              <input
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Operating Hours
                </label>
                <input
                  type="text"
                  value={operatingHours}
                  onChange={(e) => setOperatingHours(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Med Cert Fee (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={medCertFee}
                  onChange={(e) => setMedCertFee(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Slot Interval (mins)
                </label>
                <input
                  type="number"
                  min={5}
                  value={intervalMins}
                  onChange={(e) => setIntervalMins(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Min Lead Time (mins)
                </label>
                <input
                  type="number"
                  min={0}
                  value={leadMins}
                  onChange={(e) => setLeadMins(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSystem}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D9A8E] px-4 py-2.5 font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
            >
              {savingSystem ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save System Settings
            </button>
          </form>

          {/* Consultation Pricing */}
          <div className="space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs lg:col-span-7">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
              <Wallet className="h-4 w-4 text-[#1D9A8E]" />
              Consultation Pricing
            </h3>

            <div className="space-y-3">
              {types.map((ct) => (
                <div
                  key={ct.code}
                  className="rounded-xl border border-[#E2ECEE] bg-[#F8FBFD] p-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B8794]">
                        Consultation Type
                      </label>
                      <input
                        type="text"
                        value={ct.name}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((item) =>
                              item.code === ct.code
                                ? { ...item, name: e.target.value }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 font-semibold text-[#0D3B55]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B8794]">
                        Fee (₱)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={ct.base_fee}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((item) =>
                              item.code === ct.code
                                ? {
                                    ...item,
                                    base_fee:
                                      Number.parseFloat(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 font-bold text-[#0D3B55]"
                      />
                    </div>
                    <div className="flex items-end justify-between gap-2 sm:col-span-4">
                      <label className="flex items-center gap-1.5 pb-1.5 font-semibold text-[#0D3B55]">
                        <input
                          type="checkbox"
                          checked={ct.is_active}
                          onChange={(e) =>
                            setTypes((prev) =>
                              prev.map((item) =>
                                item.code === ct.code
                                  ? { ...item, is_active: e.target.checked }
                                  : item
                              )
                            )
                          }
                          className="h-4 w-4 accent-[#1D9A8E]"
                        />
                        Active
                      </label>
                      <button
                        type="button"
                        onClick={() => handleSaveType(ct)}
                        disabled={savingPricingCode === ct.code}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#073B3A] px-3 py-1.5 font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
                      >
                        {savingPricingCode === ct.code ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Payment Methods Management */}
        <AdminPaymentSettings initialMethods={paymentMethods} />
      </div>
    </DashboardShell>
  );
}
