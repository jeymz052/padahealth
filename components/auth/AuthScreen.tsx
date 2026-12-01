"use client";

import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import {
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

type AuthMode = "signin" | "signup";

interface AuthScreenProps {
  defaultMode?: AuthMode;
  initialError?: string | null;
}

export default function AuthScreen({
  defaultMode = "signin",
  initialError = null,
}: AuthScreenProps) {
  const supabase = createClient();

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setSuccessMessage(null);
    setConfirmPassword("");
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setGoogleLoading(false);
      }
    } catch {
      setError("Unable to start Google sign-in. Please try again.");
      setGoogleLoading(false);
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

      window.location.assign("/dashboard");
    } catch {
      setError("Something went wrong while signing in. Please try again.");
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            role: "patient",
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      if (data.session) {
        window.location.assign("/dashboard");
        return;
      }

      setSuccessMessage(
        "Account created! Please check your email to verify your address before signing in."
      );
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
      <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center bg-white/45 px-6 py-4 backdrop-blur-md lg:h-screen lg:min-h-0 lg:w-[38%] lg:border-l lg:border-white/40 lg:px-8 lg:py-4">
        <div className="w-full max-w-[360px] lg:max-w-none">
          {/* Centered logo above */}
          <div className="mb-4 flex flex-col items-center text-center">
            <Image
              src="/images/padahealthlogo.png"
              alt="PADA Health — Healthcare, Within Reach."
              width={160}
              height={160}
              priority
              className="mb-2 h-auto w-28 object-contain sm:w-32"
            />
            <p className="text-sm text-[#355362]">
              {mode === "signin"
                ? "Sign in to start your session"
                : "Create your patient account"}
            </p>
          </div>

          {/* Sign In / Sign Up Switcher */}
          <div className="mb-3.5 grid grid-cols-2 rounded-md bg-white/55 p-1 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`rounded-sm py-1.5 text-sm font-semibold transition-all ${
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
              className={`rounded-sm py-1.5 text-sm font-semibold transition-all ${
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
            <div className="mb-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-3 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {mode === "signin" ? (
            /* ================= SIGN IN FORM ================= */
            <form onSubmit={handleSignIn} className="space-y-3">
              <div>
                <label htmlFor="signin-email" className="sr-only">
                  Email Address
                </label>
                <input
                  id="signin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 text-[15px] text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
              </div>

              <div className="relative">
                <label htmlFor="signin-password" className="sr-only">
                  Password
                </label>
                <input
                  id="signin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 pr-10 text-[15px] text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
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
                className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#0D3B55] to-[#1D9A8E] px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Sign in</span>
              </button>
            </form>
          ) : (
            /* ================= SIGN UP FORM (SHORT & SIMPLE) ================= */
            <form onSubmit={handleSignUp} className="space-y-3">
              <div>
                <label htmlFor="signup-email" className="sr-only">
                  Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 text-[15px] text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
              </div>

              <div className="relative">
                <label htmlFor="signup-password" className="sr-only">
                  Password
                </label>
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min. 6 characters)"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 pr-10 text-[15px] text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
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

              <div className="relative">
                <label htmlFor="signup-confirm-password" className="sr-only">
                  Confirm Password
                </label>
                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm Password"
                  className="w-full rounded-md border border-white/70 bg-white/85 px-4 py-2.5 pr-10 text-[15px] text-[#0D3B55] outline-none transition placeholder:text-[#6B8794] focus:border-[#1D9A8E] focus:bg-white focus:ring-2 focus:ring-[#1D9A8E]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#587482] hover:text-[#0D3B55]"
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#0D3B55] to-[#1D9A8E] px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Account</span>
              </button>
            </form>
          )}

          {/* Continue with Google BELOW the form */}
          <div className="my-3.5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#B8CBD4]" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#4F6D7A]">
              or
            </span>
            <div className="h-px flex-1 bg-[#B8CBD4]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="flex w-full items-center justify-center gap-2.5 rounded-md border border-white/70 bg-white/85 px-4 py-2.5 text-[15px] font-medium text-[#163A4D] shadow-xs transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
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

          <p className="mt-4 text-center text-[11px] text-[#4F6D7A]">
            Livingstone Tower, Mandaluyong, Manila · Open 24 Hours
          </p>
        </div>
      </div>
    </div>
  );
}
