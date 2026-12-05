import { NextRequest, NextResponse } from "next/server";
import { attachMayarTransaction, saveAlertSubscription } from "@/lib/db";
import { MONETIZATION_CONFIG } from "@/lib/monetization";

export const maxDuration = 20;

const MAYAR_API_BASE =
  process.env.MAYAR_SANDBOX === "true"
    ? "https://api.mayar.io/hl/v1"
    : "https://api.mayar.id/hl/v1";

function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("62")) return `0${digits.slice(2)}`;
  return digits;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      whatsapp?: string;
      keywords?: string;
      city?: string;
      maxBudget?: string;
      plan?: "pro_monthly" | "business";
    };

    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    const whatsapp = (body.whatsapp ?? "").replace(/[^\d+]/g, "");
    const keywords = (body.keywords ?? "").trim();

    if (!name || !email.includes("@") || whatsapp.length < 9 || !keywords) {
      return NextResponse.json(
        { error: "Lengkapi nama, email aktif, nomor WhatsApp, dan kata kunci incaran." },
        { status: 400 }
      );
    }

    const plan = body.plan ?? "pro_monthly";
    const amount = plan === "business" ? 499_000 : MONETIZATION_CONFIG.proPriceMonthly;

    const subscription = saveAlertSubscription({
      name,
      email,
      whatsapp,
      keywords,
      city: body.city,
      maxBudget: body.maxBudget,
      plan,
    });

    const apiKey = process.env.MAYAR_API_KEY?.trim();

    // Mode 1: Dynamic Mayar Headless API invoice (QRIS + Virtual Account + E-Wallet)
    if (apiKey) {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
        request.nextUrl.origin;
      const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const descParts = [
        `Sedut Lelang Pro (1 Bulan) — Radar: ${keywords}`,
        body.city?.trim() ? `Kota: ${body.city.trim()}` : null,
      ].filter(Boolean);

      const mayarRes = await fetch(`${MAYAR_API_BASE}/payment/create`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          amount,
          mobile: normalizeMobile(whatsapp),
          redirectURL: `${origin}/?pro=success`,
          description: descParts.join(" | ").slice(0, 240),
          expiredAt,
        }),
        signal: AbortSignal.timeout(12_000),
      });

      const mayarJson = (await mayarRes.json().catch(() => null)) as {
        statusCode?: number;
        messages?: string;
        data?: {
          id?: string;
          transactionId?: string;
          link?: string;
        };
      } | null;

      if (!mayarRes.ok || !mayarJson?.data?.link) {
        return NextResponse.json(
          {
            error:
              mayarJson?.messages ||
              `Gagal membuat link pembayaran Mayar (HTTP ${mayarRes.status}).`,
          },
          { status: 502 }
        );
      }

      const txId = mayarJson.data.transactionId || mayarJson.data.id || "";
      if (txId) {
        attachMayarTransaction(subscription.id, txId);
      }

      return NextResponse.json(
        {
          mode: "mayar_api",
          paymentUrl: mayarJson.data.link,
          transactionId: txId || null,
          subscription,
        },
        { status: 201 }
      );
    }

    // Mode 2: Static Mayar Payment Link (NEXT_PUBLIC_PRO_CHECKOUT_URL)
    const staticLink = MONETIZATION_CONFIG.proCheckoutUrl.trim();
    if (staticLink) {
      return NextResponse.json(
        {
          mode: "mayar_link",
          paymentUrl: staticLink,
          subscription,
        },
        { status: 201 }
      );
    }

    // Mode 3: Saved locally/in-memory; user completes via WhatsApp or after Mayar env vars are added
    return NextResponse.json(
      {
        mode: "manual_pending",
        paymentUrl: null,
        subscription,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses checkout Mayar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
