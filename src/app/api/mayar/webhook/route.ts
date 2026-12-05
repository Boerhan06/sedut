import { NextRequest, NextResponse } from "next/server";
import { markAlertSubscriptionPaid } from "@/lib/db";

interface MayarWebhookPayload {
  event?: string;
  data?: {
    id?: string;
    transactionId?: string;
    status?: boolean | string;
    customerName?: string;
    customerEmail?: string;
    customerMobile?: string;
    amount?: number;
  };
}

/**
 * Mayar.id Webhook Receiver
 * Configure in Mayar Dashboard -> Integration -> Webhook URL:
 *   https://sedut-lelang.vercel.app/api/mayar/webhook?token=YOUR_MAYAR_WEBHOOK_TOKEN
 */
export async function POST(request: NextRequest) {
  try {
    const expectedToken = process.env.MAYAR_WEBHOOK_TOKEN?.trim();
    if (expectedToken) {
      const provided =
        request.nextUrl.searchParams.get("token") ||
        request.headers.get("x-callback-token") ||
        request.headers.get("x-mayar-token") ||
        "";
      if (provided !== expectedToken) {
        return NextResponse.json({ error: "Invalid webhook token" }, { status: 401 });
      }
    }

    const payload = (await request.json()) as MayarWebhookPayload;
    const event = payload.event ?? "";
    const data = payload.data;

    if (event === "payment.received" && data) {
      const isSuccess = data.status === true || String(data.status).toLowerCase() === "paid";
      if (isSuccess) {
        const updated = markAlertSubscriptionPaid({
          transactionId: data.transactionId || data.id || null,
          email: data.customerEmail || null,
          mobile: data.customerMobile || null,
        });
        console.info(
          `[Mayar Webhook] payment.received amount=${data.amount} email=${data.customerEmail} matched=${updated}`
        );
      }
    }

    return NextResponse.json({ received: true, event });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid webhook payload";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
