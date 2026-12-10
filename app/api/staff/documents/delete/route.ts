import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { requireUserProfile } from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";

export async function POST(request: Request) {
  try {
    const { profile } = await requireUserProfile();
    const isStaff =
      ["secretary", "doctor", "super_admin"].includes(profile.role) ||
      hasSuperAdminAccess(profile);

    if (!isStaff) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as { attachmentId?: string };
    const attachmentId = body.attachmentId?.trim();
    if (!attachmentId) {
      return NextResponse.json(
        { error: "attachmentId is required." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Server missing Supabase service role configuration." },
        { status: 500 }
      );
    }

    const admin = createSupabaseAdmin(supabaseUrl, serviceKey);

    const { data: row, error: fetchErr } = await admin
      .from("appointment_attachments")
      .select("id, file_path")
      .eq("id", attachmentId)
      .maybeSingle();

    if (fetchErr || !row) {
      return NextResponse.json(
        { error: fetchErr?.message ?? "Document not found." },
        { status: 404 }
      );
    }

    if (row.file_path) {
      await admin.storage.from("medical-attachments").remove([row.file_path]);
    }

    const { error: deleteErr } = await admin
      .from("appointment_attachments")
      .delete()
      .eq("id", row.id);

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to delete document",
      },
      { status: 500 }
    );
  }
}
