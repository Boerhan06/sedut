"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatDateTimeId, formatRupiah } from "@/lib/format";
import { getLelangGoIdDetailClient } from "@/lib/client-lelang";
import { buildSurveyLeadMessage, buildWhatsAppUrl } from "@/lib/monetization";
import { getPlaceholderForItem } from "@/lib/placeholders";
import {
  backdropVariants,
  EASE_SMOOTH,
  SPRING_SNAPPY,
  TWEEN_FAST,
} from "@/lib/motion";
import type { AuctionDetail, AuctionItem } from "@/lib/types";

interface DetailDrawerProps {
  item: AuctionItem | null;
  isSaved: boolean;
  savedNotes?: string;
  onClose: () => void;
  onToggleSave: (item: AuctionItem, notes?: string) => void;
  onUpdateNotes?: (uid: string, notes: string) => void;
  onOpenPro?: (prefill: { keywords: string; city?: string }) => void;
}

function DrawerAccordion({
  title,
  icon,
  defaultOpen = false,
  bgClass = "bg-white",
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  bgClass?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  return (
    <motion.div
      layout
      transition={SPRING_SNAPPY}
      className={`overflow-hidden rounded-xl border border-stone-200 ${bgClass}`}
    >
      <motion.button
        type="button"
        layout="position"
        whileTap={{ scale: 0.99 }}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-stone-800"
      >
        <span className="inline-flex items-center gap-1.5">
          {icon}
          {title}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={SPRING_SNAPPY}
          className="inline-flex text-stone-400"
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </motion.button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0, transition: TWEEN_FAST }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.14, ease: EASE_SMOOTH } }}
            className="border-t border-stone-200/70"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function DetailDrawer({
  item,
  isSaved,
  savedNotes = "",
  onClose,
  onToggleSave,
  onUpdateNotes,
  onOpenPro,
}: DetailDrawerProps) {
  const [detail, setDetail] = useState<AuctionDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [copied, setCopied] = useState(false);
  const [notes, setNotes] = useState(savedNotes);

  useEffect(() => {
    setNotes(savedNotes);
  }, [savedNotes, item?.uid]);

  useEffect(() => {
    if (!item) {
      setDetail(null);
      setError(null);
      setActivePhoto(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setActivePhoto(0);
    setDetail(null);

    fetch(
      `/api/detail?source=${encodeURIComponent(item.source)}&id=${encodeURIComponent(item.externalId)}`
    )
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Gagal memuat detail");
        return json.detail as AuctionDetail;
      })
      .catch(async (err) => {
        if (item.source === "lelang_go_id") {
          const direct = await getLelangGoIdDetailClient(item.externalId);
          if (direct) return direct;
        }
        throw err;
      })
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Detail tidak termuat");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

  const active = detail ?? item;
  const photos =
    active && item
      ? active.imageUrls.length > 0
        ? active.imageUrls
        : item.imageUrls
      : [];

  const handleCopyLink = async () => {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.sourceUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AnimatePresence>
      {item && active && (
        <motion.div
          key="detail-drawer-root"
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
        >
          {/* Backdrop */}
          <motion.div
            variants={backdropVariants}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-stone-950/45 backdrop-blur-[2px]"
          />

          {/* Slide-over / Bottom Sheet Panel */}
          <motion.aside
            initial={{ opacity: 0, y: 36, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 28,
              scale: 0.985,
              transition: { duration: 0.2, ease: EASE_SMOOTH },
            }}
            transition={SPRING_SNAPPY}
            className="relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:h-full sm:max-h-none sm:max-w-xl sm:rounded-none"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-orange-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {active.sourceName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    {active.status}
                  </span>
                  {active.code && (
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-600">
                      {active.code}
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-base font-bold leading-snug text-stone-900">
                  {active.title}
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06, rotate: 90 }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
                onClick={onClose}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>

            {/* Content */}
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:space-y-5 sm:px-5 sm:py-5">
              {/* Gallery */}
              <div>
                <div className="relative aspect-[16/10] max-h-56 w-full overflow-hidden rounded-xl border border-stone-200 bg-[#F5EFEA] sm:max-h-none">
                  <AnimatePresence mode="wait">
                    {photos[activePhoto] ? (
                      <motion.img
                        key={photos[activePhoto]}
                        src={photos[activePhoto]}
                        alt={active.title}
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.01 }}
                        transition={TWEEN_FAST}
                        className="h-full w-full bg-stone-950/5 object-contain"
                      />
                    ) : (
                      <motion.div
                        key="placeholder-photo"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={TWEEN_FAST}
                        className="relative h-full w-full"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getPlaceholderForItem(active).url}
                          alt={active.title}
                          className="h-full w-full object-cover"
                        />
                        <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-md bg-stone-900/70 px-2 py-0.5 text-[10px] font-medium text-stone-100 backdrop-blur-xs">
                          Ilustrasi · Foto tidak tersedia di sumber
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {photos.length > 1 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                    {photos.map((url, idx) => (
                      <motion.button
                        key={url + idx}
                        type="button"
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.95 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => setActivePhoto(idx)}
                        className="relative h-12 w-18 shrink-0 overflow-hidden rounded-lg border border-stone-200"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Foto ${idx + 1}`}
                          className={`h-full w-full object-cover transition-opacity ${
                            idx === activePhoto ? "opacity-100" : "opacity-65 hover:opacity-100"
                          }`}
                        />
                        {idx === activePhoto && (
                          <motion.span
                            layoutId="active-photo-ring"
                            transition={SPRING_SNAPPY}
                            className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-inset ring-orange-600"
                          />
                        )}
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>

              {/* Core Key-Value Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 sm:p-3.5">
                  <div className="text-[11px] font-medium text-stone-500">Nilai Limit</div>
                  <div className="tabular-nums mt-0.5 text-base font-bold text-stone-900 sm:text-xl">
                    {active.priceLimit > 0
                      ? formatRupiah(active.priceLimit)
                      : active.priceLabel || "Cek di Situs"}
                  </div>
                  {active.priceBefore && active.priceBefore > active.priceLimit && (
                    <div className="tabular-nums text-[11px] text-stone-400 line-through sm:text-xs">
                      {formatRupiah(active.priceBefore)}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-orange-200/70 bg-orange-50/60 p-3 sm:p-3.5">
                  <div className="text-[11px] font-medium text-orange-900/70">Uang Jaminan</div>
                  <div className="tabular-nums mt-0.5 text-base font-bold text-orange-800 sm:text-lg">
                    {active.depositAmount != null && active.depositAmount > 0
                      ? formatRupiah(active.depositAmount)
                      : "—"}
                  </div>
                  {active.depositDeadline && (
                    <div className="mt-0.5 text-[10px] text-stone-600 sm:text-[11px]">
                      Batas {formatDateTimeId(active.depositDeadline)}
                    </div>
                  )}
                </div>
              </div>

              {/* Schedule & Location */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 p-3.5 text-xs sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                  <div>
                    <div className="text-stone-500">Batas Lelang</div>
                    <div className="mt-0.5 font-semibold text-stone-900">
                      {formatDateTimeId(active.endDate)}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                  <div>
                    <div className="text-stone-500">Lokasi</div>
                    <div className="mt-0.5 font-semibold text-stone-900">{active.location}</div>
                    <div className="text-stone-500">{active.organizer}</div>
                  </div>
                </div>
              </div>

              {/* Loading / Error */}
              <AnimatePresence mode="wait">
                {loading && (
                  <motion.div
                    key="drawer-loading"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={TWEEN_FAST}
                    className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2.5 text-xs font-medium text-orange-900"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-600" />
                    Memuat rincian live...
                  </motion.div>
                )}

                {!loading && error && (
                  <motion.div
                    key="drawer-error"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={TWEEN_FAST}
                    className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Detail tambahan gagal dimuat. Buka langsung di situs asli.</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Object Specs */}
              {detail && detail.objects.length > 0 && (
                <motion.section
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={TWEEN_FAST}
                  className="space-y-2.5"
                >
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-stone-500">
                    <FileText className="h-3.5 w-3.5 text-orange-600" />
                    Rincian Objek
                  </h3>
                  {detail.objects.map((obj, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs"
                    >
                      <div className="font-semibold text-stone-900">{obj.name}</div>
                      <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
                        {obj.itemType && (
                          <div>
                            <dt className="text-stone-500">Jenis</dt>
                            <dd className="font-medium text-stone-900">{obj.itemType}</dd>
                          </div>
                        )}
                        {obj.ownershipProof && (
                          <div>
                            <dt className="text-stone-500">Dokumen</dt>
                            <dd className="font-medium text-stone-900">
                              {obj.ownershipProof}
                              {obj.ownershipNumber ? ` · ${obj.ownershipNumber}` : ""}
                            </dd>
                          </div>
                        )}
                        {obj.area && (
                          <div>
                            <dt className="text-stone-500">Luas</dt>
                            <dd className="font-medium text-stone-900">{obj.area}</dd>
                          </div>
                        )}
                        {obj.plateNumber && (
                          <div>
                            <dt className="text-stone-500">Nopol</dt>
                            <dd className="font-mono font-medium text-stone-900">
                              {obj.plateNumber}
                            </dd>
                          </div>
                        )}
                        {obj.year && (
                          <div>
                            <dt className="text-stone-500">Tahun</dt>
                            <dd className="font-medium text-stone-900">{obj.year}</dd>
                          </div>
                        )}
                        {obj.color && (
                          <div>
                            <dt className="text-stone-500">Warna</dt>
                            <dd className="font-medium text-stone-900">{obj.color}</dd>
                          </div>
                        )}
                        {obj.chassisNumber && (
                          <div className="col-span-2">
                            <dt className="text-stone-500">No. Rangka</dt>
                            <dd className="font-mono font-medium text-stone-900">
                              {obj.chassisNumber}
                            </dd>
                          </div>
                        )}
                        {obj.address && (
                          <div className="col-span-2">
                            <dt className="text-stone-500">Alamat</dt>
                            <dd className="font-medium text-stone-900">{obj.address}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  ))}
                </motion.section>
              )}

              {/* Extra Specs */}
              {detail?.extraSpecs && detail.extraSpecs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {detail.extraSpecs.map((sp, i) => (
                    <span
                      key={i}
                      className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700"
                    >
                      {sp.label}: {sp.value}
                    </span>
                  ))}
                </div>
              )}

              {/* Controlled Motion Accordions */}
              {detail && (detail.organizerDetail || detail.seller) && (
                <DrawerAccordion
                  title="Penyelenggara & Penjual"
                  icon={<Building2 className="h-3.5 w-3.5 text-orange-600" />}
                >
                  <div className="grid grid-cols-1 gap-3 p-4 text-xs sm:grid-cols-2">
                    {detail.organizerDetail && (
                      <div className="space-y-1">
                        <div className="font-semibold text-stone-900">
                          {detail.organizerDetail.name || active.organizer}
                        </div>
                        {detail.organizerDetail.bank && (
                          <div className="text-stone-600">{detail.organizerDetail.bank}</div>
                        )}
                        {detail.organizerDetail.phone && (
                          <div className="flex items-center gap-1 text-stone-600">
                            <Phone className="h-3 w-3" />
                            {detail.organizerDetail.phone}
                          </div>
                        )}
                        {detail.organizerDetail.address && (
                          <div className="text-stone-500">{detail.organizerDetail.address}</div>
                        )}
                      </div>
                    )}

                    {detail.seller && (
                      <div className="space-y-1">
                        <div className="font-semibold text-stone-900">
                          {detail.seller.organization || detail.seller.name || "Penjual"}
                        </div>
                        {detail.seller.phone && (
                          <div className="flex items-center gap-1 text-stone-600">
                            <Phone className="h-3 w-3" />
                            {detail.seller.phone}
                          </div>
                        )}
                        {detail.seller.address && (
                          <div className="text-stone-500">
                            {[detail.seller.address, detail.seller.city]
                              .filter(Boolean)
                              .join(", ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </DrawerAccordion>
              )}

              <DrawerAccordion
                title="Catatan Pribadi"
                defaultOpen={Boolean(savedNotes)}
                bgClass="bg-stone-50"
              >
                <div className="p-3.5">
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Target bid atau catatan survei..."
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:outline-none"
                  />
                  {isSaved && onUpdateNotes && (
                    <div className="mt-2 flex justify-end">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => onUpdateNotes(item.uid, notes)}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        Simpan
                      </motion.button>
                    </div>
                  )}
                </div>
              </DrawerAccordion>

              <DrawerAccordion title="Tautan Asli">
                <div className="break-all px-4 py-2.5 font-mono text-[11px] text-orange-800">
                  {active.sourceUrl}
                </div>
              </DrawerAccordion>

              {/* Lead-gen CTA: Survei / Ongkir / Alert Serupa */}
              {(() => {
                const surveyWaUrl = buildWhatsAppUrl(buildSurveyLeadMessage(active));
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-orange-200/80 bg-[#FAF7F5] px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900">
                        Butuh survei atau ongkir?
                      </div>
                      <div className="text-[11px] text-stone-500">
                        Bantuan cek fisik & pendampingan lelang.
                      </div>
                    </div>
                    {surveyWaUrl ? (
                      <motion.a
                        href={surveyWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Tanya WA
                      </motion.a>
                    ) : (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={() =>
                          onOpenPro?.({
                            keywords: active.matchedTags?.join(", ") || active.title.slice(0, 40),
                            city: active.location,
                          })
                        }
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Alert Serupa
                      </motion.button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Sticky Footer */}
            <div className="flex items-center gap-2 border-t border-stone-200 bg-white px-4 py-3 sm:px-5 sm:py-3.5">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => onToggleSave(active, notes)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  isSaved
                    ? "border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                <motion.span
                  key={isSaved ? "d-saved" : "d-unsaved"}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={SPRING_SNAPPY}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </motion.span>
                {isSaved ? "Tersimpan" : "Simpan"}
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {copied ? (
                    <motion.span
                      key="copied"
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.7, opacity: 0 }}
                      transition={SPRING_SNAPPY}
                      className="inline-flex items-center gap-1.5 text-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      Tersalin
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.85, opacity: 0 }}
                      transition={SPRING_SNAPPY}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Copy className="h-4 w-4" />
                      Salin Link
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              <motion.a
                href={active.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                whileHover="hover"
                whileTap={{ scale: 0.96 }}
                variants={{ hover: { scale: 1.02 } }}
                transition={SPRING_SNAPPY}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-orange-700"
              >
                Buka Asli
                <motion.span
                  className="inline-flex"
                  variants={{ hover: { x: 2, y: -1 } }}
                  transition={SPRING_SNAPPY}
                >
                  <ExternalLink className="h-4 w-4" />
                </motion.span>
              </motion.a>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
