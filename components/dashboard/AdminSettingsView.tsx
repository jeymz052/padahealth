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
  CreditCard,
  Loader2,
  Plus,
  Save,
  Settings,
  Trash2,
  Wallet,
  X,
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
  category?: string;
  base_fee: number;
  description: string | null;
  is_active: boolean;
}

const CATEGORY_OPTIONS = [
  { value: "specialty", label: "Specialty" },
  { value: "consultation_type", label: "Type of Consult" },
  { value: "follow_up", label: "Follow-up / Service" },
];

function toConsultationCode(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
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

  const [activeTab, setActiveTab] = useState<
    "clinic" | "consultations" | "payments"
  >("clinic");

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

  // Consultation pricing & options state
  const [types, setTypes] = useState<ConsultationTypeRow[]>(initialTypes);
  const [savingSystem, setSavingSystem] = useState(false);
  const [savingPricingCode, setSavingPricingCode] = useState<string | null>(
    null
  );
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [showAddOption, setShowAddOption] = useState(false);
  const [creatingOption, setCreatingOption] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("specialty");
  const [newTier, setNewTier] = useState<"gp" | "specialist">("specialist");
  const [newFee, setNewFee] = useState("800");
  const [newDescription, setNewDescription] = useState("");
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
        name: ct.name.trim(),
        tier: ct.tier,
        category: ct.category ?? "specialty",
        base_fee: Number(ct.base_fee) || 0,
        description: ct.description?.trim() || null,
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
      text: `Updated consultation option "${ct.name}".`,
    });
    router.refresh();
  };

  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) return;

    const baseCode = toConsultationCode(trimmedName);
    if (!baseCode) {
      setFeedback({
        type: "error",
        text: "Please enter a valid consultation or specialty name.",
      });
      return;
    }

    let candidateCode = baseCode;
    let suffix = 2;
    while (types.some((t) => t.code === candidateCode)) {
      candidateCode = `${baseCode}_${suffix}`;
      suffix += 1;
    }

    setCreatingOption(true);
    setFeedback(null);

    const payload: ConsultationTypeRow = {
      code: candidateCode,
      name: trimmedName,
      tier: newTier,
      category: newCategory,
      base_fee: Number.parseFloat(newFee) || 0,
      description: newDescription.trim() || null,
      is_active: true,
    };

    const { error } = await supabase.from("consultation_types").insert(payload);

    setCreatingOption(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setTypes((prev) => [...prev, payload]);
    setNewName("");
    setNewCategory("specialty");
    setNewTier("specialist");
    setNewFee("800");
    setNewDescription("");
    setShowAddOption(false);
    setFeedback({
      type: "success",
      text: `Added "${payload.name}" to consultation options.`,
    });
    router.refresh();
  };

  const handleDeleteType = async (ct: ConsultationTypeRow) => {
    setDeletingCode(ct.code);
    setFeedback(null);

    const { error } = await supabase
      .from("consultation_types")
      .delete()
      .eq("code", ct.code);

    setDeletingCode(null);
    if (error) {
      setFeedback({
        type: "error",
        text: `Cannot delete "${ct.name}" because it has existing appointments. Uncheck "Active" and Save to hide it instead.`,
      });
      return;
    }

    setTypes((prev) => prev.filter((item) => item.code !== ct.code));
    setFeedback({
      type: "success",
      text: `Removed "${ct.name}".`,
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

        {/* Settings Category Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#E2ECEE] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("clinic")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "clinic"
                ? "bg-[#073B3A] text-white shadow-2xs"
                : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Clinic &amp; Booking Rules
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("consultations")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "consultations"
                ? "bg-[#073B3A] text-white shadow-2xs"
                : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            Consultations &amp; Pricing ({types.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("payments")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "payments"
                ? "bg-[#073B3A] text-white shadow-2xs"
                : "border border-[#DCE7EC] bg-white text-[#4C6B7A] hover:bg-[#F4F8FA]"
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Payment Methods ({paymentMethods.length})
          </button>
        </div>

        {/* Tab 1: Clinic & Booking Settings */}
        {activeTab === "clinic" && (
          <form
            onSubmit={handleSaveSystem}
            className="max-w-2xl space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs"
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
        )}

        {/* Tab 2: Consultation Pricing & Options */}
        {activeTab === "consultations" && (
          <div className="space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                <Wallet className="h-4 w-4 text-[#1D9A8E]" />
                Consultation Options, Specialties &amp; Pricing
              </h3>
              <button
                type="button"
                onClick={() => setShowAddOption((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#1D9A8E] px-3 py-1.5 font-semibold text-white hover:bg-[#178177]"
              >
                {showAddOption ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Add Option
                  </>
                )}
              </button>
            </div>

            {showAddOption && (
              <form
                onSubmit={handleAddType}
                className="space-y-3 rounded-xl border border-[#BBE5DC] bg-[#F2FBF8] p-4"
              >
                <p className="font-bold text-[#0D3B55]">
                  Add New Specialty or Type of Consult
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-[11px] font-semibold text-[#587482]">
                      Option Name *
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      required
                      placeholder="e.g. Dermatology, Follow-up Consult"
                      className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 font-semibold text-[#0D3B55]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-[#587482]">
                      Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[#0D3B55]"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-[#587482]">
                      Tier
                    </label>
                    <select
                      value={newTier}
                      onChange={(e) =>
                        setNewTier(e.target.value as "gp" | "specialist")
                      }
                      className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[#0D3B55]"
                    >
                      <option value="gp">GP</option>
                      <option value="specialist">Specialist</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-[#587482]">
                      Fee (₱) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={newFee}
                      onChange={(e) => setNewFee(e.target.value)}
                      required
                      className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 font-bold text-[#0D3B55]"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="mb-1 block text-[11px] font-semibold text-[#587482]">
                      Description
                    </label>
                    <input
                      type="text"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Short description shown to patients during booking"
                      className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[#0D3B55]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingOption}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#073B3A] px-4 py-2 font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
                  >
                    {creatingOption ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Create Option
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {types.map((ct) => (
                <div
                  key={ct.code}
                  className="rounded-xl border border-[#E2ECEE] bg-[#F8FBFD] p-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B8794]">
                        Consultation / Specialty Name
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
                        Category
                      </label>
                      <select
                        value={ct.category ?? "specialty"}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((item) =>
                              item.code === ct.code
                                ? { ...item, category: e.target.value }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[#0D3B55]"
                      >
                        {CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#6B8794]">
                        Tier
                      </label>
                      <select
                        value={ct.tier}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((item) =>
                              item.code === ct.code
                                ? {
                                    ...item,
                                    tier: e.target.value as "gp" | "specialist",
                                  }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[#0D3B55]"
                      >
                        <option value="gp">GP</option>
                        <option value="specialist">Specialist</option>
                      </select>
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
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <input
                      type="text"
                      value={ct.description ?? ""}
                      onChange={(e) =>
                        setTypes((prev) =>
                          prev.map((item) =>
                            item.code === ct.code
                              ? { ...item, description: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Description shown to patients..."
                      className="flex-1 rounded-lg border border-[#DCE7EC] bg-white px-2.5 py-1.5 text-[#4C6B7A]"
                    />
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 font-semibold text-[#0D3B55]">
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
                      <button
                        type="button"
                        onClick={() => handleDeleteType(ct)}
                        disabled={deletingCode === ct.code}
                        title="Delete option"
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-60"
                      >
                        {deletingCode === ct.code ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Payment Methods Management */}
        {activeTab === "payments" && (
          <AdminPaymentSettings initialMethods={paymentMethods} />
        )}
      </div>
    </DashboardShell>
  );
}
