import { NextResponse } from "next/server";
import { getMessengerAuthContext } from "@/lib/messenger/server";

export async function POST() {
  const { ctx, adminClient } = await getMessengerAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date().toISOString();
  const { error } = await adminClient
    .from("profiles")
    .update({ last_seen_at: now })
    .eq("id", ctx.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, last_seen_at: now });
}
