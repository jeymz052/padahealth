import { NextRequest, NextResponse } from "next/server";
import { sendMetaCapiEvent } from "@/lib/meta-capi";

interface CapiRequestBody {
  eventName?: string;
  eventId?: string;
  eventSourceUrl?: string;
  customData?: Record<string, unknown>;
  userData?: {
    email?: string;
    phone?: string;
    fullName?: string;
  };
}

export async function POST(request: NextRequest) {
  let body: CapiRequestBody;
  try {
    body = (await request.json()) as CapiRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const eventName = body.eventName?.trim();
  const eventId = body.eventId?.trim();
  if (!eventName || !eventId) {
    return NextResponse.json(
      { ok: false, error: "eventName and eventId are required" },
      { status: 400 }
    );
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientIpAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    undefined;

  const clientUserAgent = request.headers.get("user-agent") || undefined;
  const fbp = request.cookies.get("_fbp")?.value;
  const fbc = request.cookies.get("_fbc")?.value;

  const result = await sendMetaCapiEvent({
    eventName,
    eventId,
    eventSourceUrl: body.eventSourceUrl,
    customData: body.customData,
    userData: {
      email: body.userData?.email,
      phone: body.userData?.phone,
      fullName: body.userData?.fullName,
      clientIpAddress,
      clientUserAgent,
      fbp,
      fbc,
    },
  });

  return NextResponse.json(result, { status: result.ok || result.skipped ? 200 : 502 });
}
