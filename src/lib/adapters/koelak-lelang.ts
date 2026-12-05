import { stripHtml } from "../format";
import { getRadarPreset } from "../radar-presets";
import {
  AUCTION_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type SearchFilters,
} from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const BASE_URL = "https://koelak.co.id";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,*/*;q=0.9",
};

function parseRupiahFromHtml(html: string): number {
  const matches = [...html.matchAll(/Rp\s*([\d.,]+)/gi)];
  let best = 0;
  for (const m of matches) {
    const digits = m[1].replace(/[.,]/g, "");
    const n = Number(digits);
    if (!Number.isNaN(n) && n > best) best = n;
  }
  return best;
}

function extractTableValue(block: string, label: string): string | null {
  const re = new RegExp(
    `<td[^>]*>\\s*${label}\\s*<\\/td>\\s*<td[^>]*>\\s*:\\s*<\\/td>\\s*<td[^>]*>([\\s\\S]*?)<\\/td>`,
    "i"
  );
  const m = block.match(re);
  return m ? stripHtml(m[1]) : null;
}

function parseKoelakCategoryHtml(
  html: string,
  categoryLabel: string,
  fetchedAt: string
): AuctionItem[] {
  const items: AuctionItem[] = [];
  // Split around each product card block
  const blocks = html.split(/<div[^>]*class="[^"]*product\s+product-sm|class="product-img-wrap/i).slice(1);

  for (const block of blocks) {
    const linkMatch = block.match(/href="(https?:\/\/koelak\.co\.id\/lelang\/detail\/([^"']+))"/i);
    if (!linkMatch) continue;
    const sourceUrl = linkMatch[1];
    const slug = linkMatch[2];

    const titleMatch = block.match(/<h5[^>]*product-caption-title[^>]*>([\s\S]*?)<\/h5>/i);
    const rawTitle = stripHtml(titleMatch?.[1] || slug.replaceAll("-", " "));
    const title = rawTitle.replace(/^\*+|\*+$/g, "").trim();
    if (!title || title.toLowerCase().includes("tes sistem")) continue;

    const imgMatch = block.match(/src="(https?:\/\/koelak\.co\.id\/lelang\/image\/[^"]+)"/i);
    const thumbnailUrl = imgMatch?.[1] ?? null;

    const code = extractTableValue(block, "Kode");
    const biddingType = extractTableValue(block, "Jenis") || "LELANG";
    const area = extractTableValue(block, "Area") || "Indonesia";
    const price = parseRupiahFromHtml(block);

    const statusMatch = block.match(/class="label[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const rawStatus = stripHtml(statusMatch?.[1] || "TAYANG").toUpperCase();

    items.push({
      uid: `koelak_lelang:${slug}`,
      source: "koelak_lelang",
      sourceName: AUCTION_SOURCES.koelak_lelang.shortName,
      externalId: slug,
      code,
      title,
      category: categoryLabel,
      priceLimit: price > 1 ? price : 0,
      priceLabel: price > 1 ? null : "Lihat Pengumuman",
      location: area,
      organizer: "Koelak Balai Lelang",
      biddingType,
      status: rawStatus || "TAYANG",
      thumbnailUrl,
      imageUrls: thumbnailUrl ? [thumbnailUrl] : [],
      sourceUrl,
      fetchedAt,
    });
  }

  return items;
}

export class KoelakLelangAdapter implements AuctionAdapter {
  readonly id = "koelak_lelang" as const;
  readonly name = AUCTION_SOURCES.koelak_lelang.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const categories = [
      { slug: "industri", label: "Industri & Scrap" },
      { slug: "elektronik", label: "Elektronik & Genset" },
      { slug: "office", label: "Peralatan" },
    ];
    const fetchedAt = new Date().toISOString();

    const settled = await Promise.allSettled(
      categories.map(async (c) => {
        const res = await fetch(`${BASE_URL}/lelang/show?category=${c.slug}`, {
          headers: HEADERS,
          signal: AbortSignal.timeout(12_000),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`Koelak HTTP ${res.status}`);
        const html = await res.text();
        return parseKoelakCategoryHtml(html, c.label, fetchedAt);
      })
    );

    const dedup = new Map<string, AuctionItem>();
    let okCount = 0;
    let firstErr: unknown = null;

    for (const r of settled) {
      if (r.status === "fulfilled") {
        okCount++;
        for (const item of r.value) {
          if (!dedup.has(item.uid)) dedup.set(item.uid, item);
        }
      } else if (!firstErr) {
        firstErr = r.reason;
      }
    }

    if (okCount === 0 && firstErr) throw firstErr;

    let items = Array.from(dedup.values());
    const q = filters.q?.trim().toLowerCase();

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      items = items.filter((it) => {
        const hay = `${it.title} ${it.category ?? ""} ${it.location} ${it.code ?? ""}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      });
    } else if (filters.preset && filters.preset !== "all_cable_pln" && filters.preset !== "semua_lelang") {
      const preset = getRadarPreset(filters.preset);
      if (preset.localFilterTerms.length > 0) {
        const matched = items.filter((it) => {
          const hay = `${it.title} ${it.category ?? ""} ${it.location}`.toLowerCase();
          return preset.localFilterTerms.some((kw) => hay.includes(kw));
        });
        if (matched.length > 0) items = matched;
      }
    }

    return {
      items,
      totalAvailable: items.length,
    };
  }

  async getDetail(externalId: string): Promise<AuctionDetail | null> {
    const url = `${BASE_URL}/lelang/detail/${encodeURIComponent(externalId)}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Koelak detail HTTP ${res.status}`);

    const html = await res.text();
    const titleMatch = html.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i);
    const title = stripHtml(titleMatch?.[1] || externalId.replaceAll("-", " "));
    const imgs = [
      ...new Set(
        [...html.matchAll(/src="(https?:\/\/koelak\.co\.id\/lelang\/image\/[^"]+)"/gi)].map(
          (m) => m[1]
        )
      ),
    ];
    const price = parseRupiahFromHtml(html);
    const code = extractTableValue(html, "Kode");
    const area = extractTableValue(html, "Area") || "Indonesia";
    const jenis = extractTableValue(html, "Jenis") || "LELANG";
    const fetchedAt = new Date().toISOString();

    return {
      uid: `koelak_lelang:${externalId}`,
      source: "koelak_lelang",
      sourceName: AUCTION_SOURCES.koelak_lelang.shortName,
      externalId,
      code,
      title,
      category: "Industri & Scrap",
      priceLimit: price > 1 ? price : 0,
      priceLabel: price > 1 ? null : "Lihat Pengumuman",
      location: area,
      organizer: "Koelak Balai Lelang",
      biddingType: jenis,
      status: html.includes("Sudah Selesai") ? "SELESAI" : "TAYANG",
      thumbnailUrl: imgs[0] ?? null,
      imageUrls: imgs,
      sourceUrl: url,
      fetchedAt,
      objects: [
        {
          name: title,
          itemType: "Lelang Industri / Scrap Koelak",
          address: area,
        },
      ],
      organizerDetail: {
        name: "Koelak Balai Lelang",
      },
    };
  }
}
