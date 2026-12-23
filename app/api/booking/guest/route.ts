import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { dispatchAppointmentNotification } from "@/lib/notifications/dispatch";

export async function POST(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Server missing Supabase configuration." },
        { status: 500 }
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { error: "Invalid booking form submission." },
        { status: 400 }
      );
    }

    const getText = (key: string) => {
      const val = formData.get(key);
      return typeof val === "string" ? val.trim() : "";
    };

    const fullName = getText("fullName");
    const email = getText("email").toLowerCase();
    const mobileNumber = getText("mobileNumber");
    const consultationType = getText("consultationType");
    const method = getText("method") === "video" ? "video" : "chat";
    const scheduledAt = getText("scheduledAt");
    const isNextAvailable = getText("isNextAvailable") === "true";
    const doctorId = getText("doctorId") || null;
    const chiefComplaint = getText("chiefComplaint");
    const symptoms = getText("symptoms") || null;
    const symptomDuration = getText("symptomDuration") || null;
    const medicalHistory = getText("medicalHistory") || null;
    const requestMedCert = getText("requestMedCert") === "true";
    const baseFee = Number(getText("baseFee") || 0);
    const medCertFee = Number(getText("medCertFee") || 0);
    const paymentMethodId = getText("paymentMethodId") || null;
    const paymentMethodName = getText("paymentMethodName") || null;
    const paymentReference = getText("paymentReference") || null;

    if (!fullName || !email || !mobileNumber) {
      return NextResponse.json(
        { error: "Full name, email address, and mobile number are required." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!consultationType || !scheduledAt || !chiefComplaint) {
      return NextResponse.json(
        { error: "Consultation type, schedule, and chief complaint are required." },
        { status: 400 }
      );
    }

    const adminClient = createSupabaseAdmin(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Find existing profile by email or create a guest patient auth account
    let patientId: string | null = null;
    const { data: existingProfile } = await adminClient
      .from("profiles")
      .select("id, role")
      .eq("email", email)
      .maybeSingle();

    if (existingProfile?.id) {
      patientId = existingProfile.id;
      await adminClient
        .from("profiles")
        .update({
          full_name: fullName,
          mobile_number: mobileNumber,
        })
        .eq("id", patientId);
    } else {
      const randomPassword = `${crypto.randomUUID()}Aa1!`;
      const { data: createdAuth, error: authErr } =
        await adminClient.auth.admin.createUser({
          email,
          password: randomPassword,
          email_confirm: true,
          user_metadata: {
            role: "patient",
            full_name: fullName,
            mobile_number: mobileNumber,
            is_guest_booking: true,
          },
        });

      if (authErr || !createdAuth.user) {
        // Fallback: if user exists in auth.users without profile match, look up via listUsers
        const { data: listed } = await adminClient.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        const matched = listed?.users?.find(
          (u) => u.email?.toLowerCase() === email
        );
        if (!matched) {
          return NextResponse.json(
            {
              error:
                authErr?.message ||
                "Could not register guest contact details. Please try again.",
            },
            { status: 400 }
          );
        }
        patientId = matched.id;
      } else {
        patientId = createdAuth.user.id;
      }

      await adminClient.from("profiles").upsert(
        {
          id: patientId,
          role: "patient",
          full_name: fullName,
          email,
          mobile_number: mobileNumber,
          is_active: true,
        },
        { onConflict: "id" }
      );

      await adminClient
        .from("patient_profiles")
        .upsert({ user_id: patientId }, { onConflict: "user_id" });
    }

    // 2. Upload payment proof screenshot (if provided)
    let uploadedProofPath: string | null = null;
    const paymentProof = formData.get("paymentProof");
    if (paymentProof instanceof File && paymentProof.size > 0) {
      const safeName = paymentProof.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const proofPath = `${patientId}/payment-proofs/${Date.now()}-${safeName}`;
      const buffer = await paymentProof.arrayBuffer();
      const { error: proofErr } = await adminClient.storage
        .from("medical-attachments")
        .upload(proofPath, buffer, {
          contentType: paymentProof.type || "application/octet-stream",
          upsert: false,
        });
      if (!proofErr) {
        uploadedProofPath = proofPath;
      }
    }

    // 3. Insert appointment
    const { data: inserted, error: insertError } = await adminClient
      .from("appointments")
      .insert({
        patient_id: patientId,
        doctor_id: isNextAvailable ? null : doctorId,
        is_next_available_doctor: isNextAvailable,
        consultation_type: consultationType,
        consultation_method: method,
        scheduled_at: scheduledAt,
        status: "pending_payment",
        payment_status: "unpaid",
        payment_method_id: paymentMethodId,
        payment_method_name: paymentMethodName,
        payment_reference_number: paymentReference,
        payment_proof_url: uploadedProofPath,
        chief_complaint: chiefComplaint,
        symptoms,
        symptom_duration: symptomDuration,
        relevant_medical_history: medicalHistory,
        consultation_fee: baseFee,
        medical_certificate_requested: requestMedCert,
        medical_certificate_fee: requestMedCert ? medCertFee : 0,
      })
      .select(
        `
        id,
        appointment_number,
        patient_id,
        doctor_id,
        is_next_available_doctor,
        consultation_type,
        consultation_method,
        scheduled_at,
        status,
        chief_complaint,
        total_amount,
        payment_status,
        payment_method_name,
        payment_reference_number,
        medical_certificate_requested,
        doctor:doctor_profiles!appointments_doctor_id_fkey(
          user_id,
          specialty,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        )
      `
      )
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        {
          error:
            insertError?.message ||
            "Could not submit booking. Please try again.",
        },
        { status: 400 }
      );
    }

    // 4. Upload optional lab / medical attachments
    const attachments = formData.getAll("attachments");
    for (const item of attachments) {
      if (!(item instanceof File) || item.size === 0) continue;
      const safeName = item.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${patientId}/${inserted.id}/${Date.now()}-${safeName}`;
      const buffer = await item.arrayBuffer();
      const { error: uploadErr } = await adminClient.storage
        .from("medical-attachments")
        .upload(storagePath, buffer, {
          contentType: item.type || "application/octet-stream",
          upsert: false,
        });

      if (!uploadErr) {
        await adminClient.from("appointment_attachments").insert({
          appointment_id: inserted.id,
          uploaded_by: patientId,
          file_name: item.name,
          file_path: storagePath,
          mime_type: item.type || null,
          file_size_bytes: item.size,
        });
      }
    }

    // 5. Dispatch booking confirmation email & SMS
    dispatchAppointmentNotification({
      event: "booking_created",
      appointmentId: inserted.id,
      isGuestBooking: true,
    }).catch(() => {});

    return NextResponse.json({
      appointment: inserted,
      guestEmail: email,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Something went wrong while creating your appointment.",
      },
      { status: 500 }
    );
  }
}
