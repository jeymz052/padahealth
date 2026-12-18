"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { trackMetaEvent } from "@/lib/meta-pixel";
import {
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";

type AuthMode = "signin" | "signup";

interface AuthScreenProps {
  defaultMode?: AuthMode;
  initialError?: string | null;
  nextPath?: string;
}

export default function AuthScreen({
  defaultMode = "signin",
  initialError = null,
  nextPath = "/dashboard",
}: AuthScreenProps) {
  const supabase = createClient();

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [facebookLoading, setFacebookLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Shared / Sign In fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Sign Up Step 1 (Required)
  const [fullName, setFullName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [sex, setSex] = useState<
    "male" | "female" | "other" | "prefer_not_to_say"
  >("male");
  const [mobileNumber, setMobileNumber] = useState("");

  // Sign Up Step 2 (Optional)
  const [completeAddress, setCompleteAddress] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [existingMedicalConditions, setExistingMedicalConditions] =
    useState("");
  const [allergies, setAllergies] = useState("");
  const [currentMedications, setCurrentMedications] = useState("");

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setSignUpStep(1);
    setError(null);
    setSuccessMessage(null);
    setLoading(false);
  };

  const handleGoogleSignIn = () => {
    setError(null);
    setGoogleLoading(true);
    window.location.href = `/api/auth/google?next=${encodeURIComponent(nextPath)}`;
  };

  const handleFacebookSignIn = async () => {
    setError(null);
    setFacebookLoading(true);
    const { error: fbError } = await supabase.auth.signInWithOAuth({
      provider: "facebook",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (fbError) {
      setError(fbError.message);
      setFacebookLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      window.location.assign(nextPath);
    } catch {
      setError("Something went wrong while signing in. Please try again.");
      setLoading(false);
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !dateOfBirth || !mobileNumber.trim() || !email.trim()) {
      setError("Please fill in all required fields.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setSignUpStep(2);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            role: "patient",
            full_name: fullName.trim(),
            mobile_number: mobileNumber.trim(),
            date_of_birth: dateOfBirth,
            sex,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      if (data.session && data.user) {
        const hasOptional =
          completeAddress.trim() ||
          emergencyContactName.trim() ||
          emergencyContactPhone.trim() ||
          existingMedicalConditions.trim() ||
          allergies.trim() ||
          currentMedications.trim();

        if (hasOptional) {
          await supabase
            .from("patient_profiles")
            .update({
              complete_address: completeAddress.trim() || null,
              emergency_contact_name: emergencyContactName.trim() || null,
              emergency_contact_phone: emergencyContactPhone.trim() || null,
              existing_medical_conditions:
                existingMedicalConditions.trim() || null,
              allergies: allergies.trim() || null,
              current_medications: currentMedications.trim() || null,
            })
            .eq("user_id", data.user.id);
        }

        trackMetaEvent("CompleteRegistration", {
          userData: {
            email: email.trim(),
            phone: mobileNumber.trim(),
            fullName: fullName.trim(),
          },
        });
        window.location.assign(nextPath);
        return;
      }

      trackMetaEvent("CompleteRegistration", {
        userData: {
          email: email.trim(),
          phone: mobileNumber.trim(),
          fullName: fullName.trim(),
        },
      });
      setSuccessMessage(
        "Account created! Please check your email to verify your address before signing in."
      );
      setSignUpStep(1);
      setLoading(false);
    } catch {
      setError("Something went wrong during registration. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full bg-[#EDF3F6] lg:h-screen lg:overflow-hidden">
      {/* Full-screen background image on desktop preserving natural aspect ratio */}
      <div
        className="pointer-events-none fixed inset-0 hidden bg-cover bg-left bg-no-repeat lg:block"
        style={{
          backgroundImage:
            "url('/images/pada%20health%20sign%20in%20and%20sign%20up%20background.png')",
        }}
        aria-hidden="true"
      />

      {/* Left 62% spacer on desktop matching the exact artwork edge */}
      <div className="hidden lg:block lg:w-[62%]" />

      {/* Right 38% panel (meets artwork edge cleanly with zero gap) */}
      <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center bg-white/45 px-6 py-4 backdrop-blur-md lg:h-screen lg:min-h-0 lg:w-[38%] lg:border-l lg:border-white/40 lg:px-8 lg:py-3">
        <div className="w-full max-w-[380px] lg:max-w-none">
          {/* Centered logo above */}
          <div className="mb-3 flex flex-col items-center text-center">
            <Image
              src="/images/padahealthlogo.png"
              alt="PADA Health — Healthcare, Within Reach."
              width={140}
              height={140}
              priority
              className="mb-1.5 h-auto w-24 object-contain sm:w-28"
            />
            <p className="text-xs text-[#355362]">
              {mode === "signin"
                ? "Sign in to start your session"
                : signUpStep === 1
                  ? "Step 1 of 2 · Patient Account Details"
                  : "Step 2 of 2 · Optional Medical Info"}
            </p>
          </div>

          {/* Sign In / Sign Up Switcher */}
          <div className="mb-3 grid grid-cols-2 rounded-md bg-white/55 p-1 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                mode === "signin"
                  ? "bg-white text-[#0D3B55] shadow-xs"
                  : "text-[#3D5B69] hover:text-[#0D3B55]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                mode === "signup"
                  ? "bg-white text-[#0D3B55] shadow-xs"
                  : "text-[#3D5B69] hover:text-[#0D3B55]"
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Error & Success Banners */}
          {error && (
            <div className="mb-2.5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-2.5 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {mode === "signin" ? (
            /* ================= SIGN IN FORM ================= */
            <form onSubmit={handleSignIn} className="space-y-3">
              <input
                id="signin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <div className="relative">
                <input
                  id="signin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 pr-10 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#587482] hover:text-[#0D3B55]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#0D3B55] to-[#1D9A8E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Sign in</span>
              </button>
            </form>
          ) : signUpStep === 1 ? (
            /* ================= SIGN UP STEP 1 (REQUIRED INFO) ================= */
            <form onSubmit={handleNextStep} className="space-y-2.5">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name *"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  required
                  aria-label="Date of Birth"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full rounded-md border border-white/70 bg-white/85 px-3 py-2 text-sm text-[#0D3B55] outline-none transition focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
                <select
                  required
                  aria-label="Sex"
                  value={sex}
                  onChange={(e) =>
                    setSex(
                      e.target.value as
                        | "male"
                        | "female"
                        | "other"
                        | "prefer_not_to_say"
                    )
                  }
                  className="w-full rounded-md border border-white/70 bg-white/85 px-3 py-2 text-sm text-[#0D3B55] outline-none transition focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </div>

              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="Mobile Number * (+63 9XX XXX XXXX)"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address *"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password * (min. 6 characters)"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 pr-10 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#587482] hover:text-[#0D3B55]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#0D3B55] to-[#1D9A8E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            /* ================= SIGN UP STEP 2 (OPTIONAL INFO) ================= */
            <form onSubmit={handleSignUp} className="space-y-2.5">
              <input
                type="text"
                value={completeAddress}
                onChange={(e) => setCompleteAddress(e.target.value)}
                placeholder="Complete Address (Optional)"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Emergency Contact"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-3 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
                <input
                  type="tel"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="Emergency Phone"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-3 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
              </div>

              <input
                type="text"
                value={existingMedicalConditions}
                onChange={(e) => setExistingMedicalConditions(e.target.value)}
                placeholder="Existing Medical Conditions (Optional)"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="Allergies (Optional)"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <input
                type="text"
                value={currentMedications}
                onChange={(e) => setCurrentMedications(e.target.value)}
                placeholder="Current Medications (Optional)"
                className="w-full rounded-md border border-white/70 bg-white/85 px-3.5 py-2 text-sm text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
              />

              <label className="flex items-start gap-2 rounded-md bg-white/60 px-2.5 py-2 text-[11px] leading-snug text-[#163A4D]">
                <input
                  type="checkbox"
                  required
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#0D3B55]"
                />
                <span>
                  I agree to the{" "}
                  <Link
                    href="/terms"
                    target="_blank"
                    className="font-semibold text-[#0D3B55] underline hover:text-[#1D9A8E]"
                  >
                    Terms &amp; Conditions
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/privacy"
                    target="_blank"
                    className="font-semibold text-[#0D3B55] underline hover:text-[#1D9A8E]"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSignUpStep(1)}
                  disabled={loading}
                  className="col-span-1 flex items-center justify-center gap-1 rounded-md border border-white/70 bg-white/85 px-3 py-2.5 text-xs font-semibold text-[#0D3B55] transition hover:bg-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#0D3B55] to-[#1D9A8E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Create Account</span>
                </button>
              </div>
            </form>
          )}

          {/* Continue with Google BELOW the form */}
          <div className="my-3 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#B8CBD4]" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#4F6D7A]">
              or
            </span>
            <div className="h-px flex-1 bg-[#B8CBD4]" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || facebookLoading || loading}
              className="flex w-full items-center justify-center gap-2.5 rounded-md border border-white/70 bg-white/85 px-4 py-2 text-sm font-medium text-[#163A4D] shadow-xs transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {googleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#1D9A8E]" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={handleFacebookSignIn}
              disabled={facebookLoading || googleLoading || loading}
              className="flex w-full items-center justify-center gap-2.5 rounded-md border border-[#1877F2]/30 bg-[#1877F2] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#166FE5] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {facebookLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971h-1.514c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
                </svg>
              )}
              <span>Continue with Facebook</span>
            </button>
          </div>

          <p className="mt-3 text-center text-[11px] leading-relaxed text-[#4F6D7A]">
            By continuing, you agree to our{" "}
            <Link
              href="/terms"
              target="_blank"
              className="font-semibold text-[#0D3B55] underline hover:text-[#1D9A8E]"
            >
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-semibold text-[#0D3B55] underline hover:text-[#1D9A8E]"
            >
              Privacy Policy
            </Link>
            .
          </p>

          <p className="mt-1.5 text-center text-[11px] text-[#4F6D7A]">
            Online Consultation · Philippines · Open 24 Hours
          </p>
        </div>
      </div>
    </div>
  );
}
