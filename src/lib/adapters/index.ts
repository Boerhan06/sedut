import { getCachedSourceResult, setCachedSourceResult } from "../db";
import {
  AUCTION_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type AuctionSourceId,
  type SearchFilters,
  type SearchResponse,
  type SourceFetchStatus,
} from "../types";
import { BriLelangAdapter } from "./bri-lelang";
import { LelangGoIdAdapter } from "./lelang-go-id";
import { MandiriLelangAdapter } from "./mandiri-lelang";
import type { AuctionAdapter } from "./types";

const ADAPTERS: Record<AuctionSourceId, AuctionAdapter> = {
  lelang_go_id: new LelangGoIdAdapter(),
  mandiri_lelang: new MandiriLelangAdapter(),
  bri_lelang: new BriLelangAdapter(),
};

export function getAdapter(source: AuctionSourceId): AuctionAdapter {
  return ADAPTERS[source];
}

function buildCacheKey(source: AuctionSourceId, filters: SearchFilters): string {
  return JSON.stringify({
    source,
    q: (filters.q ?? "").trim().toLowerCase(),
    category: filters.category ?? "",
    city: (filters.city ?? "").trim().toLowerCase(),
    minPrice: filters.minPrice ?? null,
    maxPrice: filters.maxPrice ?? null,
    page: filters.page ?? 1,
    limit: filters.limit ?? 24,
  });
}

function applyPostFilters(items: AuctionItem[], filters: SearchFilters): AuctionItem[] {
  let out = items;

  if (filters.minPrice != null && filters.minPrice > 0) {
    out = out.filter((item) => item.priceLimit >= filters.minPrice!);
  }
  if (filters.maxPrice != null && filters.maxPrice > 0) {
    out = out.filter((item) => item.priceLimit <= filters.maxPrice!);
  }
  if (filters.city?.trim()) {
    const cityNeedle = filters.city.trim().toLowerCase();
    out = out.filter(
      (item) =>
        item.location.toLowerCase().includes(cityNeedle) ||
        item.title.toLowerCase().includes(cityNeedle) ||
        item.organizer.toLowerCase().includes(cityNeedle)
    );
  }
  return out;
}

function sortItems(items: AuctionItem[], sort: SearchFilters["sort"]): AuctionItem[] {
  const arr = [...items];
  switch (sort) {
    case "price_asc":
      return arr.sort((a, b) => a.priceLimit - b.priceLimit);
    case "price_desc":
      return arr.sort((a, b) => b.priceLimit - a.priceLimit);
    case "ending_soon":
      return arr.sort((a, b) => {
        const ta = a.endDate ? new Date(a.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.endDate ? new Date(b.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        const va = Number.isNaN(ta) ? Number.MAX_SAFE_INTEGER : ta;
        const vb = Number.isNaN(tb) ? Number.MAX_SAFE_INTEGER : tb;
        return va - vb;
      });
    case "relevance":
    default:
      // Prioritize lelang.go.id items first, then interleave cleanly
      return arr.sort((a, b) => {
        if (a.source === "lelang_go_id" && b.source !== "lelang_go_id") return -1;
        if (b.source === "lelang_go_id" && a.source !== "lelang_go_id") return 1;
        return 0;
      });
  }
}

export async function searchAllSources(filters: SearchFilters): Promise<SearchResponse> {
  const activeSources: AuctionSourceId[] =
    filters.sources.length > 0 ? filters.sources : ["lelang_go_id", "mandiri_lelang"];

  const perSourceResults = await Promise.all(
    activeSources.map(async (sourceId) => {
      const adapter = ADAPTERS[sourceId];
      const meta = AUCTION_SOURCES[sourceId];
      const cacheKey = buildCacheKey(sourceId, filters);
      const started = Date.now();

      if (!filters.refresh) {
        const cached = getCachedSourceResult(cacheKey, false);
        if (cached) {
          const status: SourceFetchStatus = {
            source: sourceId,
            sourceName: meta.shortName,
            status: "cached",
            itemCount: cached.items.length,
            totalAvailable: cached.totalAvailable,
            durationMs: Date.now() - started,
            cachedAt: new Date(cached.fetchedAt).toISOString(),
          };
          return { items: cached.items, status };
        }
      }

      try {
        const result = await adapter.search(filters);
        setCachedSourceResult(cacheKey, sourceId, result.items, result.totalAvailable);
        const status: SourceFetchStatus = {
          source: sourceId,
          sourceName: meta.shortName,
          status: "live",
          itemCount: result.items.length,
          totalAvailable: result.totalAvailable,
          durationMs: Date.now() - started,
        };
        return { items: result.items, status };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Gagal mengambil data";
        const isTimeout =
          message.toLowerCase().includes("timeout") ||
          message.toLowerCase().includes("aborted");

        // Strict real-data rule: only fallback to real stale cache if it exists, never fabricate
        const stale = getCachedSourceResult(cacheKey, true);
        if (stale) {
          const status: SourceFetchStatus = {
            source: sourceId,
            sourceName: meta.shortName,
            status: "cached",
            itemCount: stale.items.length,
            totalAvailable: stale.totalAvailable,
            durationMs: Date.now() - started,
            cachedAt: new Date(stale.fetchedAt).toISOString(),
            errorMessage: `Live gagal (${isTimeout ? "timeout" : message}), menampilkan cache terakhir`,
          };
          return { items: stale.items, status };
        }

        const status: SourceFetchStatus = {
          source: sourceId,
          sourceName: meta.shortName,
          status: isTimeout ? "timeout" : "error",
          itemCount: 0,
          totalAvailable: 0,
          durationMs: Date.now() - started,
          errorMessage: isTimeout
            ? "Server sumber tidak merespons (timeout)"
            : message,
        };
        return { items: [] as AuctionItem[], status };
      }
    })
  );

  const combinedItems = perSourceResults.flatMap((r) => r.items);
  const filtered = applyPostFilters(combinedItems, filters);
  const sorted = sortItems(filtered, filters.sort ?? "relevance");

  const sources = perSourceResults.map((r) => r.status);
  const totalAvailable = sources.reduce((acc, s) => acc + s.totalAvailable, 0);
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 24;

  return {
    items: sorted,
    totalItems: totalAvailable,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalAvailable / limit)),
    sources,
    executedAt: new Date().toISOString(),
  };
}

export async function getAuctionDetail(
  source: AuctionSourceId,
  externalId: string
): Promise<AuctionDetail | null> {
  const adapter = ADAPTERS[source];
  if (!adapter) return null;
  return adapter.getDetail(externalId);
}
