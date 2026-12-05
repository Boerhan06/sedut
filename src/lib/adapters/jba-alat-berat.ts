import { stripHtml } from "../format";
import { getRadarPreset } from "../radar-presets";
import {
  AUCTION_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type SearchFilters,
} from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const BASE_URL = "https://alat-berat.jba.co.id";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,*/*;q=0.9",
};

function parseRupiah(raw?: string | null): number {
  if (!raw) return 0;
  const digits = raw.replace(/\D/g, "");
  const n = Number(digits);
  return Number.isNaN(n) ? 0 : n;
}

function parseLotCards(html: string, eventId: string, fetchedAt: string): AuctionItem[] {
  const items: AuctionItem[] = [];
  const blocks = html.split(/<article[^>]*class="lot-card"[^>]*>/i).slice(1);

  for (const rawBlock of blocks) {
    const endIdx = rawBlock.indexOf("</article>");
    const block = endIdx !== -1 ? rawBlock.slice(0, endIdx) : rawBlock;

    const linkMatch = block.match(
      /href="(https?:\/\/alat-berat\.jba\.co\.id\/detail\/(\d+)\/([^"']+))"/i
    );
    if (!linkMatch) continue;
    const sourceUrl = linkMatch[1];
    const evId = linkMatch[2] || eventId;
    const lotCode = linkMatch[3];

    const titleMatch = block.match(/<h3[^>]*class="lot-title"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
    const title = stripHtml(titleMatch?.[1] || lotCode).replace(/\s+0$/, "").trim();
    if (!title) continue;

    const imgMatch = block.match(/<img[^>]*src="([^"]+)"/i);
    const thumbnailUrl = imgMatch?.[1] ?? null;

    const priceMatch = block.match(/class="lot-price[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const priceLimit = parseRupiah(stripHtml(priceMatch?.[1]));

    const locMatch = block.match(/class="lot-location"[^>]*>([\s\S]*?)<\/p>/i);
    const location = stripHtml(locMatch?.[1] || "Indonesia").replace(/^Pool Seller\s*-\s*/i, "").trim() || "Indonesia";

    const isGenset = /kva|perkins|onan|cummins|genset|generator/i.test(title);
    const category = isGenset ? "Genset & Pembangkit" : "Alat Berat & Mesin";

    items.push({
      uid: `jba_alat_berat:${evId}/${lotCode}`,
      source: "jba_alat_berat",
      sourceName: AUCTION_SOURCES.jba_alat_berat.shortName,
      externalId: `${evId}/${lotCode}`,
      code: lotCode,
      title,
      category,
      priceLimit,
      priceLabel: priceLimit > 0 ? null : "Cek di Situs",
      location,
      organizer: "PT JBA Indonesia (Alat Berat)",
      biddingType: "OPEN BIDDING",
      status: "TAYANG",
      thumbnailUrl,
      imageUrls: thumbnailUrl ? [thumbnailUrl] : [],
      sourceUrl,
      fetchedAt,
    });
  }

  return items;
}

async function discoverActiveEvents(): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`JBA Alat Berat HTTP ${res.status}`);
  const html = await res.text();
  const ids = [
    ...new Set(
      [...html.matchAll(/\/dashboard\/(\d+)/g)].map((m) => m[1])
    ),
  ];
  return ids.slice(0, 2);
}

export class JbaAlatBeratAdapter implements AuctionAdapter {
  readonly id = "jba_alat_berat" as const;
  readonly name = AUCTION_SOURCES.jba_alat_berat.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const eventIds = await discoverActiveEvents();
    if (eventIds.length === 0) {
      return { items: [], totalAvailable: 0 };
    }

    const fetchedAt = new Date().toISOString();
    const page = Math.max(1, filters.page ?? 1);

    const settled = await Promise.allSettled(
      eventIds.map(async (evId) => {
        const url =
          page > 1
            ? `${BASE_URL}/dashboard/${evId}?page=${page}`
            : `${BASE_URL}/dashboard/${evId}`;
        const res = await fetch(url, {
          headers: HEADERS,
          signal: AbortSignal.timeout(10_000),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`JBA Alat Berat dashboard HTTP ${res.status}`);
        const html = await res.text();
        return parseLotCards(html, evId, fetchedAt);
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
      const extended = [
        ...preset.localFilterTerms,
        "kva",
        "perkins",
        "onan",
        "cummins",
        "forklift",
        "reach truck",
        "pallet",
        "komatsu",
      ];
      const matched = items.filter((it) => {
        const hay = `${it.title} ${it.category ?? ""} ${it.location}`.toLowerCase();
        return extended.some((kw) => hay.includes(kw));
      });
      if (matched.length > 0) items = matched;
    }

    // Prioritize generators / electrical / warehouse machines first
    items.sort((a, b) => {
      const scoreA = /kva|perkins|onan|cummins|genset|generator/i.test(a.title)
        ? 2
        : /pallet|reach|forklift|truck/i.test(a.title)
          ? 1
          : 0;
      const scoreB = /kva|perkins|onan|cummins|genset|generator/i.test(b.title)
        ? 2
        : /pallet|reach|forklift|truck/i.test(b.title)
          ? 1
          : 0;
      return scoreB - scoreA;
    });

    const sliced = items.slice(0, 20);
    return {
      items: sliced,
      totalAvailable: items.length,
    };
  }

  async getDetail(externalId: string): Promise<AuctionDetail | null> {
    const cleanPath = externalId.replace(/^\/+/, "");
    const url = `${BASE_URL}/detail/${cleanPath}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });

    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`JBA Alat Berat detail HTTP ${res.status}`);

    const html = await res.text();
    const titleMatch =
      html.match(/<h[1-3][^>]*class="[^"]*(?:title|name)[^"]*"[^>]*>([\s\S]*?)<\/h[1-3]>/i) ||
      html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const title = stripHtml(titleMatch?.[1] || cleanPath).replace(/\s+0$/, "").trim();

    const imgs = [
      ...new Set(
        [...html.matchAll(/src="(https:\/\/img\.jba\.co\.id\/[^"]+)"/gi)].map((m) => m[1])
      ),
    ];

    const priceMatch = html.match(/Rp\s*([\d.]{5,})/i);
    const priceLimit = parseRupiah(priceMatch?.[1]);

    const code = cleanPath.split("/").pop() || cleanPath;
    const fetchedAt = new Date().toISOString();

    return {
      uid: `jba_alat_berat:${cleanPath}`,
      source: "jba_alat_berat",
      sourceName: AUCTION_SOURCES.jba_alat_berat.shortName,
      externalId: cleanPath,
      code,
      title,
      category: /kva|perkins|onan|cummins|genset/i.test(title)
        ? "Genset & Pembangkit"
        : "Alat Berat & Mesin",
      priceLimit,
      priceLabel: priceLimit > 0 ? null : "Cek di Situs",
      location: "Pool JBA Indonesia",
      organizer: "PT JBA Indonesia (Alat Berat)",
      biddingType: "OPEN BIDDING",
      status: "TAYANG",
      thumbnailUrl: imgs[0] ?? null,
      imageUrls: imgs,
      sourceUrl: url,
      fetchedAt,
      objects: [
        {
          name: title,
          itemType: /kva|perkins|onan|cummins|genset/i.test(title)
            ? "Genset / Generator Industri"
            : "Alat Berat & Mesin Industri",
        },
      ],
      organizerDetail: {
        name: "PT JBA Indonesia — Divisi Alat Berat",
      },
    };
  }
}
