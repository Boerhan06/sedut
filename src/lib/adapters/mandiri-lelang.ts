import { stripHtml } from "../format";
import { AUCTION_SOURCES, type AuctionDetail, type AuctionItem, type SearchFilters } from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const BASE_URL = "https://lelang.bankmandiri.co.id";
const API_BASE = `${BASE_URL}/weblelang/api/public`;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json",
  Referer: `${BASE_URL}/weblelang/`,
};

interface MandiriAssetRow {
  id: number;
  uuid: string;
  code?: string;
  name: string;
  categoryName?: string | null;
  cityName?: string | null;
  provinceName?: string | null;
  priceBefore?: number | null;
  priceAfter?: number | null;
  discountPercentage?: number | null;
  primaryImageUrl?: string | null;
  specs?: Array<{ value?: string; suffix?: string }>;
  advantages?: string[];
  sellingMethods?: string[];
  auctionScheduleDate?: string | null;
  briefSummary?: string | null;
  terjualBadge?: boolean;
}

interface MandiriAssetDetail extends MandiriAssetRow {
  address?: string | null;
  emailAuctionUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  deskripsi?: string | null;
  images?: Array<{ imageUrl?: string; url?: string }>;
  kpknlName?: string | null;
  picName?: string | null;
  picPhone?: string | null;
  unitName?: string | null;
  certificateType?: string | null;
  landArea?: number | string | null;
  buildingArea?: number | string | null;
}

function mapRowToItem(row: MandiriAssetRow, fetchedAt: string): AuctionItem {
  const imageUrl = row.primaryImageUrl
    ? row.primaryImageUrl.startsWith("http")
      ? row.primaryImageUrl
      : `${BASE_URL}${row.primaryImageUrl}`
    : null;

  const priceLimit = Number(row.priceAfter ?? row.priceBefore ?? 0);
  const priceBefore = row.priceBefore && row.priceBefore > priceLimit ? Number(row.priceBefore) : null;
  const locationParts = [row.cityName, row.provinceName].filter(Boolean);

  return {
    uid: `mandiri_lelang:${row.uuid}`,
    source: "mandiri_lelang",
    sourceName: AUCTION_SOURCES.mandiri_lelang.shortName,
    externalId: row.uuid,
    code: row.code ?? null,
    title: stripHtml(row.name),
    category: row.categoryName || "Properti",
    priceLimit,
    priceBefore,
    discountPercent: row.discountPercentage ?? null,
    depositAmount: null,
    location: locationParts.join(", ") || "Indonesia",
    province: row.provinceName ?? null,
    organizer: "Bank Mandiri (Lelang Agunan)",
    endDate: row.auctionScheduleDate ?? null,
    biddingType: row.sellingMethods?.join(" / ") || "LELANG",
    status: row.terjualBadge ? "TERJUAL" : "TAYANG",
    thumbnailUrl: imageUrl,
    imageUrls: imageUrl ? [imageUrl] : [],
    sourceUrl: `${BASE_URL}/weblelang/public/agunan/${row.uuid}`,
    highlights: (row.advantages ?? []).map((a) => a.trim()).filter(Boolean).slice(0, 3),
    fetchedAt,
  };
}

export class MandiriLelangAdapter implements AuctionAdapter {
  readonly id = "mandiri_lelang" as const;
  readonly name = AUCTION_SOURCES.mandiri_lelang.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const params = new URLSearchParams();
    const size = Math.min(Math.max(filters.limit ?? 20, 10), 30);
    const pageIndex = Math.max(0, (filters.page ?? 1) - 1);
    params.set("page", String(pageIndex));
    params.set("size", String(size));

    const queryParts = [
      filters.q?.trim(),
      filters.city?.trim(),
      filters.category && filters.category !== "Semua" ? filters.category : "",
    ].filter(Boolean);

    if (queryParts.length > 0) {
      params.set("q", queryParts.join(" "));
    }

    const url = `${API_BASE}/assets?${params.toString()}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`lelang.bankmandiri.co.id HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      content?: MandiriAssetRow[];
      totalElements?: number;
    };

    const fetchedAt = new Date().toISOString();
    const rows = Array.isArray(json.content) ? json.content : [];
    const items = rows.map((row) => mapRowToItem(row, fetchedAt));

    return {
      items,
      totalAvailable: Number(json.totalElements ?? items.length),
    };
  }

  async getDetail(externalId: string): Promise<AuctionDetail | null> {
    const url = `${API_BASE}/assets/${encodeURIComponent(externalId)}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`lelang.bankmandiri.co.id detail HTTP ${res.status}`);
    }

    const row = (await res.json()) as MandiriAssetDetail;
    const fetchedAt = new Date().toISOString();
    const base = mapRowToItem(row, fetchedAt);

    const extraImages = (row.images ?? [])
      .map((img) => img.imageUrl || img.url)
      .filter((u): u is string => Boolean(u))
      .map((u) => (u.startsWith("http") ? u : `${BASE_URL}${u}`));

    const allImages = Array.from(new Set([...base.imageUrls, ...extraImages]));

    const extraSpecs: Array<{ label: string; value: string }> = [];
    if (row.certificateType) {
      extraSpecs.push({ label: "Sertifikat", value: row.certificateType });
    }
    if (row.landArea) {
      extraSpecs.push({ label: "Luas Tanah", value: `${row.landArea} m²` });
    }
    if (row.buildingArea) {
      extraSpecs.push({ label: "Luas Bangunan", value: `${row.buildingArea} m²` });
    }
    for (const s of row.specs ?? []) {
      if (s.value) {
        extraSpecs.push({
          label: "Spesifikasi",
          value: `${s.value} ${s.suffix ?? ""}`.trim(),
        });
      }
    }

    return {
      ...base,
      imageUrls: allImages,
      thumbnailUrl: allImages[0] ?? base.thumbnailUrl,
      description: stripHtml(row.deskripsi || row.briefSummary),
      address: row.address || base.location,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      objects: [
        {
          name: base.title,
          ownershipProof: row.certificateType || null,
          address: row.address || base.location,
          area: row.landArea ? `${row.landArea} m²` : null,
          itemType: row.categoryName || "Properti",
        },
      ],
      organizerDetail: {
        name: row.kpknlName || row.unitName || "Bank Mandiri",
        bank: "Bank Mandiri (Persero) Tbk",
        phone: row.picPhone || null,
        address: row.address || null,
      },
      extraSpecs,
      externalAuctionUrl: row.emailAuctionUrl || null,
    };
  }
}
