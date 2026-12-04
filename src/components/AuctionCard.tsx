"use client";

import { useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  Clock,
  ExternalLink,
  ImageOff,
  MapPin,
} from "lucide-react";
import {
  formatRelativeCountdown,
  formatRupiah,
} from "@/lib/format";
import type { AuctionItem } from "@/lib/types";

interface AuctionCardProps {
  item: AuctionItem;
  isSaved: boolean;
  onSelect: (item: AuctionItem) => void;
  onToggleSave: (item: AuctionItem) => void;
}

export function AuctionCard({
  item,
  isSaved,
  onSelect,
  onToggleSave,
}: AuctionCardProps) {
  const [imgError, setImgError] = useState(false);
  const countdown = formatRelativeCountdown(item.endDate);

  const sourceBadgeClass =
    item.source === "lelang_go_id"
      ? "bg-teal-700 text-white"
      : item.source === "mandiri_lelang"
        ? "bg-slate-900 text-amber-300"
        : "bg-blue-700 text-white";

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:border-teal-600/50 hover:shadow-md">
      {/* Thumbnail */}
      <div
        onClick={() => onSelect(item)}
        className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-slate-100"
      >
        {item.thumbnailUrl && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
            <ImageOff className="h-7 w-7" />
            <span className="text-xs">Foto tidak tersedia</span>
          </div>
        )}

        {/* Top badges */}
        <div className="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-tight shadow-sm ${sourceBadgeClass}`}
          >
            {item.sourceName}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(item);
            }}
            title={isSaved ? "Hapus dari Watchlist" : "Simpan ke Watchlist"}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow-sm transition-colors ${
              isSaved
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-white/70 bg-white/90 text-slate-700 hover:bg-white hover:text-teal-700"
            }`}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Bottom badges */}
        <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
          {item.category && (
            <span className="rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
              {item.category}
            </span>
          )}
          {item.discountPercent && item.discountPercent > 0 ? (
            <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
              -{item.discountPercent}%
            </span>
          ) : null}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              countdown.expired
                ? "text-slate-400"
                : countdown.urgent
                  ? "text-amber-700"
                  : "text-slate-600"
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {countdown.label}
          </span>
          {item.biddingType && (
            <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
              {item.biddingType.replaceAll("_", " ")}
            </span>
          )}
        </div>

        <h3
          onClick={() => onSelect(item)}
          className="line-clamp-2 min-h-[2.6rem] cursor-pointer text-[15px] font-semibold leading-snug text-slate-900 transition-colors group-hover:text-teal-700"
        >
          {item.title}
        </h3>

        {/* Price block */}
        <div className="mt-3 rounded-lg bg-slate-50 p-2.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Nilai Limit
          </div>
          <div className="flex items-baseline gap-2">
            <span className="tabular-nums text-lg font-bold text-slate-900">
              {formatRupiah(item.priceLimit)}
            </span>
          </div>
          {item.priceBefore && item.priceBefore > item.priceLimit && (
            <div className="tabular-nums text-xs text-slate-400 line-through">
              {formatRupiah(item.priceBefore)}
            </div>
          )}
          {item.depositAmount != null && item.depositAmount > 0 && (
            <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
              <span>Uang Jaminan</span>
              <span className="tabular-nums font-medium text-slate-800">
                {formatRupiah(item.depositAmount)}
              </span>
            </div>
          )}
        </div>

        {/* Location & Organizer */}
        <div className="mt-3 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{item.location}</span>
          </div>
          <div className="flex items-start gap-1.5">
            <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{item.organizer}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Lihat Detail
          </button>
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-teal-700/30 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
            title={`Buka halaman resmi di ${item.sourceName}`}
          >
            Link Asli
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
