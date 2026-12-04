import { NextRequest, NextResponse } from "next/server";
import {
  listWatchlist,
  removeWatchlistItem,
  updateWatchlistNotes,
  upsertWatchlistItem,
} from "@/lib/db";
import type { AuctionItem } from "@/lib/types";

export async function GET() {
  try {
    const items = listWatchlist();
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membaca watchlist";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { item?: AuctionItem; notes?: string };
    if (!body.item || !body.item.uid || !body.item.sourceUrl) {
      return NextResponse.json({ error: "Payload item tidak valid." }, { status: 400 });
    }
    const saved = upsertWatchlistItem(body.item, body.notes ?? "");
    return NextResponse.json({ item: saved }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menyimpan ke watchlist";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as { uid?: string; notes?: string };
    if (!body.uid) {
      return NextResponse.json({ error: "Parameter uid wajib diisi." }, { status: 400 });
    }
    const ok = updateWatchlistNotes(body.uid, body.notes ?? "");
    if (!ok) {
      return NextResponse.json({ error: "Item watchlist tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal memperbarui catatan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const uid = request.nextUrl.searchParams.get("uid");
  if (!uid) {
    return NextResponse.json({ error: "Parameter uid wajib diisi." }, { status: 400 });
  }
  const ok = removeWatchlistItem(uid);
  if (!ok) {
    return NextResponse.json({ error: "Item watchlist tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
