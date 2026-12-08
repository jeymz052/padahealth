import { NextResponse } from "next/server";
import { getRequestOrigin, sanitizeNextPath } from "@/lib/auth/googleOAuth";

export const GOOGLE_OAUTH_COOKIE = "pada_google_oauth";

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);
  const { searchParams } = new URL(request.url);
  const next = sanitizeNextPath(searchParams.get("next"));

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.redirect(
      `${origin}/auth?error=${encodeURIComponent(
        "Google Sign-In is not configured yet (missing GOOGLE_CLIENT_ID)."
      )}`
    );
  }

  const state = crypto.randomUUID();
  const redirectUri = `${origin}/api/auth/google/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "select_account");
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl.toString());
  response.cookies.set(
    GOOGLE_OAUTH_COOKIE,
    JSON.stringify({ state, next }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 10, // 10 minutes
    }
  );

  return response;
}
