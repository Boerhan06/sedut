"use client";

import { stripHtml } from "./format";
import { detectCableTags, getRadarPreset } from "./radar-presets";
import {
  AUCTION_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type AuctionObjectSpec,
  type RadarPresetId,
} from "./types";

const API_BASE = "https://api.lelang.go.id/api";
const FILE_CDN = "https://file.lelang.go.id/lelang";
const LEGACY_PHOTOS_CDN = "https://file.lelangdjkn.kemenkeu.go.id";

interface LelangPhoto {
  iscover?: boolean;
  file?: {
    fileName?: string;
    folder?: string;
    fileUrl?: string;
  };
}

interface LelangRow {
  id: string;
  lotLelangId: string;
  namaLotLelang: string;
  nilaiLimit: string | number;
  uangJaminan?: string | number;
  kodeLot?: string;
  tanggalBatasJaminan?: string;
  namaLokasi?: string;
  unitKerjaId?: string;
  namaUnitKerja?: string;
  tglMulaiLelang?: string;
  tglSelesaiLelang?: string;
  status?: string;
  caraPenawaran?: string;
  version?: number;
  photos?: LelangPhoto[];
  content?: {
    barangs?: Array<{
      nama?: string;
      buktiKepemilikan?: string;
      buktiKepemilikanNo?: string;
      buktiKepemilikanTgl?: string;
      alamat?: string;
      luas?: string;
      stnk?: string;
      nomorRangka?: string;
      nopol?: string;
      tahun?: string;
      warna?: string;
      jenisBarang?: { nama?: string };
      jenisObjek?: { nama?: string };
    }>;
    seller?: {
      namaPenjual?: string | null;
      namaOrganisasiPenjual?: string | null;
      nomorTelepon?: string | null;
      alamat?: string | null;
      namaKota?: string | null;
      namaProvinsi?: string | null;
    };
    organizer?: {
      namaUnitKerja?: string | null;
      namaBank?: string | null;
      nomorTelepon?: string | null;
      alamat?: string | null;
    };
  };
}

function buildPhotoUrl(photo: LelangPhoto, version?: number): string | null {
  const f = photo?.file;
  if (!f) return null;
  if ((version === 2 || (f.folder && f.fileName)) && f.folder && f.fileName) {
    return `${FILE_CDN}/${f.folder.replace(/^\/+/, "")}/${f.fileName}`;
  }
  if (f.fileUrl) {
    if (f.fileUrl.startsWith("http")) return f.fileUrl;
    if (f.fileUrl.includes("/lelang-foto-full")) {
      return `${LEGACY_PHOTOS_CDN}/lelang-foto-thumb/400${f.fileUrl.split("/lelang-foto-full")[1]}`;
    }
    return `${FILE_CDN}${f.fileUrl.replace(/^\/uploads/, "")}`;
  }
  return null;
}

function mapLelangRow(row: LelangRow, fetchedAt: string): AuctionItem {
  const photos = Array.isArray(row.photos) ? row.photos : [];
  const sortedPhotos = [...photos].sort(
    (a, b) => Number(Boolean(b.iscover)) - Number(Boolean(a.iscover))
  );
  const imageUrls = sortedPhotos
    .map((p) => buildPhotoUrl(p, row.version))
    .filter((u): u is string => Boolean(u));

  const title = stripHtml(row.namaLotLelang);
  const lotId = row.lotLelangId || row.id;
  const unitKerjaId = row.unitKerjaId || "";
  const sourceUrl = unitKerjaId
    ? `https://lelang.go.id/kpknl/${unitKerjaId}/detail-auction/${lotId}`
    : `https://lelang.go.id/lot-lelang/katalog-lot-lelang?search=${encodeURIComponent(title.slice(0, 60))}`;

  const item: AuctionItem = {
    uid: `lelang_go_id:${lotId}`,
    source: "lelang_go_id",
    sourceName: AUCTION_SOURCES.lelang_go_id.shortName,
    externalId: lotId,
    code: row.kodeLot ?? null,
    title,
    category: "Lelang Negara",
    priceLimit: Number(row.nilaiLimit) || 0,
    depositAmount: row.uangJaminan != null ? Number(row.uangJaminan) : null,
    location: row.namaLokasi || row.namaUnitKerja || "Indonesia",
    organizer: row.namaUnitKerja || "DJKN / KPKNL",
    organizerId: unitKerjaId || null,
    startDate: row.tglMulaiLelang ?? null,
    endDate: row.tglSelesaiLelang ?? null,
    depositDeadline: row.tanggalBatasJaminan ?? null,
    biddingType: row.caraPenawaran ?? null,
    status: row.status || "TAYANG",
    thumbnailUrl: imageUrls[0] ?? null,
    imageUrls,
    sourceUrl,
    fetchedAt,
  };

  const { tags } = detectCableTags(item);
  return { ...item, matchedTags: tags };
}

async function fetchOneTerm(
  term: string,
  page: number,
  limit: number,
  minPrice?: string,
  maxPrice?: string
): Promise<{ items: AuctionItem[]; total: number }> {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  params.set("page", String(page));
  params.set("dcp", "true");
  if (term.trim()) params.set("search", term.trim());
  if (minPrice?.trim()) params.set("limitbawah", minPrice.replace(/\D/g, ""));
  if (maxPrice?.trim()) params.set("limitatas", maxPrice.replace(/\D/g, ""));

  const res = await fetch(
    `${API_BASE}/v1/landing-page/katalog-lot-lelang?${params.toString()}`,
    { headers: { Accept: "application/json" } }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { data?: LelangRow[]; totalItem?: number };
  const fetchedAt = new Date().toISOString();
  const rows = Array.isArray(json.data) ? json.data : [];
  return {
    items: rows.map((r) => mapLelangRow(r, fetchedAt)),
    total: Number(json.totalItem ?? rows.length),
  };
}

/**
 * Direct browser fallback for lelang.go.id when cloud datacenter IPs are
 * geo-throttled by DJKN. Uses official public api.lelang.go.id CORS API.
 */
export async function searchLelangGoIdClient(opts: {
  q: string;
  preset: RadarPresetId;
  city: string;
  minPrice: string;
  maxPrice: string;
  page: number;
}): Promise<{ items: AuctionItem[]; totalAvailable: number; durationMs: number }> {
  const started = Date.now();
  const manualQuery = [opts.q.trim(), opts.city.trim()].filter(Boolean).join(" ");
  const presetCfg = getRadarPreset(opts.preset);
  const terms = manualQuery
    ? [manualQuery]
    : presetCfg.lelangTerms.length > 0
      ? presetCfg.lelangTerms
      : [""];

  const dedup = new Map<string, AuctionItem>();
  let totalSum = 0;
  let okCount = 0;

  for (let i = 0; i < terms.length; i += 2) {
    const batch = terms.slice(i, i + 2);
    const settled = await Promise.allSettled(
      batch.map((t) =>
        fetchOneTerm(
          opts.city.trim() && !manualQuery ? `${t} ${opts.city.trim()}`.trim() : t,
          opts.page,
          terms.length > 1 ? 12 : 24,
          opts.minPrice,
          opts.maxPrice
        )
      )
    );
    for (const r of settled) {
      if (r.status === "fulfilled") {
        okCount++;
        totalSum += r.value.total;
        for (const item of r.value.items) {
          if (!dedup.has(item.uid)) dedup.set(item.uid, item);
        }
      }
    }
  }

  if (okCount === 0) {
    throw new Error("lelang.go.id tidak merespons dari browser");
  }

  const items = Array.from(dedup.values());
  return {
    items,
    totalAvailable: Math.max(items.length, totalSum),
    durationMs: Date.now() - started,
  };
}

export async function getLelangGoIdDetailClient(
  externalId: string
): Promise<AuctionDetail | null> {
  const res = await fetch(
    `${API_BASE}/v1/landing-page/info/${encodeURIComponent(externalId)}`,
    { headers: { Accept: "application/json" } }
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { data?: LelangRow };
  if (!json.data) return null;

  const row = json.data;
  const fetchedAt = new Date().toISOString();
  const base = mapLelangRow(row, fetchedAt);
  const barangs = row.content?.barangs ?? [];

  const objects: AuctionObjectSpec[] = barangs.map((b) => ({
    name: stripHtml(b.nama || base.title),
    ownershipProof: b.buktiKepemilikan || null,
    ownershipNumber: b.buktiKepemilikanNo || null,
    ownershipDate: b.buktiKepemilikanTgl || null,
    address: b.alamat || null,
    area: b.luas && b.luas !== "0" ? `${b.luas} m²` : null,
    year: b.tahun || null,
    color: b.warna || null,
    plateNumber: b.nopol || null,
    chassisNumber: b.nomorRangka || null,
    stnk: b.stnk || null,
    itemType: b.jenisBarang?.nama || null,
    objectCategory: b.jenisObjek?.nama || null,
  }));

  return {
    ...base,
    category: objects[0]?.itemType || base.category,
    address: objects[0]?.address || base.location,
    objects,
    seller: row.content?.seller
      ? {
          name: row.content.seller.namaPenjual,
          organization: row.content.seller.namaOrganisasiPenjual,
          phone: row.content.seller.nomorTelepon,
          address: row.content.seller.alamat,
          city: row.content.seller.namaKota,
          province: row.content.seller.namaProvinsi,
        }
      : null,
    organizerDetail: row.content?.organizer
      ? {
          name: row.content.organizer.namaUnitKerja,
          bank: row.content.organizer.namaBank,
          phone: row.content.organizer.nomorTelepon,
          address: row.content.organizer.alamat,
        }
      : null,
  };
}
