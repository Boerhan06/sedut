"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
import { formatDateTimeId, formatRupiah, formatShortRupiah } from "@/lib/format";
import { getPlaceholderForItem } from "@/lib/placeholders";
import {
  EASE_SMOOTH,
  itemReveal,
  SPRING_SNAPPY,
  staggerContainer,
} from "@/lib/motion";
import { AUCTION_SOURCES, type AuctionItem, type WatchlistEntry } from "@/lib/types";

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
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_SMOOTH }}
        className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center"
      >
        <h3 className="text-sm font-bold text-stone-900">Watchlist Kosong</h3>
        <p className="mt-1 text-xs text-stone-500">
          Simpan lot dari katalog untuk memantau harga dan status.
        </p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-stone-900">Watchlist</h2>
          <motion.span
            key={items.length}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={SPRING_SNAPPY}
            className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800"
          >
            {items.length}
          </motion.span>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </motion.button>
          <motion.button
            type="button"
            disabled={recheckingAll}
            whileHover="hover"
            whileTap={{ scale: 0.96 }}
            variants={{ hover: { scale: 1.02 } }}
            transition={SPRING_SNAPPY}
            onClick={() => onRecheck()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
          >
            {recheckingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <motion.span
                className="inline-flex"
                variants={{ hover: { rotate: 180 } }}
                transition={{ duration: 0.35, ease: EASE_SMOOTH }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </motion.span>
            )}
            Cek Semua
          </motion.button>
        </div>
      </div>

      <motion.div
        layout
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-3"
      >
        <AnimatePresence mode="popLayout">
          {items.map((w) => {
            const priceDiff = w.priceLimit - w.initialPriceLimit;
            const noteValue = draftNotes[w.uid] ?? w.notes;
            const isBusy = recheckingAll || recheckingUid === w.uid;
            const sourceShort = AUCTION_SOURCES[w.source]?.shortName ?? w.source;

            const statusLabel =
              w.lastCheckStatus === "price_changed"
                ? "Harga Berubah"
                : w.lastCheckStatus === "ended_or_missing"
                  ? "Tidak Tayang"
                  : w.lastCheckStatus === "error"
                    ? "Gagal Cek"
                    : w.status;

            return (
              <motion.div
                key={w.uid}
                layout
                variants={itemReveal}
                initial="hidden"
                animate="visible"
                exit="exit"
                whileHover={{ y: -2 }}
                transition={SPRING_SNAPPY}
                className="rounded-xl border border-stone-200 bg-white p-3 transition-colors hover:border-orange-300 hover:shadow-xs sm:p-4"
              >
                <div className="flex flex-row gap-3 sm:gap-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-[#F5EFEA] sm:h-24 sm:w-36">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={w.thumbnailUrl || getPlaceholderForItem(w).url}
                      alt={w.title}
                      className="h-full w-full object-cover"
                    />
                    {!w.thumbnailUrl && (
                      <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-stone-900/65 px-1 py-0.5 text-[9px] font-medium text-stone-100">
                        Ilustrasi
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-stone-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                        {sourceShort}
                      </span>
                      <span
                        title={w.lastCheckMessage || undefined}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                          w.lastCheckStatus === "price_changed"
                            ? "bg-amber-50 text-amber-800"
                            : w.lastCheckStatus === "ended_or_missing" ||
                                w.lastCheckStatus === "error"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {w.lastCheckStatus === "ok" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {statusLabel}
                      </span>
                      <span className="truncate text-stone-500">{w.location}</span>
                    </div>

                    <h3
                      onClick={() =>
                        onInspect({
                          uid: w.uid,
                          source: w.source,
                          sourceName: sourceShort,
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
                      className="cursor-pointer text-[14px] font-bold text-stone-900 transition-colors hover:text-orange-700 sm:text-[15px]"
                    >
                      {w.title}
                    </h3>

                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="tabular-nums text-base font-bold text-stone-900">
                        {w.priceLimit > 0 ? formatRupiah(w.priceLimit) : "Cek di Situs"}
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
                            <TrendingDown className="h-3 w-3" />
                          ) : (
                            <TrendingUp className="h-3 w-3" />
                          )}
                          {formatShortRupiah(Math.abs(priceDiff))}
                        </span>
                      )}
                      {w.endDate && (
                        <span className="text-xs text-stone-500">
                          Batas {formatDateTimeId(w.endDate)}
                        </span>
                      )}
                    </div>

                    {/* Inline Note */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({ ...prev, [w.uid]: e.target.value }))
                        }
                        placeholder="Tambah catatan..."
                        className="flex-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:outline-none"
                      />
                      <AnimatePresence>
                        {draftNotes[w.uid] !== undefined && draftNotes[w.uid] !== w.notes && (
                          <motion.button
                            type="button"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            transition={SPRING_SNAPPY}
                            onClick={() => onUpdateNotes(w.uid, draftNotes[w.uid])}
                            className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                          >
                            Simpan
                          </motion.button>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <motion.button
                        type="button"
                        disabled={isBusy}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => onRecheck(w.uid)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Cek Ulang
                      </motion.button>
                      <motion.a
                        href={w.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover="hover"
                        whileTap={{ scale: 0.96 }}
                        variants={{ hover: { scale: 1.02 } }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                      >
                        Buka Asli
                        <motion.span
                          className="inline-flex"
                          variants={{ hover: { x: 2, y: -1 } }}
                          transition={SPRING_SNAPPY}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </motion.span>
                      </motion.a>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.94 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => onRemove(w.uid)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </motion.button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
