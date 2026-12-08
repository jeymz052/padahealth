/**
 * Shared helpers for the first-party Google OAuth flow so the OAuth redirect URI
 * uses the app's own domain (e.g. https://padahealth.ph/api/auth/google/callback)
 * instead of the generic *.supabase.co domain.
 */

export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");

  if (forwardedHost) {
    const proto = forwardedProto || (forwardedHost.includes("localhost") ? "http" : "https");
    return `${proto}://${forwardedHost}`;
  }

  return url.origin;
}

export function sanitizeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) return "/dashboard";
  const trimmed = rawNext.trim();
  // Prevent open redirects (only allow relative app paths like /dashboard)
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/dashboard";
  }
  return trimmed;
}
