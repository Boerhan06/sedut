import { stripHtml } from "../format";
import { getRadarPreset } from "../radar-presets";
import {
  AUCTION_SOURCES,
  type AuctionDetail,
  type AuctionItem,
  type SearchFilters,
} from "../types";
import type { AdapterSearchResult, AuctionAdapter } from "./types";

const BASE_URL = "https://smartscm.plnnusantarapower.co.id";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,*/*;q=0.9",
};

const ID_MONTHS: Record<string, string> = {
  januari: "01",
  februari: "02",
  maret: "03",
  april: "04",
  mei: "05",
  juni: "06",
  juli: "07",
  agustus: "08",
  september: "09",
  oktober: "10",
  november: "11",
  desember: "12",
};

function parseIndoDate(raw?: string | null): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
  if (!m) return raw.trim();
  const day = m[1].padStart(2, "0");
  const month = ID_MONTHS[m[2].toLowerCase()];
  if (!month) return raw.trim();
  return `${m[3]}-${month}-${day}T17:00:00+07:00`;
}

function parsePlnPageHtml(html: string, fetchedAt: string): AuctionItem[] {
  const items: AuctionItem[] = [];
  // Each announcement spans a blue header <tr> followed by a detail <tr>
  const rowPairs = html.split(/<tr[^>]*background-color\s*:\s*#1da2f0[^>]*>/i).slice(1);

  for (const chunk of rowPairs) {
    const headerEnd = chunk.indexOf("</tr>");
    if (headerEnd === -1) continue;
    const headerHtml = chunk.slice(0, headerEnd);
    const bodyHtml = chunk.slice(headerEnd, headerEnd + 2600);

    const unitMatch = headerHtml.match(/<div[^>]*pull-right[^>]*>([\s\S]*?)<\/div>/i);
    const unit = stripHtml(unitMatch?.[1] || "PT PLN Nusantara Power");
    const headerWithoutUnit = unitMatch
      ? headerHtml.replace(unitMatch[0], "")
      : headerHtml;
    const rawHeader = stripHtml(headerWithoutUnit);

    const pipeIdx = rawHeader.indexOf("|");
    const code = pipeIdx > 0 ? rawHeader.slice(0, pipeIdx).trim() : null;
    const title = (pipeIdx > 0 ? rawHeader.slice(pipeIdx + 1) : rawHeader).trim();
    if (!title) continue;

    const linkMatch = bodyHtml.match(/href="(\/index\.php\/pengumuman\/([^"']+)\.shtml)"/i);
    if (!linkMatch) continue;
    const relPath = linkMatch[1];
    const token = linkMatch[2];

    const dates = [...bodyHtml.matchAll(/<b>([^<]+)<\/b>/gi)].map((m) => stripHtml(m[1]));
    const startDate = parseIndoDate(dates[0]);
    const endDate = parseIndoDate(dates[1]);

    const statusMatch = bodyHtml.match(/(Dibuka|Ditutup|Berjalan|Selesai)/i);
    const status = statusMatch ? statusMatch[1].toUpperCase() : "DIBUKA";

    items.push({
      uid: `pln_nusantara:${token}`,
      source: "pln_nusantara",
      sourceName: AUCTION_SOURCES.pln_nusantara.shortName,
      externalId: token,
      code,
      title,
      category: "Pengadaan PLN",
      priceLimit: 0,
      priceLabel: "Tender PLN",
      location: unit,
      organizer: `PT PLN Nusantara Power · ${unit}`,
      startDate,
      endDate,
      biddingType: "TENDER PLN",
      status,
      thumbnailUrl: null,
      imageUrls: [],
      sourceUrl: `${BASE_URL}${relPath}`,
      fetchedAt,
    });
  }

  return items;
}

export class PlnNusantaraAdapter implements AuctionAdapter {
  readonly id = "pln_nusantara" as const;
  readonly name = AUCTION_SOURCES.pln_nusantara.name;

  async search(filters: SearchFilters): Promise<AdapterSearchResult> {
    const startPage = Math.max(1, filters.page ?? 1);
    // Fetch 3 pages in parallel (30 real live PLN announcements)
    const pagesToFetch = [startPage, startPage + 1, startPage + 2];
    const fetchedAt = new Date().toISOString();

    const settled = await Promise.allSettled(
      pagesToFetch.map(async (p) => {
        const url =
          p === 1
            ? `${BASE_URL}/`
            : `${BASE_URL}/index.php/homepage/index/page/${p}.shtml`;
        const res = await fetch(url, {
          headers: HEADERS,
          signal: AbortSignal.timeout(12_000),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`PLN SMART SCM HTTP ${res.status}`);
        const html = await res.text();
        return parsePlnPageHtml(html, fetchedAt);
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
        const hay = `${it.title} ${it.location} ${it.code ?? ""} ${it.organizer}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      });
    } else if (filters.preset && filters.preset !== "all_cable_pln" && filters.preset !== "semua_lelang") {
      const preset = getRadarPreset(filters.preset);
      if (preset.localFilterTerms.length > 0) {
        const matched = items.filter((it) => {
          const hay = `${it.title} ${it.location} ${it.organizer}`.toLowerCase();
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
    const url = `${BASE_URL}/index.php/pengumuman/${encodeURIComponent(externalId)}.shtml`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`PLN SMART SCM detail HTTP ${res.status}`);

    const html = await res.text();
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, "\n")
      .replace(/&nbsp;/gi, " ");

    const extractField = (label: string): string | null => {
      const re = new RegExp(`${label}\\s*:\\s*([^\\n]+(?:\\n[^\\n:]{2,120})?)`, "i");
      const m = cleaned.match(re);
      return m ? m[1].replace(/\s+/g, " ").trim() : null;
    };

    const code = extractField("No\\.\\s*Pengadaan");
    const title = extractField("Nama\\s*Pengadaan") || `Pengadaan PLN ${code ?? externalId}`;
    const unit = extractField("Unit\\s*Kerja") || "PT PLN Nusantara Power";
    const method = extractField("Metode");
    const fetchedAt = new Date().toISOString();

    return {
      uid: `pln_nusantara:${externalId}`,
      source: "pln_nusantara",
      sourceName: AUCTION_SOURCES.pln_nusantara.shortName,
      externalId,
      code,
      title,
      category: "Pengadaan PLN",
      priceLimit: 0,
      priceLabel: "Tender PLN",
      location: unit,
      organizer: `PT PLN Nusantara Power · ${unit}`,
      biddingType: method || "PELELANGAN TERBUKA",
      status: "DIBUKA",
      thumbnailUrl: null,
      imageUrls: [],
      sourceUrl: url,
      fetchedAt,
      description: method ? `Metode pengadaan: ${method}` : null,
      objects: [
        {
          name: title,
          itemType: "Pengadaan / Material Pembangkit PLN",
          address: unit,
        },
      ],
      organizerDetail: {
        name: unit,
        bank: "PT PLN Nusantara Power",
      },
      extraSpecs: [
        ...(code ? [{ label: "No. Pengadaan", value: code }] : []),
        ...(method ? [{ label: "Metode", value: method }] : []),
      ],
    };
  }
}
