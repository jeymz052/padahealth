import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getRequestOrigin, sanitizeNextPath } from "@/lib/auth/googleOAuth";
import { GOOGLE_OAUTH_COOKIE } from "../route";

function redirectWithError(origin: string, message: string) {
  return NextResponse.redirect(
    `${origin}/auth?error=${encodeURIComponent(message)}`
  );
}

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);
  const { searchParams } = new URL(request.url);

  const oauthError = searchParams.get("error");
  if (oauthError) {
    return redirectWithError(
      origin,
      oauthError === "access_denied"
        ? "Google sign-in was cancelled."
        : `Google sign-in error: ${oauthError}`
    );
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(GOOGLE_OAUTH_COOKIE)?.value;

  let expectedState: string | null = null;
  let nextPath = "/dashboard";

  if (rawCookie) {
    try {
      const parsed = JSON.parse(rawCookie) as { state?: string; next?: string };
      expectedState = parsed.state ?? null;
      nextPath = sanitizeNextPath(parsed.next);
    } catch {
      expectedState = null;
    }
  }

  if (!code || !state || !expectedState || state !== expectedState) {
    const res = redirectWithError(
      origin,
      "Invalid or expired Google sign-in session. Please try again."
    );
    res.cookies.delete(GOOGLE_OAUTH_COOKIE);
    return res;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    const res = redirectWithError(
      origin,
      "Google Sign-In server credentials are missing."
    );
    res.cookies.delete(GOOGLE_OAUTH_COOKIE);
    return res;
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }).toString(),
    });

    const tokenData = (await tokenRes.json().catch(() => null)) as {
      id_token?: string;
      error?: string;
      error_description?: string;
    } | null;

    if (!tokenRes.ok || !tokenData?.id_token) {
      const res = redirectWithError(
        origin,
        tokenData?.error_description ||
          tokenData?.error ||
          "Could not exchange Google authorization code."
      );
      res.cookies.delete(GOOGLE_OAUTH_COOKIE);
      return res;
    }

    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: tokenData.id_token,
    });

    if (signInError) {
      const res = redirectWithError(origin, signInError.message);
      res.cookies.delete(GOOGLE_OAUTH_COOKIE);
      return res;
    }

    const res = NextResponse.redirect(`${origin}${nextPath}`);
    res.cookies.delete(GOOGLE_OAUTH_COOKIE);
    return res;
  } catch {
    const res = redirectWithError(
      origin,
      "Could not complete Google authentication. Please try again."
    );
    res.cookies.delete(GOOGLE_OAUTH_COOKIE);
    return res;
  }
}
