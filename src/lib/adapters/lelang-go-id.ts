import { stripHtml } from "../format";
import { AUCTION_SOURCES, type AuctionDetail, type AuctionItem, type AuctionObjectSpec, type SearchFilters } from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const API_BASE = "https://api.lelang.go.id/api";
const FILE_CDN = "https://file.lelang.go.id/lelang";
const LEGACY_PHOTOS_CDN = "https://file.lelangdjkn.kemenkeu.go.id";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json",
  Origin: "https://lelang.go.id",
  Referer: "https://lelang.go.id/",
};

interface LelangPhoto {
  iscover?: boolean;
  file?: {
    id?: string;
    fileName?: string;
    folder?: string;
    fileUrl?: string;
  };
}

interface LelangCatalogRow {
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
}

interface LelangDetailRow extends LelangCatalogRow {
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
  if (version === 2 || (f.folder && f.fileName)) {
    if (f.folder && f.fileName) {
      return `${FILE_CDN}/${f.folder.replace(/^\/+/, "")}/${f.fileName}`;
    }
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

function inferCategoryFromTitle(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("ruko") || t.includes("rukan")) return "Ruko";
  if (t.includes("rumah") || t.includes("bangunan")) return "Rumah";
  if (t.includes("tanah")) return "Tanah";
  if (t.includes("apartemen") || t.includes("rusun")) return "Apartemen";
  if (t.includes("pabrik") || t.includes("gudang")) return "Pabrik & Gudang";
  if (
    t.includes("mobil") ||
    t.includes("sedan") ||
    t.includes("innova") ||
    t.includes("avanza") ||
    t.includes("truk") ||
    t.includes("pick up") ||
    t.includes("suv") ||
    t.includes("kendaraan roda empat")
  ) {
    return "Mobil";
  }
  if (
    t.includes("motor") ||
    t.includes("sepeda motor") ||
    t.includes("roda dua") ||
    t.includes("honda vario") ||
    t.includes("yamaha")
  ) {
    return "Motor";
  }
  return "Lainnya";
}

function mapCategoryToLelangGoId(category?: string): string | null {
  if (!category || category === "Semua") return null;
  const map: Record<string, string> = {
    Tanah: "Tanah",
    Rumah: "Rumah",
    Ruko: "Ruko",
    Mobil: "Mobil",
    Motor: "Motor",
    Apartemen: "Apartemen",
    "Pabrik & Gudang": "Pabrik",
    Elektronik: "Elektronik",
  };
  return map[category] ?? category;
}

function mapRowToItem(row: LelangCatalogRow, fetchedAt: string): AuctionItem {
  const photos = Array.isArray(row.photos) ? row.photos : [];
  const sortedPhotos = [...photos].sort((a, b) => Number(Boolean(b.iscover)) - Number(Boolean(a.iscover)));
  const imageUrls = sortedPhotos
    .map((p) => buildPhotoUrl(p, row.version))
    .filter((u): u is string => Boolean(u));

  const title = stripHtml(row.namaLotLelang);
  const priceLimit = Number(row.nilaiLimit) || 0;
  const depositAmount = row.uangJaminan != null ? Number(row.uangJaminan) : null;
  const unitKerjaId = row.unitKerjaId || "";
  const lotId = row.lotLelangId || row.id;

  // Verified official lot URL structure from lelang.go.id SPA router:
  // /kpknl/:unitKerjaId/detail-auction/:lotLelangId
  const sourceUrl = unitKerjaId
    ? `https://lelang.go.id/kpknl/${unitKerjaId}/detail-auction/${lotId}`
    : `https://lelang.go.id/lot-lelang/katalog-lot-lelang?search=${encodeURIComponent(title.slice(0, 60))}`;

  return {
    uid: `lelang_go_id:${lotId}`,
    source: "lelang_go_id",
    sourceName: AUCTION_SOURCES.lelang_go_id.shortName,
    externalId: lotId,
    code: row.kodeLot ?? null,
    title,
    category: inferCategoryFromTitle(title),
    priceLimit,
    depositAmount,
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
}

export class LelangGoIdAdapter implements AuctionAdapter {
  readonly id = "lelang_go_id" as const;
  readonly name = AUCTION_SOURCES.lelang_go_id.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const params = new URLSearchParams();
    const limit = Math.min(Math.max(filters.limit ?? 24, 12), 40);
    params.set("limit", String(limit));
    params.set("page", String(filters.page ?? 1));
    params.set("dcp", "true");

    const combinedSearch = [filters.q?.trim(), filters.city?.trim()]
      .filter(Boolean)
      .join(" ");
    if (combinedSearch) {
      params.set("search", combinedSearch);
    }

    const mappedCat = mapCategoryToLelangGoId(filters.category);
    if (mappedCat) {
      params.append("namakategori", mappedCat);
    }

    if (filters.minPrice != null && filters.minPrice > 0) {
      params.set("limitbawah", String(filters.minPrice));
    }
    if (filters.maxPrice != null && filters.maxPrice > 0) {
      params.set("limitatas", String(filters.maxPrice));
    }

    const url = `${API_BASE}/v1/landing-page/katalog-lot-lelang?${params.toString()}`;
    const isVercel = Boolean(process.env.VERCEL);
    const timeoutMs = isVercel ? 5_500 : 18_000;
    const maxAttempts = isVercel ? 1 : 2;

    let res: Response | null = null;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        res = await fetch(url, {
          headers: HEADERS,
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
        });
        if (res.ok || res.status < 500) break;
      } catch (err) {
        lastErr = err;
        if (attempt + 1 < maxAttempts) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }

    if (!res) {
      throw lastErr instanceof Error ? lastErr : new Error("lelang.go.id timeout");
    }

    if (!res.ok) {
      throw new Error(`lelang.go.id HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      data?: LelangCatalogRow[];
      totalItem?: number;
    };

    const fetchedAt = new Date().toISOString();
    const rows = Array.isArray(json.data) ? json.data : [];
    const items = rows.map((row) => mapRowToItem(row, fetchedAt));

    return {
      items,
      totalAvailable: Number(json.totalItem ?? items.length),
    };
  }

  async getDetail(externalId: string): Promise<AuctionDetail | null> {
    const url = `${API_BASE}/v1/landing-page/info/${encodeURIComponent(externalId)}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`lelang.go.id detail HTTP ${res.status}`);
    }

    const json = (await res.json()) as { data?: LelangDetailRow };
    if (!json.data) return null;

    const row = json.data;
    const fetchedAt = new Date().toISOString();
    const base = mapRowToItem(row, fetchedAt);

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

    const firstCategory = objects[0]?.itemType || base.category;

    return {
      ...base,
      category: firstCategory,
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
}
