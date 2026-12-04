"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  FileText,
  ImageOff,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatDateTimeId, formatRupiah } from "@/lib/format";
import type { AuctionDetail, AuctionItem } from "@/lib/types";

interface DetailDrawerProps {
  item: AuctionItem | null;
  isSaved: boolean;
  savedNotes?: string;
  onClose: () => void;
  onToggleSave: (item: AuctionItem, notes?: string) => void;
  onUpdateNotes?: (uid: string, notes: string) => void;
}

export function DetailDrawer({
  item,
  isSaved,
  savedNotes = "",
  onClose,
  onToggleSave,
  onUpdateNotes,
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
        if (!res.ok) throw new Error(json.error || "Gagal memuat detail lot");
        return json.detail as AuctionDetail;
      })
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Gagal memuat detail");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

  if (!item) return null;

  const active = detail ?? item;
  const photos = active.imageUrls.length > 0 ? active.imageUrls : item.imageUrls;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(active.sourceUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                {active.sourceName}
              </span>
              {active.code && (
                <span className="font-mono text-xs text-slate-500">
                  Kode: {active.code}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                {active.status}
              </span>
            </div>
            <h2 className="mt-1 truncate text-base font-bold text-slate-900">
              {active.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup panel detail"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Gallery */}
          <div>
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {photos[activePhoto] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photos[activePhoto]}
                  alt={active.title}
                  className="h-full w-full object-contain bg-slate-950/5"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
                  <ImageOff className="h-8 w-8" />
                  <span className="text-xs">Foto tidak tersedia</span>
                </div>
              )}
            </div>
            {photos.length > 1 && (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {photos.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setActivePhoto(idx)}
                    className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      idx === activePhoto
                        ? "border-teal-600 ring-2 ring-teal-600/20"
                        : "border-slate-200 opacity-75 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Foto ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Primary Financial Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-500">Nilai Limit</div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
                {formatRupiah(active.priceLimit)}
              </div>
              {active.priceBefore && active.priceBefore > active.priceLimit && (
                <div className="tabular-nums mt-0.5 text-xs text-slate-400 line-through">
                  Sebelum diskon: {formatRupiah(active.priceBefore)}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-500">Uang Jaminan</div>
              <div className="tabular-nums mt-1 text-xl font-bold text-teal-800">
                {active.depositAmount != null && active.depositAmount > 0
                  ? formatRupiah(active.depositAmount)
                  : "Cek di situs asli"}
              </div>
              {active.depositDeadline && (
                <div className="mt-1 text-xs text-slate-600">
                  Batas setor: {formatDateTimeId(active.depositDeadline)}
                </div>
              )}
            </div>
          </div>

          {/* Schedule & Location */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div>
                <div className="text-xs font-medium text-slate-500">Batas Akhir Penawaran</div>
                <div className="font-semibold text-slate-900">
                  {formatDateTimeId(active.endDate)}
                </div>
                {active.startDate && (
                  <div className="text-xs text-slate-500">
                    Mulai: {formatDateTimeId(active.startDate)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div>
                <div className="text-xs font-medium text-slate-500">Lokasi & Penyelenggara</div>
                <div className="font-semibold text-slate-900">{active.location}</div>
                <div className="text-xs text-slate-600">{active.organizer}</div>
              </div>
            </div>
          </div>

          {/* Live Detail Status */}
          {loading && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-800">
              <Loader2 className="h-4 w-4 animate-spin" />
              Menarik spesifikasi lengkap langsung dari {item.sourceName}...
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">Detail tambahan gagal dimuat</div>
                <div className="text-xs">{error} — Anda tetap bisa membuka tautan aslinya langsung.</div>
              </div>
            </div>
          )}

          {/* Detailed Object Specs */}
          {detail && detail.objects.length > 0 && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-teal-700" />
                Rincian Objek Lelang ({detail.objects.length})
              </h3>
              {detail.objects.map((obj, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
                >
                  <div className="font-semibold text-slate-900">{obj.name}</div>
                  <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                    {obj.itemType && (
                      <div>
                        <dt className="text-slate-500">Jenis Barang</dt>
                        <dd className="font-medium text-slate-900">{obj.itemType}</dd>
                      </div>
                    )}
                    {obj.ownershipProof && (
                      <div>
                        <dt className="text-slate-500">Bukti Kepemilikan</dt>
                        <dd className="font-medium text-slate-900">
                          {obj.ownershipProof}
                          {obj.ownershipNumber ? ` — ${obj.ownershipNumber}` : ""}
                        </dd>
                      </div>
                    )}
                    {obj.area && (
                      <div>
                        <dt className="text-slate-500">Luas</dt>
                        <dd className="font-medium text-slate-900">{obj.area}</dd>
                      </div>
                    )}
                    {obj.plateNumber && (
                      <div>
                        <dt className="text-slate-500">Nomor Polisi</dt>
                        <dd className="font-mono font-medium text-slate-900">{obj.plateNumber}</dd>
                      </div>
                    )}
                    {obj.year && (
                      <div>
                        <dt className="text-slate-500">Tahun</dt>
                        <dd className="font-medium text-slate-900">{obj.year}</dd>
                      </div>
                    )}
                    {obj.color && (
                      <div>
                        <dt className="text-slate-500">Warna</dt>
                        <dd className="font-medium text-slate-900">{obj.color}</dd>
                      </div>
                    )}
                    {obj.chassisNumber && (
                      <div>
                        <dt className="text-slate-500">Nomor Rangka</dt>
                        <dd className="font-mono font-medium text-slate-900">{obj.chassisNumber}</dd>
                      </div>
                    )}
                    {obj.stnk && (
                      <div>
                        <dt className="text-slate-500">STNK</dt>
                        <dd className="font-mono font-medium text-slate-900">{obj.stnk}</dd>
                      </div>
                    )}
                    {obj.address && (
                      <div className="sm:col-span-2">
                        <dt className="text-slate-500">Alamat Objek</dt>
                        <dd className="font-medium text-slate-900">{obj.address}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              ))}
            </section>
          )}

          {/* Extra Specs & Description */}
          {detail?.description && (
            <section className="rounded-xl border border-slate-200 p-4 text-sm">
              <h3 className="font-bold text-slate-900">Deskripsi</h3>
              <p className="mt-1.5 leading-relaxed text-slate-700">{detail.description}</p>
            </section>
          )}

          {detail?.extraSpecs && detail.extraSpecs.length > 0 && (
            <section className="rounded-xl border border-slate-200 p-4 text-sm">
              <h3 className="font-bold text-slate-900">Spesifikasi Tambahan</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {detail.extraSpecs.map((sp, i) => (
                  <span
                    key={i}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {sp.label}: {sp.value}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Organizer & Seller */}
          {detail && (detail.organizerDetail || detail.seller) && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {detail.organizerDetail && (
                <div className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                    <Building2 className="h-3.5 w-3.5 text-teal-700" />
                    Penyelenggara Lelang
                  </div>
                  <div className="mt-2 font-semibold text-slate-800">
                    {detail.organizerDetail.name || active.organizer}
                  </div>
                  {detail.organizerDetail.bank && (
                    <div className="mt-1 text-slate-600">
                      Bank: {detail.organizerDetail.bank}
                    </div>
                  )}
                  {detail.organizerDetail.phone && (
                    <div className="mt-1 flex items-center gap-1 text-slate-600">
                      <Phone className="h-3 w-3" />
                      {detail.organizerDetail.phone}
                    </div>
                  )}
                  {detail.organizerDetail.address && (
                    <div className="mt-1.5 text-slate-500">
                      {detail.organizerDetail.address}
                    </div>
                  )}
                </div>
              )}

              {detail.seller && (
                <div className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="font-bold text-slate-900">Penjual / Pemohon</div>
                  <div className="mt-2 font-semibold text-slate-800">
                    {detail.seller.organization || detail.seller.name || "—"}
                  </div>
                  {detail.seller.phone && (
                    <div className="mt-1 flex items-center gap-1 text-slate-600">
                      <Phone className="h-3 w-3" />
                      {detail.seller.phone}
                    </div>
                  )}
                  {detail.seller.address && (
                    <div className="mt-1.5 text-slate-500">
                      {[detail.seller.address, detail.seller.city, detail.seller.province]
                        .filter(Boolean)
                        .join(", ")}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Personal Notes */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="block text-xs font-bold text-slate-800">
              Catatan Pribadi (tersimpan di Watchlist lokal)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Contoh: Target bid maks Rp 180jt, survei lokasi akhir pekan..."
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            {isSaved && onUpdateNotes && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onUpdateNotes(item.uid, notes)}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Simpan Catatan
                </button>
              </div>
            )}
          </section>

          {/* Verified URL preview */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 text-xs">
            <div className="font-semibold text-teal-900">Tautan Asli Terverifikasi</div>
            <div className="mt-1 break-all font-mono text-[11px] text-teal-800">
              {active.sourceUrl}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200 bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={() => onToggleSave(active, notes)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
              isSaved
                ? "border-teal-600 bg-teal-50 text-teal-800 hover:bg-teal-100"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="h-4 w-4" />
                Di Watchlist
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" />
                Simpan Watchlist
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Salin Link
              </>
            )}
          </button>

          <a
            href={active.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-800"
          >
            Buka di {active.sourceName}
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </aside>
    </div>
  );
}
