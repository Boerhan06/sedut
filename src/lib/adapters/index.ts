import { getCachedSourceResult, setCachedSourceResult } from "../db";
import {
  detectCableTags,
  getRadarPreset,
  getTermsForSource,
} from "../radar-presets";
import {
  AUCTION_SOURCES,
  DEFAULT_ACTIVE_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type AuctionSourceId,
  type SearchFilters,
  type SearchResponse,
  type SourceFetchStatus,
} from "../types";
import { HarmoniLelangAdapter } from "./harmoni-lelang";
import { JbaAlatBeratAdapter } from "./jba-alat-berat";
import { KoelakLelangAdapter } from "./koelak-lelang";
import { LelangGoIdAdapter } from "./lelang-go-id";
import { MandiriLelangAdapter } from "./mandiri-lelang";
import { PlnNusantaraAdapter } from "./pln-nusantara";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const ADAPTERS: Record<AuctionSourceId, AuctionAdapter> = {
  lelang_go_id: new LelangGoIdAdapter(),
  jba_alat_berat: new JbaAlatBeratAdapter(),
  koelak_lelang: new KoelakLelangAdapter(),
  mandiri_lelang: new MandiriLelangAdapter(),
  harmoni_lelang: new HarmoniLelangAdapter(),
  pln_nusantara: new PlnNusantaraAdapter(),
};

export function getAdapter(source: AuctionSourceId): AuctionAdapter {
  return ADAPTERS[source];
}

function buildCacheKey(source: AuctionSourceId, filters: SearchFilters): string {
  return JSON.stringify({
    v: 2,
    source,
    q: (filters.q ?? "").trim().toLowerCase(),
    preset: filters.preset ?? "all_cable_pln",
    category: filters.category ?? "",
    city: (filters.city ?? "").trim().toLowerCase(),
    minPrice: filters.minPrice ?? null,
    maxPrice: filters.maxPrice ?? null,
    page: filters.page ?? 1,
    limit: filters.limit ?? 30,
  });
}

function applyPostFilters(items: AuctionItem[], filters: SearchFilters): AuctionItem[] {
  let out = items;

  if (filters.minPrice != null && filters.minPrice > 0) {
    out = out.filter((item) => item.priceLimit >= filters.minPrice!);
  }
  if (filters.maxPrice != null && filters.maxPrice > 0) {
    out = out.filter(
      (item) => item.priceLimit > 0 && item.priceLimit <= filters.maxPrice!
    );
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

function enrichAndSortItems(
  items: AuctionItem[],
  sort: SearchFilters["sort"]
): AuctionItem[] {
  const scored = items.map((item) => {
    const { tags, score } = detectCableTags(item);
    // Boost official PLN & lelang.go.id direct cable/electrical lots
    const sourceBoost =
      item.source === "lelang_go_id"
        ? 15
        : item.source === "jba_alat_berat"
          ? 12
          : item.source === "pln_nusantara"
            ? 12
            : item.source === "koelak_lelang"
              ? 8
              : 0;
    return {
      item: { ...item, matchedTags: tags },
      score: score + sourceBoost,
    };
  });

  switch (sort) {
    case "price_asc":
      return scored
        .sort((a, b) => {
          const pa = a.item.priceLimit > 0 ? a.item.priceLimit : Number.MAX_SAFE_INTEGER;
          const pb = b.item.priceLimit > 0 ? b.item.priceLimit : Number.MAX_SAFE_INTEGER;
          return pa - pb;
        })
        .map((s) => s.item);
    case "price_desc":
      return scored
        .sort((a, b) => b.item.priceLimit - a.item.priceLimit)
        .map((s) => s.item);
    case "ending_soon":
      return scored
        .sort((a, b) => {
          const ta = a.item.endDate
            ? new Date(a.item.endDate).getTime()
            : Number.MAX_SAFE_INTEGER;
          const tb = b.item.endDate
            ? new Date(b.item.endDate).getTime()
            : Number.MAX_SAFE_INTEGER;
          const va = Number.isNaN(ta) ? Number.MAX_SAFE_INTEGER : ta;
          const vb = Number.isNaN(tb) ? Number.MAX_SAFE_INTEGER : tb;
          return va - vb;
        })
        .map((s) => s.item);
    case "relevance":
    default:
      return scored
        .sort((a, b) => b.score - a.score)
        .map((s) => s.item);
  }
}

/**
 * Runs multi-keyword sweep in polite batches (max 2 concurrent per portal)
 * so servers like api.lelang.go.id do not rate-limit or time out.
 */
async function runAdapterWithPreset(
  adapter: AuctionAdapter,
  filters: SearchFilters
): Promise<AdapterSearchResult> {
  const manualQuery = filters.q?.trim();
  const preset = getRadarPreset(filters.preset);
  const terms = manualQuery ? [] : getTermsForSource(preset, adapter.id);

  if (manualQuery || terms.length === 0) {
    return adapter.search(filters);
  }

  const perTermLimit = adapter.id === "lelang_go_id" ? 12 : 10;
  const deduped = new Map<string, AuctionItem>();
  let totalAvailableSum = 0;
  let successCount = 0;
  let firstError: unknown = null;

  const BATCH_SIZE = 2;
  for (let i = 0; i < terms.length; i += BATCH_SIZE) {
    const batch = terms.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map((term) =>
        adapter.search({
          ...filters,
          q: term,
          limit: perTermLimit,
        })
      )
    );

    let batchSuccess = 0;
    for (const res of settled) {
      if (res.status === "fulfilled") {
        successCount++;
        batchSuccess++;
        totalAvailableSum += res.value.totalAvailable;
        for (const item of res.value.items) {
          if (!deduped.has(item.uid)) {
            deduped.set(item.uid, item);
          }
        }
      } else if (!firstError) {
        firstError = res.reason;
      }
    }

    // Fail fast if first batch completely failed on serverless (avoid burning 25s+ on geo-blocked IPs)
    if (i === 0 && batchSuccess === 0 && process.env.VERCEL) {
      break;
    }
  }

  if (successCount === 0 && firstError) {
    throw firstError;
  }

  const items = Array.from(deduped.values());
  return {
    items,
    totalAvailable: Math.max(items.length, totalAvailableSum),
  };
}

export async function searchAllSources(filters: SearchFilters): Promise<SearchResponse> {
  const activeSources: AuctionSourceId[] =
    filters.sources.length > 0 ? filters.sources : DEFAULT_ACTIVE_SOURCES;

  const perSourceResults = await Promise.all(
    activeSources.map(async (sourceId) => {
      const adapter = ADAPTERS[sourceId];
      const meta = AUCTION_SOURCES[sourceId];
      const cacheKey = buildCacheKey(sourceId, filters);
      const started = Date.now();

      if (!filters.refresh) {
        const cached = getCachedSourceResult(cacheKey, false);
        if (cached) {
          const filteredCached = applyPostFilters(cached.items, filters);
          const status: SourceFetchStatus = {
            source: sourceId,
            sourceName: meta.shortName,
            status: "cached",
            itemCount: filteredCached.length,
            totalAvailable: cached.totalAvailable,
            durationMs: Date.now() - started,
            cachedAt: new Date(cached.fetchedAt).toISOString(),
          };
          return { items: filteredCached, status };
        }
      }

      try {
        const result = await runAdapterWithPreset(adapter, filters);
        setCachedSourceResult(cacheKey, sourceId, result.items, result.totalAvailable);
        const filteredItems = applyPostFilters(result.items, filters);
        const status: SourceFetchStatus = {
          source: sourceId,
          sourceName: meta.shortName,
          status: "live",
          itemCount: filteredItems.length,
          totalAvailable: result.totalAvailable,
          durationMs: Date.now() - started,
        };
        return { items: filteredItems, status };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Gagal mengambil data";
        const isTimeout =
          message.toLowerCase().includes("timeout") ||
          message.toLowerCase().includes("aborted");

        const stale = getCachedSourceResult(cacheKey, true);
        if (stale) {
          const filteredStale = applyPostFilters(stale.items, filters);
          const status: SourceFetchStatus = {
            source: sourceId,
            sourceName: meta.shortName,
            status: "cached",
            itemCount: filteredStale.length,
            totalAvailable: stale.totalAvailable,
            durationMs: Date.now() - started,
            cachedAt: new Date(stale.fetchedAt).toISOString(),
            errorMessage: `Live gagal (${isTimeout ? "timeout" : message}), menampilkan cache terakhir`,
          };
          return { items: filteredStale, status };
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

  const merged = new Map<string, AuctionItem>();
  for (const r of perSourceResults) {
    for (const item of r.items) {
      if (!merged.has(item.uid)) merged.set(item.uid, item);
    }
  }

  const sorted = enrichAndSortItems(Array.from(merged.values()), filters.sort ?? "relevance");

  const sources = perSourceResults.map((r) => r.status);
  const totalAvailable = sources.reduce((acc, s) => acc + s.totalAvailable, 0);
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 30;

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
