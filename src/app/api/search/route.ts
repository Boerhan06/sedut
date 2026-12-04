import { NextRequest, NextResponse } from "next/server";
import { searchAllSources } from "@/lib/adapters";
import { saveSearchHistory } from "@/lib/db";
import type { AuctionSourceId, SearchFilters, SortOption } from "@/lib/types";

const VALID_SOURCES = new Set<AuctionSourceId>([
  "lelang_go_id",
  "mandiri_lelang",
  "bri_lelang",
]);

const VALID_SORTS = new Set<SortOption>([
  "relevance",
  "price_asc",
  "price_desc",
  "ending_soon",
]);

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const q = sp.get("q") ?? "";
    const category = sp.get("category") ?? "";
    const city = sp.get("city") ?? "";
    const minPriceRaw = sp.get("minPrice");
    const maxPriceRaw = sp.get("maxPrice");
    const pageRaw = sp.get("page");
    const limitRaw = sp.get("limit");
    const sortRaw = (sp.get("sort") ?? "relevance") as SortOption;
    const refresh = sp.get("refresh") === "1" || sp.get("refresh") === "true";

    const sourcesParam = sp.get("sources");
    const parsedSources = sourcesParam
      ? (sourcesParam
          .split(",")
          .map((s) => s.trim())
          .filter((s) => VALID_SOURCES.has(s as AuctionSourceId)) as AuctionSourceId[])
      : (["lelang_go_id", "mandiri_lelang"] as AuctionSourceId[]);

    const minPrice = minPriceRaw ? Number(minPriceRaw) : undefined;
    const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : undefined;
    const page = pageRaw ? Math.max(1, Number(pageRaw) || 1) : 1;
    const limit = limitRaw ? Math.min(40, Math.max(8, Number(limitRaw) || 24)) : 24;
    const sort = VALID_SORTS.has(sortRaw) ? sortRaw : "relevance";

    const filters: SearchFilters = {
      q,
      sources: parsedSources.length > 0 ? parsedSources : ["lelang_go_id"],
      category: category && category !== "Semua" ? category : undefined,
      city: city || undefined,
      minPrice: minPrice && !Number.isNaN(minPrice) ? minPrice : undefined,
      maxPrice: maxPrice && !Number.isNaN(maxPrice) ? maxPrice : undefined,
      sort,
      page,
      limit,
      refresh,
    };

    const result = await searchAllSources(filters);

    if (page === 1 && (q.trim() || category || city || minPrice || maxPrice)) {
      saveSearchHistory(
        q,
        {
          sources: filters.sources,
          category: filters.category,
          city: filters.city,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          sort: filters.sort,
        },
        result.items.length
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Terjadi kesalahan saat mencari data lelang";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
