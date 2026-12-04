import { AUCTION_SOURCES, type AuctionDetail, type SearchFilters } from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const BASE_URL = "https://infolelang.bri.co.id";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json, text/html;q=0.9",
};

/**
 * Modular adapter for Info Lelang BRI (infolelang.bri.co.id).
 * Enforces strict real-data-only policy: never returns synthetic/mock items.
 * If infolelang.bri.co.id times out or is unreachable, throws a clear error
 * so the UI surfaces the live health status transparently.
 */
export class BriLelangAdapter implements AuctionAdapter {
  readonly id = "bri_lelang" as const;
  readonly name = AUCTION_SOURCES.bri_lelang.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const params = new URLSearchParams();
    if (filters.q?.trim()) params.set("keyword", filters.q.trim());
    if (filters.city?.trim()) params.set("location", filters.city.trim());
    if (filters.minPrice) params.set("min_price", String(filters.minPrice));
    if (filters.maxPrice) params.set("max_price", String(filters.maxPrice));

    const url = `${BASE_URL}/search?${params.toString()}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`infolelang.bri.co.id HTTP ${res.status}`);
    }

    const contentType = res.headers.get("content-type") || "";
    const text = await res.text();

    // Parse embedded Next.js __NEXT_DATA__ if BRI returns SSR payload
    if (contentType.includes("text/html")) {
      const nextDataMatch = text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!nextDataMatch) {
        throw new Error("Struktur halaman Info Lelang BRI tidak memuat data publik yang dapat diparsing");
      }
      const parsed = JSON.parse(nextDataMatch[1]) as {
        props?: { pageProps?: { assets?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> } };
      };
      const rawList = parsed?.props?.pageProps?.assets || parsed?.props?.pageProps?.data || [];
      const fetchedAt = new Date().toISOString();
      const items = rawList
        .filter((r) => r && (r.id || r.slug))
        .map((r) => {
          const id = String(r.id ?? r.slug);
          const slug = String(r.slug ?? id);
          return {
            uid: `bri_lelang:${id}`,
            source: "bri_lelang" as const,
            sourceName: AUCTION_SOURCES.bri_lelang.shortName,
            externalId: id,
            title: String(r.name ?? r.title ?? "Aset Lelang BRI"),
            category: r.category ? String(r.category) : "Properti",
            priceLimit: Number(r.price ?? r.limit_price ?? 0),
            depositAmount: null,
            location: String(r.city ?? r.location ?? "Indonesia"),
            organizer: "Bank BRI (Info Lelang)",
            endDate: r.auction_date ? String(r.auction_date) : null,
            status: "TAYANG",
            thumbnailUrl: r.image ? String(r.image) : null,
            imageUrls: r.image ? [String(r.image)] : [],
            sourceUrl: `${BASE_URL}/asset/${slug}`,
            fetchedAt,
          };
        });

      return { items, totalAvailable: items.length };
    }

    throw new Error("Respons Info Lelang BRI tidak berformat yang didukung");
  }

  async getDetail(_externalId: string): Promise<AuctionDetail | null> {
    const res = await fetch(`${BASE_URL}/asset/${encodeURIComponent(_externalId)}`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`infolelang.bri.co.id detail HTTP ${res.status}`);
    }
    return null;
  }
}
