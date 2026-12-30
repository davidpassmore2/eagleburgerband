import { NextRequest, NextResponse } from "next/server";
import { getDeliverabilityConfig } from "@/lib/email/resend";
import { requireCaller } from "@/lib/auth/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const caller = await requireCaller(
      req,
      ["admin", "community_manager", "gig_manager"],
      "Administrator or communications manager clearance required."
    );
    if (caller instanceof NextResponse) return caller;

    const origin = req.headers.get("origin") || req.nextUrl?.origin;
    const config = getDeliverabilityConfig(origin);
    return NextResponse.json({
      configured: config.hasKey,
      mocked: config.isMockMode,
      isEmulator: config.isEmulator,
      fromEmail: config.fromEmail,
      appUrl: config.appUrl,
    });
  } catch (err: unknown) {
    console.error("GET /api/email/status error:", err);
    return NextResponse.json({ error: "Failed to check email status." }, { status: 500 });
  }
}

