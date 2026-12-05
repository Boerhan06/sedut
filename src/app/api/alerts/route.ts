import { NextRequest, NextResponse } from "next/server";
import { listAlertSubscriptions, saveAlertSubscription } from "@/lib/db";

export async function GET() {
  try {
    const items = listAlertSubscriptions();
    return NextResponse.json({ count: items.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membaca data alert";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      whatsapp?: string;
      keywords?: string;
      city?: string;
      maxBudget?: string;
      plan?: "pro_monthly" | "business";
    };

    const name = (body.name ?? "").trim();
    const whatsapp = (body.whatsapp ?? "").replace(/[^\d+]/g, "");
    const keywords = (body.keywords ?? "").trim();

    if (!name || whatsapp.length < 9 || !keywords) {
      return NextResponse.json(
        { error: "Lengkapi nama, nomor WhatsApp aktif, dan kata kunci incaran." },
        { status: 400 }
      );
    }

    const saved = saveAlertSubscription({
      name,
      whatsapp,
      keywords,
      city: body.city,
      maxBudget: body.maxBudget,
      plan: body.plan,
    });

    return NextResponse.json({ subscription: saved }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menyimpan pendaftaran alert";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
