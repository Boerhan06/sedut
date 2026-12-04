"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatDateTimeId, formatRupiah } from "@/lib/format";
import type { AuctionItem, WatchlistEntry } from "@/lib/types";

interface WatchlistViewProps {
  items: WatchlistEntry[];
  recheckingUid: string | null;
  recheckingAll: boolean;
  onRecheck: (uid?: string) => void;
  onRemove: (uid: string) => void;
  onUpdateNotes: (uid: string, notes: string) => void;
  onInspect: (item: AuctionItem) => void;
  onExportCsv: () => void;
}

export function WatchlistView({
  items,
  recheckingUid,
  recheckingAll,
  onRecheck,
  onRemove,
  onUpdateNotes,
  onInspect,
  onExportCsv,
}: WatchlistViewProps) {
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <h3 className="text-base font-bold text-slate-900">Watchlist masih kosong</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Klik ikon bookmark pada barang lelang di katalog untuk memantau harga limit,
          menambahkan catatan survei, dan mengecek status live sewaktu-waktu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Barang Incaran ({items.length})
          </h2>
          <p className="text-xs text-slate-500">
            Tersimpan lokal di SQLite — cek ulang kapan saja untuk memantau perubahan harga atau status tayang.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={recheckingAll}
            onClick={() => onRecheck()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {recheckingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Cek Ulang Semua (Live)
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {items.map((w) => {
          const priceDiff = w.priceLimit - w.initialPriceLimit;
          const noteValue = draftNotes[w.uid] ?? w.notes;
          const isBusy = recheckingAll || recheckingUid === w.uid;

          return (
            <div
              key={w.uid}
              className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
            >
              <div className="flex flex-col gap-4 sm:flex-row">
                {/* Thumb */}
                {w.thumbnailUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={w.thumbnailUrl}
                    alt={w.title}
                    className="h-28 w-full shrink-0 rounded-lg border border-slate-200 object-cover sm:w-40"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {w.source === "lelang_go_id"
                        ? "lelang.go.id"
                        : w.source === "mandiri_lelang"
                          ? "Bank Mandiri"
                          : "Info Lelang BRI"}
                    </span>
                    <span className="font-medium text-slate-600">{w.location}</span>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500">{w.organizer}</span>
                  </div>

                  <h3
                    onClick={() =>
                      onInspect({
                        uid: w.uid,
                        source: w.source,
                        sourceName:
                          w.source === "lelang_go_id"
                            ? "lelang.go.id"
                            : w.source === "mandiri_lelang"
                              ? "Bank Mandiri"
                              : "Info Lelang BRI",
                        externalId: w.externalId,
                        title: w.title,
                        category: w.category,
                        priceLimit: w.priceLimit,
                        depositAmount: w.depositAmount,
                        location: w.location,
                        organizer: w.organizer,
                        endDate: w.endDate,
                        status: w.status,
                        thumbnailUrl: w.thumbnailUrl,
                        imageUrls: w.thumbnailUrl ? [w.thumbnailUrl] : [],
                        sourceUrl: w.sourceUrl,
                        fetchedAt: w.lastCheckedAt,
                      })
                    }
                    className="mt-1 cursor-pointer text-base font-bold text-slate-900 hover:text-teal-700"
                  >
                    {w.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-baseline gap-3">
                    <span className="tabular-nums text-lg font-bold text-slate-900">
                      {formatRupiah(w.priceLimit)}
                    </span>
                    {priceDiff !== 0 && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          priceDiff < 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {priceDiff < 0 ? (
                          <TrendingDown className="h-3.5 w-3.5" />
                        ) : (
                          <TrendingUp className="h-3.5 w-3.5" />
                        )}
                        {priceDiff < 0 ? "Turun" : "Naik"}{" "}
                        {formatRupiah(Math.abs(priceDiff))}
                      </span>
                    )}
                    {w.endDate && (
                      <span className="text-xs text-slate-500">
                        Batas: {formatDateTimeId(w.endDate)}
                      </span>
                    )}
                  </div>

                  {/* Last Check Banner */}
                  <div
                    className={`mt-2.5 flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs ${
                      w.lastCheckStatus === "price_changed"
                        ? "bg-amber-50 text-amber-900"
                        : w.lastCheckStatus === "ended_or_missing" ||
                            w.lastCheckStatus === "error"
                          ? "bg-rose-50 text-rose-800"
                          : "bg-slate-50 text-slate-600"
                    }`}
                  >
                    {w.lastCheckStatus === "ok" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="flex-1">
                      {w.lastCheckMessage || `Status: ${w.status}`}
                    </span>
                    <span className="text-[11px] opacity-75">
                      Dicek: {formatDateTimeId(w.lastCheckedAt)}
                    </span>
                  </div>

                  {/* Inline Note Editor */}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={noteValue}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [w.uid]: e.target.value }))
                      }
                      placeholder="Tambahkan catatan pribadi (target bid, hasil survei...)"
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                    />
                    {draftNotes[w.uid] !== undefined && draftNotes[w.uid] !== w.notes && (
                      <button
                        type="button"
                        onClick={() => onUpdateNotes(w.uid, draftNotes[w.uid])}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Simpan Catatan
                      </button>
                    )}
                  </div>

                  {/* Row Actions */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRecheck(w.uid)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Cek Ulang
                    </button>
                    <a
                      href={w.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      Buka Link Asli
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemove(w.uid)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
