import { NextRequest, NextResponse } from "next/server";
import { listWatchlist } from "@/lib/db";
import type { AuctionItem } from "@/lib/types";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  if (str.includes(",") || str.includes('"') || str.includes(";")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      mode?: "search" | "watchlist";
      items?: AuctionItem[];
    };

    const rows: Array<Record<string, unknown>> =
      body.mode === "watchlist"
        ? listWatchlist().map((w) => ({
            Sumber: w.source,
            Judul: w.title,
            Kategori: w.category ?? "",
            Lokasi: w.location,
            "Harga Limit (IDR)": w.priceLimit,
            "Harga Awal Disimpan (IDR)": w.initialPriceLimit,
            "Uang Jaminan (IDR)": w.depositAmount ?? "",
            Penyelenggara: w.organizer,
            "Batas Lelang": w.endDate ?? "",
            Status: w.status,
            Catatan: w.notes,
            "Link Asli": w.sourceUrl,
          }))
        : (body.items ?? []).map((item) => ({
            Sumber: item.sourceName,
            Judul: item.title,
            Kategori: item.category ?? "",
            Lokasi: item.location,
            "Harga Limit (IDR)": item.priceLimit,
            "Uang Jaminan (IDR)": item.depositAmount ?? "",
            Penyelenggara: item.organizer,
            "Batas Lelang": item.endDate ?? "",
            "Cara Penawaran": item.biddingType ?? "",
            Status: item.status,
            "Link Asli": item.sourceUrl,
          }));

    if (rows.length === 0) {
      return NextResponse.json({ error: "Tidak ada data untuk diekspor." }, { status: 400 });
    }

    const headers = Object.keys(rows[0]);
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(",")),
    ];

    // UTF-8 BOM so Microsoft Excel opens Indonesian characters & currency cleanly
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    const filename =
      body.mode === "watchlist"
        ? `sedut-watchlist-${stamp}.csv`
        : `sedut-lelang-${stamp}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal mengekspor CSV";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
