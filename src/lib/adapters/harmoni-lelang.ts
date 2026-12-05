import { stripHtml } from "../format";
import { getRadarPreset } from "../radar-presets";
import {
  AUCTION_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type SearchFilters,
} from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const API_BASE = "https://www.balailelang.co.id/wp-json/wp/v2";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json",
};

interface WpPost {
  id: number;
  date: string;
  link: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
  _embedded?: {
    "wp:featuredmedia"?: Array<{ source_url?: string }>;
    "wp:term"?: Array<Array<{ name?: string }>>;
  };
}

function parsePrice(text: string): number {
  const m = text.match(/Nilai\s*Limit\s*Rp\.?\s*([\d.,]+)/i) || text.match(/Rp\.?\s*([\d.,]{5,})/i);
  if (!m) return 0;
  const n = Number(m[1].replace(/[.,]/g, ""));
  return Number.isNaN(n) ? 0 : n;
}

function extractAddressSnippet(code: string, plainText: string): string {
  const idx = plainText.indexOf(code);
  let slice = idx !== -1 ? plainText.slice(idx + code.length) : plainText;
  slice = slice
    .replace(/LOKASI ASSET[\s\S]*/i, "")
    .replace(/DESKRIPSI[\s\S]*/i, "")
    .trim();
  if (slice.length > 10) return slice.slice(0, 120);
  return code;
}

function mapWpPost(post: WpPost, fetchedAt: string): AuctionItem {
  const code = stripHtml(post.title?.rendered || `BLH-${post.id}`);
  const rawHtml = post.content?.rendered || "";
  const plainText = stripHtml(rawHtml);

  const featured = post._embedded?.["wp:featuredmedia"]?.[0]?.source_url;
  const inlineImg = rawHtml.match(/<img[^>]+src="([^"]+)"/i)?.[1];
  const img = featured || inlineImg || null;

  const terms = (post._embedded?.["wp:term"]?.[0] || [])
    .map((t) => t.name)
    .filter((n): n is string => Boolean(n));
  const location = terms.slice(0, 2).join(", ") || "Indonesia";

  const addrSnippet = extractAddressSnippet(code, plainText);
  const title = addrSnippet !== code ? `Aset ${code} — ${addrSnippet}` : `Aset Lelang ${code}`;
  const price = parsePrice(plainText);

  return {
    uid: `harmoni_lelang:${post.id}`,
    source: "harmoni_lelang",
    sourceName: AUCTION_SOURCES.harmoni_lelang.shortName,
    externalId: String(post.id),
    code,
    title,
    category: "Aset & Properti",
    priceLimit: price,
    priceLabel: price > 0 ? null : "Hubungi Balai Lelang",
    location,
    organizer: "Balai Lelang Harmoni",
    startDate: post.date || null,
    status: "TAYANG",
    thumbnailUrl: img,
    imageUrls: img ? [img] : [],
    sourceUrl: post.link,
    fetchedAt,
  };
}

export class HarmoniLelangAdapter implements AuctionAdapter {
  readonly id = "harmoni_lelang" as const;
  readonly name = AUCTION_SOURCES.harmoni_lelang.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const params = new URLSearchParams();
    params.set("per_page", "20");
    params.set("page", String(Math.max(1, filters.page ?? 1)));
    params.set("_embed", "1");

    const q = filters.q?.trim();
    if (q) params.set("search", q);

    const res = await fetch(`${API_BASE}/posts?${params.toString()}`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (res.status === 400) {
      // WP returns 400 when page exceeds total pages
      return { items: [], totalAvailable: 0 };
    }
    if (!res.ok) {
      throw new Error(`Balai Lelang Harmoni HTTP ${res.status}`);
    }

    const total = Number(res.headers.get("x-wp-total") || 0);
    const posts = (await res.json()) as WpPost[];
    const fetchedAt = new Date().toISOString();
    let items = posts.map((p) => mapWpPost(p, fetchedAt));

    // When on cable/factory presets without manual q, highlight industrial corridor / matching lots
    if (!q && filters.preset && filters.preset !== "semua_lelang") {
      const preset = getRadarPreset(filters.preset);
      const industrialKeywords = [
        ...preset.localFilterTerms,
        "karawang",
        "bekasi",
        "priok",
        "gudang",
        "pabrik",
        "ruko",
        "kawasan",
      ];
      const filtered = items.filter((it) => {
        const hay = `${it.title} ${it.location}`.toLowerCase();
        return industrialKeywords.some((kw) => hay.includes(kw));
      });
      if (filtered.length > 0) {
        items = filtered.slice(0, 8);
      } else {
        items = items.slice(0, 6);
      }
    }

    return {
      items,
      totalAvailable: total || items.length,
    };
  }

  async getDetail(externalId: string): Promise<AuctionDetail | null> {
    const res = await fetch(
      `${API_BASE}/posts/${encodeURIComponent(externalId)}?_embed=1`,
      {
        headers: HEADERS,
        signal: AbortSignal.timeout(12_000),
        cache: "no-store",
      }
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Balai Lelang Harmoni detail HTTP ${res.status}`);

    const post = (await res.json()) as WpPost;
    const fetchedAt = new Date().toISOString();
    const base = mapWpPost(post, fetchedAt);
    const rawHtml = post.content?.rendered || "";
    const plainText = stripHtml(rawHtml);
    const allImgs = [
      ...new Set([
        ...base.imageUrls,
        ...[...rawHtml.matchAll(/<img[^>]+src="([^"]+)"/gi)].map((m) => m[1]),
      ]),
    ];

    return {
      ...base,
      imageUrls: allImgs,
      thumbnailUrl: allImgs[0] ?? base.thumbnailUrl,
      description: plainText.slice(0, 800),
      address: base.title,
      objects: [
        {
          name: base.title,
          address: base.location,
          itemType: "Aset Lelang Harmoni",
        },
      ],
      organizerDetail: {
        name: "PT Balai Lelang Harmoni",
      },
    };
  }
}
