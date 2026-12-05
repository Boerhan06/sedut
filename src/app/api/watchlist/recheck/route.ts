import { NextRequest, NextResponse } from "next/server";
import { getAuctionDetail } from "@/lib/adapters";
import { listWatchlist, recordWatchlistRecheck } from "@/lib/db";
import { formatRupiah } from "@/lib/format";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { uid?: string };
    const all = listWatchlist();
    const targets = body.uid ? all.filter((w) => w.uid === body.uid) : all;

    if (targets.length === 0) {
      return NextResponse.json({ items: all, checkedCount: 0 });
    }

    await Promise.all(
      targets.map(async (entry) => {
        try {
          const live = await getAuctionDetail(entry.source, entry.externalId);
          if (!live) {
            recordWatchlistRecheck(entry.uid, {
              status: "TIDAK TAYANG",
              lastCheckStatus: "ended_or_missing",
              lastCheckMessage: "Lot sudah tidak ditemukan / kemungkinan sudah selesai atau ditutup",
            });
            return;
          }

          if (live.priceLimit !== entry.priceLimit) {
            const diff = live.priceLimit - entry.priceLimit;
            const direction = diff > 0 ? "naik" : "turun";
            recordWatchlistRecheck(entry.uid, {
              priceLimit: live.priceLimit,
              status: live.status,
              endDate: live.endDate ?? null,
              lastCheckStatus: "price_changed",
              lastCheckMessage: `Harga limit ${direction} dari ${formatRupiah(entry.priceLimit)} menjadi ${formatRupiah(live.priceLimit)}`,
            });
            return;
          }

          recordWatchlistRecheck(entry.uid, {
            priceLimit: live.priceLimit,
            status: live.status,
            endDate: live.endDate ?? null,
            lastCheckStatus: "ok",
            lastCheckMessage: `Aktif (${live.status}) — harga tetap ${formatRupiah(live.priceLimit)}`,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Gagal menghubungi server sumber";
          recordWatchlistRecheck(entry.uid, {
            lastCheckStatus: "error",
            lastCheckMessage: `Gagal cek ulang: ${msg}`,
          });
        }
      })
    );

    const updated = listWatchlist();
    return NextResponse.json({ items: updated, checkedCount: targets.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal mengecek ulang watchlist";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
