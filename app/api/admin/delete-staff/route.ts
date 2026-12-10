import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { requireUserProfile } from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";

export async function POST(request: Request) {
  try {
    const { profile } = await requireUserProfile();
    if (!hasSuperAdminAccess(profile)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as { staffId?: string };
    const staffId = body.staffId?.trim();
    if (!staffId) {
      return NextResponse.json(
        { error: "staffId is required." },
        { status: 400 }
      );
    }

    if (staffId === profile.id) {
      return NextResponse.json(
        { error: "You cannot delete your own account." },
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

    // Ensure target is a staff member (not a patient)
    const { data: target, error: targetErr } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", staffId)
      .maybeSingle();

    if (targetErr || !target) {
      return NextResponse.json(
        { error: targetErr?.message ?? "Staff member not found." },
        { status: 404 }
      );
    }

    if (target.role === "patient") {
      return NextResponse.json(
        { error: "Cannot delete patient accounts from staff management." },
        { status: 400 }
      );
    }

    // Clear / clean up foreign-key references before deleting profile & auth user
    await Promise.all([
      admin
        .from("appointments")
        .update({ doctor_id: null })
        .eq("doctor_id", staffId),
      admin
        .from("appointments")
        .update({ assigned_by: null })
        .eq("assigned_by", staffId),
      admin
        .from("appointment_attachments")
        .update({ uploaded_by: profile.id })
        .eq("uploaded_by", staffId),
      admin.from("doctor_schedules").delete().eq("doctor_id", staffId),
      admin.from("notifications").delete().eq("recipient_id", staffId),
    ]);

    await admin.from("medical_certificates").delete().eq("doctor_id", staffId);
    await admin.from("prescriptions").delete().eq("doctor_id", staffId);
    await admin.from("consultation_records").delete().eq("doctor_id", staffId);
    await admin.from("doctor_profiles").delete().eq("user_id", staffId);

    const { error: profileDeleteErr } = await admin
      .from("profiles")
      .delete()
      .eq("id", staffId);

    if (profileDeleteErr) {
      return NextResponse.json(
        { error: profileDeleteErr.message },
        { status: 400 }
      );
    }

    const { error: authDeleteErr } = await admin.auth.admin.deleteUser(staffId);
    if (authDeleteErr) {
      return NextResponse.json(
        { error: authDeleteErr.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to delete staff account",
      },
      { status: 500 }
    );
  }
}
