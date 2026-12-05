"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  ExternalLink,
  MapPin,
} from "lucide-react";
import {
  formatRelativeCountdown,
  formatRupiah,
  formatShortRupiah,
} from "@/lib/format";
import { itemReveal, SPRING_SNAPPY } from "@/lib/motion";
import { getPlaceholderForItem } from "@/lib/placeholders";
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
  const isFallback = !item.thumbnailUrl || imgError;
  const placeholder = getPlaceholderForItem(item);
  const displaySrc = isFallback ? placeholder.url : item.thumbnailUrl!;

  const sourceBadgeClass =
    item.source === "lelang_go_id"
      ? "bg-orange-600 text-white"
      : item.source === "jba_alat_berat"
        ? "bg-blue-700 text-white"
        : item.source === "pln_nusantara"
          ? "bg-sky-700 text-white"
          : item.source === "koelak_lelang"
            ? "bg-amber-700 text-white"
            : item.source === "mandiri_lelang"
              ? "bg-stone-900 text-amber-300"
              : "bg-emerald-700 text-white";

  return (
    <motion.article
      layout
      variants={itemReveal}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={SPRING_SNAPPY}
      className="group flex flex-row overflow-hidden rounded-xl border border-stone-200/90 bg-white transition-colors duration-200 hover:border-orange-300 hover:shadow-md hover:shadow-orange-950/5 sm:flex-col"
    >
      {/* Thumbnail: compact square on mobile, 16:10 on sm+ */}
      <div
        onClick={() => onSelect(item)}
        className="relative w-28 shrink-0 cursor-pointer overflow-hidden bg-[#F5EFEA] sm:aspect-[16/10] sm:w-full"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={displaySrc}
          alt={item.title}
          loading="lazy"
          onError={() => {
            if (!imgError) setImgError(true);
          }}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />

        {isFallback && (
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded bg-stone-900/65 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-stone-100 backdrop-blur-xs sm:bottom-2 sm:right-2 sm:text-[10px]">
            {placeholder.label}
          </span>
        )}

        {/* Mobile compact source badge */}
        <span
          className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-tight shadow-xs sm:hidden ${sourceBadgeClass}`}
        >
          {item.sourceName}
        </span>

        {/* Desktop/Tablet top overlay badges + bookmark */}
        <div className="absolute inset-x-3 top-3 hidden items-center justify-between gap-2 sm:flex">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-tight shadow-xs ${sourceBadgeClass}`}
            >
              {item.sourceName}
            </span>
            {item.matchedTags?.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-orange-800 shadow-xs"
              >
                {tag}
              </span>
            ))}
            {item.discountPercent && item.discountPercent > 0 ? (
              <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                -{item.discountPercent}%
              </span>
            ) : null}
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(item);
            }}
            aria-label={isSaved ? "Hapus dari Watchlist" : "Simpan ke Watchlist"}
            title={isSaved ? "Hapus dari Watchlist" : "Simpan ke Watchlist"}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow-xs transition-colors ${
              isSaved
                ? "border-orange-600 bg-orange-600 text-white"
                : "border-white/80 bg-white/90 text-stone-700 hover:bg-white hover:text-orange-600"
            }`}
          >
            <motion.span
              key={isSaved ? "saved" : "unsaved"}
              initial={{ scale: 0.7, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={SPRING_SNAPPY}
            >
              {isSaved ? (
                <BookmarkCheck className="h-4 w-4" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </motion.span>
          </motion.button>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          {/* Mobile top tags + bookmark */}
          <div className="mb-1 flex items-center justify-between gap-1.5 sm:hidden">
            <div className="flex min-w-0 items-center gap-1 overflow-hidden">
              {item.matchedTags?.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-800"
                >
                  {tag}
                </span>
              ))}
              {item.discountPercent && item.discountPercent > 0 ? (
                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  -{item.discountPercent}%
                </span>
              ) : null}
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(item);
              }}
              aria-label={isSaved ? "Hapus dari Watchlist" : "Simpan ke Watchlist"}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                isSaved
                  ? "bg-orange-50 text-orange-700"
                  : "text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              }`}
            >
              <motion.span
                key={isSaved ? "m-saved" : "m-unsaved"}
                initial={{ scale: 0.75 }}
                animate={{ scale: 1 }}
                transition={SPRING_SNAPPY}
              >
                {isSaved ? (
                  <BookmarkCheck className="h-4 w-4" />
                ) : (
                  <Bookmark className="h-4 w-4" />
                )}
              </motion.span>
            </motion.button>
          </div>

          <h3
            onClick={() => onSelect(item)}
            className="line-clamp-2 cursor-pointer text-[13px] font-semibold leading-snug text-stone-900 transition-colors group-hover:text-orange-700 sm:min-h-[2.6rem] sm:text-[15px]"
          >
            {item.title}
          </h3>

          {/* Price */}
          <div className="mt-1.5 sm:mt-3">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="tabular-nums text-[15px] font-bold text-stone-900 sm:text-lg">
                {item.priceLimit > 0
                  ? formatRupiah(item.priceLimit)
                  : item.priceLabel || "Cek di Situs"}
              </span>
              {item.priceBefore && item.priceBefore > item.priceLimit && (
                <span className="tabular-nums text-[11px] text-stone-400 line-through sm:text-xs">
                  {formatShortRupiah(item.priceBefore)}
                </span>
              )}
            </div>
            {item.depositAmount != null && item.depositAmount > 0 && (
              <p className="mt-0.5 tabular-nums text-[11px] text-stone-500 sm:text-xs">
                Jaminan {formatShortRupiah(item.depositAmount)}
              </p>
            )}
          </div>
        </div>

        <div className="mt-2 sm:mt-3">
          {/* Location & Deadline */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 sm:text-xs">
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0 text-stone-400 sm:h-3.5 sm:w-3.5" />
              <span className="truncate">{item.location}</span>
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1 font-medium ${
                countdown.expired
                  ? "text-stone-400"
                  : countdown.urgent
                    ? "text-orange-700"
                    : "text-stone-600"
              }`}
            >
              <Clock className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              {countdown.label}
            </span>
          </div>

          {/* Actions */}
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-stone-100 pt-2 sm:mt-4 sm:gap-2 sm:pt-3">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={() => onSelect(item)}
              className="flex-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-stone-800 sm:px-3 sm:py-2 sm:text-xs"
            >
              Detail
            </motion.button>
            <motion.a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              whileHover="hover"
              whileTap={{ scale: 0.96 }}
              variants={{ hover: { scale: 1.02 } }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-[11px] font-semibold text-orange-800 transition-colors hover:bg-orange-100 sm:px-3 sm:py-2 sm:text-xs"
              title={`Buka di ${item.sourceName}`}
            >
              Buka Asli
              <motion.span
                className="inline-flex"
                variants={{ hover: { x: 2, y: -1 } }}
                transition={SPRING_SNAPPY}
              >
                <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </motion.span>
            </motion.a>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
