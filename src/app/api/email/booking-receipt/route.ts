import { NextRequest, NextResponse } from "next/server";
import { SendBookingReceiptSchema } from "@/lib/schema/email";
import { renderBookingClientReceipt, renderBookingDirectorAlert } from "@/lib/email/templates";
import { sendTransactionalEmail, getDeliverabilityConfig } from "@/lib/email/resend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lightweight per-IP / per-email cooldown to limit unauthenticated relay abuse
const RATE_WINDOW_MS = 1000 * 60 * 5; // 5 minutes
const MAX_PER_IP = 5;
const MAX_PER_EMAIL = 2;
const ipHits = new Map<string, number[]>();
const emailHits = new Map<string, number[]>();

function isRateLimited(store: Map<string, number[]>, key: string, max: number): boolean {
  const now = Date.now();
  const recent = (store.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= max) {
    store.set(key, recent);
    return true;
  }
  recent.push(now);
  store.set(key, recent);
  if (store.size > 1000) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SendBookingReceiptSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid booking receipt payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const {
      clientName,
      clientEmail,
      eventTitle,
      date,
      venue,
      budget,
      message,
      phone,
    } = parsed.data;

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip")?.trim() ||
      "unknown";
    const normalizedEmail = clientEmail.trim().toLowerCase();
    if (
      isRateLimited(ipHits, ip, MAX_PER_IP) ||
      isRateLimited(emailHits, normalizedEmail, MAX_PER_EMAIL)
    ) {
      return NextResponse.json(
        { error: "Too many booking receipt requests. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const origin = req.headers.get("origin") || req.nextUrl?.origin;
    const config = getDeliverabilityConfig(origin);
    // Hardcoded administrative recipient to prevent open relay abuse
    const directorTarget = process.env.BOOKING_ALERT_EMAIL || "manager@eagleburgerband.org";

    // 1. Dispatch Client Receipt
    const clientEmailData = renderBookingClientReceipt({
      clientName,
      eventTitle,
      date,
      venue,
      budget,
      message,
      appUrl: config.appUrl,
    });

    const clientDispatchPromise = sendTransactionalEmail({
      to: clientEmail,
      subject: clientEmailData.subject,
      html: clientEmailData.html,
      text: clientEmailData.text,
      templateType: "contact_thank_you",
      relatedEntityType: "contact",
      senderName: "The Eagleburger Band",
    });

    // 2. Dispatch Band Director Notification Alert
    const directorEmailData = renderBookingDirectorAlert({
      clientName,
      clientEmail,
      phone,
      eventTitle,
      date,
      venue,
      budget,
      message,
      appUrl: config.appUrl,
    });

    const directorDispatchPromise = sendTransactionalEmail({
      to: directorTarget,
      subject: directorEmailData.subject,
      html: directorEmailData.html,
      text: directorEmailData.text,
      templateType: "custom_broadcast",
      relatedEntityType: "contact",
      senderName: "Eagleburger Booking Dispatch",
    });

    // Await both dispatches concurrently
    const [clientRes, directorRes] = await Promise.all([
      clientDispatchPromise,
      directorDispatchPromise,
    ]);

    return NextResponse.json({
      success: clientRes.success || directorRes.success,
      clientReceipt: {
        success: clientRes.success,
        mocked: clientRes.mocked,
        messageId: clientRes.messageId,
        error: clientRes.error,
      },
      directorAlert: {
        success: directorRes.success,
        mocked: directorRes.mocked,
        messageId: directorRes.messageId,
        error: directorRes.error,
      },
    });
  } catch (err: unknown) {
    console.error("Booking receipt dispatch error:", err);
    return NextResponse.json({ error: "Failed to process booking receipt." }, { status: 500 });
  }
}

