"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import type { DashboardProfile } from "@/lib/types/dashboard";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  Loader2,
  Save,
  Stethoscope,
  Trash2,
  UserRound,
} from "lucide-react";

export interface PatientSettingsData {
  date_of_birth: string | null;
  sex: "male" | "female" | "other" | "prefer_not_to_say" | null;
  complete_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_phone: string | null;
  existing_medical_conditions: string | null;
  allergies: string | null;
  current_medications: string | null;
}

export interface DoctorSettingsData {
  specialty: string;
  prc_license_number: string | null;
  ptr_number: string | null;
  bio: string | null;
  years_of_experience: number | null;
}

export default function ProfileSettingsView({
  profile,
  patientData = null,
  doctorData = null,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  patientData?: PatientSettingsData | null;
  doctorData?: DoctorSettingsData | null;
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  // Basic account info
  const [fullName, setFullName] = useState(profile.full_name);
  const [mobileNumber, setMobileNumber] = useState(profile.mobile_number ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Patient baseline
  const [dob, setDob] = useState(patientData?.date_of_birth ?? "");
  const [sex, setSex] = useState(patientData?.sex ?? "");
  const [address, setAddress] = useState(patientData?.complete_address ?? "");
  const [emergencyName, setEmergencyName] = useState(
    patientData?.emergency_contact_name ?? ""
  );
  const [emergencyRel, setEmergencyRel] = useState(
    patientData?.emergency_contact_relationship ?? ""
  );
  const [emergencyPhone, setEmergencyPhone] = useState(
    patientData?.emergency_contact_phone ?? ""
  );
  const [conditions, setConditions] = useState(
    patientData?.existing_medical_conditions ?? ""
  );
  const [allergies, setAllergies] = useState(patientData?.allergies ?? "");
  const [medications, setMedications] = useState(
    patientData?.current_medications ?? ""
  );

  // Doctor profile
  const [prcNumber, setPrcNumber] = useState(
    doctorData?.prc_license_number ?? ""
  );
  const [ptrNumber, setPtrNumber] = useState(doctorData?.ptr_number ?? "");
  const [yearsExp, setYearsExp] = useState(
    doctorData?.years_of_experience?.toString() ?? ""
  );
  const [bio, setBio] = useState(doctorData?.bio ?? "");

  // Password change
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setProfileFeedback({
        type: "error",
        text: "Please select an image file (JPG, PNG, or WebP).",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProfileFeedback({
        type: "error",
        text: "Profile picture must be smaller than 5 MB.",
      });
      return;
    }

    setUploadingAvatar(true);
    setProfileFeedback(null);

    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `${profile.id}/avatar-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      setUploadingAvatar(false);
      setProfileFeedback({ type: "error", text: uploadError.message });
      return;
    }

    const { data: publicData } = supabase.storage
      .from("avatars")
      .getPublicUrl(filePath);

    const nextUrl = publicData.publicUrl;
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: nextUrl })
      .eq("id", profile.id);

    setUploadingAvatar(false);
    if (updateError) {
      setProfileFeedback({ type: "error", text: updateError.message });
      return;
    }

    setAvatarUrl(nextUrl);
    setProfileFeedback({
      type: "success",
      text: "Profile picture updated.",
    });
    e.target.value = "";
    router.refresh();
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    setProfileFeedback(null);
    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("id", profile.id);

    setUploadingAvatar(false);
    if (error) {
      setProfileFeedback({ type: "error", text: error.message });
      return;
    }
    setAvatarUrl(null);
    setProfileFeedback({ type: "success", text: "Profile picture removed." });
    router.refresh();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setProfileFeedback({ type: "error", text: "Full name is required." });
      return;
    }

    setSavingProfile(true);
    setProfileFeedback(null);

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        mobile_number: mobileNumber.trim() || null,
      })
      .eq("id", profile.id);

    if (profileError) {
      setSavingProfile(false);
      setProfileFeedback({ type: "error", text: profileError.message });
      return;
    }

    if (profile.role === "patient") {
      const { error: patientError } = await supabase
        .from("patient_profiles")
        .upsert(
          {
            user_id: profile.id,
            date_of_birth: dob || null,
            sex: (sex || null) as PatientSettingsData["sex"],
            complete_address: address.trim() || null,
            emergency_contact_name: emergencyName.trim() || null,
            emergency_contact_relationship: emergencyRel.trim() || null,
            emergency_contact_phone: emergencyPhone.trim() || null,
            existing_medical_conditions: conditions.trim() || null,
            allergies: allergies.trim() || null,
            current_medications: medications.trim() || null,
          },
          { onConflict: "user_id" }
        );

      if (patientError) {
        setSavingProfile(false);
        setProfileFeedback({ type: "error", text: patientError.message });
        return;
      }
    }

    if (profile.role === "doctor") {
      const parsedExp = yearsExp.trim() ? Number.parseInt(yearsExp, 10) : null;
      const { error: doctorError } = await supabase
        .from("doctor_profiles")
        .update({
          prc_license_number: prcNumber.trim() || null,
          ptr_number: ptrNumber.trim() || null,
          years_of_experience: Number.isFinite(parsedExp) ? parsedExp : null,
          bio: bio.trim() || null,
        })
        .eq("user_id", profile.id);

      if (doctorError) {
        setSavingProfile(false);
        setProfileFeedback({ type: "error", text: doctorError.message });
        return;
      }
    }

    setSavingProfile(false);
    setProfileFeedback({
      type: "success",
      text: "Profile settings updated successfully.",
    });
    router.refresh();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: "error",
        text: "Password must be at least 8 characters long.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Passwords do not match.",
      });
      return;
    }

    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);

    if (error) {
      setPasswordFeedback({ type: "error", text: error.message });
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setPasswordFeedback({
      type: "success",
      text: "Password changed successfully.",
    });
  };

  return (
    <DashboardShell profile={profile} unreadNotifications={unreadNotifications}>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Profile Settings
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Manage your account information,{" "}
            {profile.role === "patient"
              ? "medical baseline, "
              : profile.role === "doctor"
                ? "professional credentials, "
                : ""}
            and password security.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Account & Role Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-2xl border border-[#E2ECEE] bg-white p-6 text-xs shadow-2xs lg:col-span-7"
          >
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0D3B55]">
              <UserRound className="h-4 w-4 text-[#1D9A8E]" />
              Account Information
            </h3>

            {/* Profile Picture Upload */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#F8FBFD] p-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="h-16 w-16 rounded-2xl border border-[#DCE7EC] object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0D3B55] to-[#1D9A8E] text-lg font-bold text-white">
                  {initials || "PH"}
                </div>
              )}
              <div className="space-y-1.5">
                <p className="font-bold text-[#0D3B55]">Profile Picture</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#073B3A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0B5250]">
                    {uploadingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    {avatarUrl ? "Change Photo" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      disabled={uploadingAvatar}
                      className="hidden"
                    />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={uploadingAvatar}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7EC] bg-white px-3 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#6B8794]">
                  JPG, PNG, or WebP · Max 5 MB
                </p>
              </div>
            </div>

            {profileFeedback && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 font-medium ${
                  profileFeedback.type === "success"
                    ? "border-[#BBE5DC] bg-[#E8F8F4] text-[#116E63]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {profileFeedback.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{profileFeedback.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="09XX XXX XXXX"
                  className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#0D3B55]">
                  Email Address
                </label>
                <input
                  type="email"
                  value={profile.email}
                  disabled
                  className="w-full rounded-xl border border-[#DCE7EC] bg-[#F4F8FA] px-3 py-2 text-[#6B8794]"
                />
              </div>
            </div>

            {profile.role === "patient" && (
              <div className="space-y-4 border-t border-[#EFF5F7] pt-4">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                  <HeartPulse className="h-4 w-4 text-[#1D9A8E]" />
                  Personal & Medical Baseline
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Sex
                    </label>
                    <select
                      value={sex}
                      onChange={(e) => setSex(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                    >
                      <option value="">Select sex</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Complete Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Unit, Street, Barangay, City, Province"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Emergency Contact
                    </label>
                    <input
                      type="text"
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Relationship
                    </label>
                    <input
                      type="text"
                      value={emergencyRel}
                      onChange={(e) => setEmergencyRel(e.target.value)}
                      placeholder="e.g. Spouse, Parent"
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Emergency Phone
                    </label>
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="09XX XXX XXXX"
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Existing Medical Conditions
                  </label>
                  <textarea
                    rows={2}
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    placeholder="e.g. Hypertension, Diabetes, Asthma"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Allergies
                  </label>
                  <textarea
                    rows={2}
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="e.g. Penicillin, seafood, NSAIDs"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Current Medications
                  </label>
                  <textarea
                    rows={2}
                    value={medications}
                    onChange={(e) => setMedications(e.target.value)}
                    placeholder="e.g. Losartan 50mg once daily"
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>
              </div>
            )}

            {profile.role === "doctor" && (
              <div className="space-y-4 border-t border-[#EFF5F7] pt-4">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
                  <Stethoscope className="h-4 w-4 text-[#1D9A8E]" />
                  Professional Credentials
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                  <div>
                    <label className="mb-1 block font-semibold text-[#0D3B55]">
                      Years of Experience
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={yearsExp}
                      onChange={(e) => setYearsExp(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#0D3B55]">
                    Clinical Bio
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Brief clinical background shown to patients..."
                    className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-5 py-2.5 font-semibold text-white hover:bg-[#178177] disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Profile Settings
              </button>
            </div>
          </form>

          {/* Right: Change Password Card */}
          <form
            onSubmit={handleChangePassword}
            className="h-fit space-y-4 rounded-2xl border border-[#E2ECEE] bg-white p-6 text-xs shadow-2xs lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0D3B55]">
                <KeyRound className="h-4 w-4 text-[#1D9A8E]" />
                Change Password
              </h3>
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4C6B7A] hover:text-[#0D3B55]"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Show
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] text-[#6B8794]">
              Use a strong password with at least 8 characters. If you signed in
              with Google, setting a password here also lets you log in with
              email and password.
            </p>

            {passwordFeedback && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 font-medium ${
                  passwordFeedback.type === "success"
                    ? "border-[#BBE5DC] bg-[#E8F8F4] text-[#116E63]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {passwordFeedback.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{passwordFeedback.text}</span>
              </div>
            )}

            <div>
              <label className="mb-1 block font-semibold text-[#0D3B55]">
                New Password
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
                placeholder="At least 8 characters"
                className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#0D3B55]">
                Confirm New Password
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                required
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-[#DCE7EC] px-3 py-2 text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#073B3A] px-4 py-2.5 font-semibold text-white hover:bg-[#0B5250] disabled:opacity-60"
            >
              {savingPassword ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              Update Password
            </button>
          </form>
        </div>
      </div>
    </DashboardShell>
  );
}
