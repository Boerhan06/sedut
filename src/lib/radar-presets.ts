import type { AuctionItem, AuctionSourceId, RadarPresetId } from "./types";

export interface RadarPresetConfig {
  id: RadarPresetId;
  label: string;
  /** Keywords swept in polite batches on lelang.go.id */
  lelangTerms: string[];
  /** Keywords swept on Bank Mandiri */
  mandiriTerms: string[];
  /** Keywords used to filter/score HTML/WP sources (PLN Nusantara, Koelak, Harmoni) */
  localFilterTerms: string[];
}

export const RADAR_PRESETS: RadarPresetConfig[] = [
  {
    id: "all_cable_pln",
    label: "Kabel & PLN",
    lelangTerms: [
      "kabel",
      "pln",
      "listrik",
      "genset",
      "tembaga",
      "panel",
      "scrap",
      "besi tua",
      "material",
      "mesin",
    ],
    mandiriTerms: ["pabrik", "gudang"],
    localFilterTerms: [], // Include all relevant PLN/industrial/scrap lots ranked by score
  },
  {
    id: "kabel_listrik",
    label: "Kabel & Listrik",
    lelangTerms: ["kabel", "listrik", "panel", "trafo", "konduktor"],
    mandiriTerms: ["pabrik", "kabel"],
    localFilterTerms: [
      "kabel",
      "cable",
      "listrik",
      "kelistrikan",
      "panel",
      "trafo",
      "relay",
      "switch",
      "power",
      "elektrik",
      "grounding",
      "elektronik",
    ],
  },
  {
    id: "pln_genset",
    label: "PLN & Genset",
    lelangTerms: ["pln", "genset", "pembangkit", "gardu"],
    mandiriTerms: ["pabrik"],
    localFilterTerms: [
      "pln",
      "genset",
      "generator",
      "pembangkit",
      "turbine",
      "boiler",
      "relay",
      "gardu",
      "overhaul",
    ],
  },
  {
    id: "tembaga_scrap",
    label: "Tembaga & Scrap",
    lelangTerms: ["tembaga", "aluminium", "scrap", "besi tua", "material"],
    mandiriTerms: ["pabrik"],
    localFilterTerms: [
      "tembaga",
      "aluminium",
      "kuningan",
      "scrap",
      "besi",
      "bongkaran",
      "material",
      "limbah",
      "pertamina",
    ],
  },
  {
    id: "pabrik_mesin",
    label: "Pabrik & Mesin",
    lelangTerms: ["mesin", "material", "bmn", "scrap"],
    mandiriTerms: ["pabrik", "gudang"],
    localFilterTerms: [
      "pabrik",
      "gudang",
      "mesin",
      "industri",
      "peralatan",
      "tangki",
      "karawang",
      "bekasi",
      "fabrikasi",
    ],
  },
  {
    id: "semua_lelang",
    label: "Semua Lelang",
    lelangTerms: [],
    mandiriTerms: [],
    localFilterTerms: [],
  },
];

export function getRadarPreset(id?: string | null): RadarPresetConfig {
  return RADAR_PRESETS.find((p) => p.id === id) ?? RADAR_PRESETS[0];
}

const TAG_RULES: Array<{ tag: string; weight: number; patterns: RegExp[] }> = [
  {
    tag: "Kabel",
    weight: 120,
    patterns: [/\bkabel\b/i, /\bcable\b/i, /\bkonduktor\b/i, /\bwire\b/i, /\bgrounding\b/i],
  },
  {
    tag: "PLN",
    weight: 110,
    patterns: [
      /\bpln\b/i,
      /\bgardu\b/i,
      /\bpembangkit/i,
      /\btrafo\b/i,
      /\btransformator\b/i,
      /\bunit\s+pembangkitan\b/i,
      /\bnusantara\s+power\b/i,
    ],
  },
  {
    tag: "Listrik",
    weight: 95,
    patterns: [
      /\blistrik\b/i,
      /\bkelistrikan\b/i,
      /\bpower\s*sup/i,
      /\bkubikel\b/i,
      /\bpanel\b/i,
      /\brelay\b/i,
      /\belektrik/i,
    ],
  },
  {
    tag: "Genset",
    weight: 90,
    patterns: [
      /\bgenset\b/i,
      /\bgenerating\s*set\b/i,
      /\bgenerator\b/i,
      /\bturbine\b/i,
      /\bkva\b/i,
      /\bperkins\b/i,
      /\bonan\b/i,
      /\bcummins\b/i,
    ],
  },
  {
    tag: "Tembaga",
    weight: 85,
    patterns: [/\btembaga\b/i, /\bkuningan\b/i, /\baluminium\b/i, /\balumunium\b/i],
  },
  {
    tag: "Pabrik",
    weight: 75,
    patterns: [/\bpabrik\b/i, /\bindustri\b/i, /\bgudang\b/i, /\bfabrikasi\b/i],
  },
  {
    tag: "Scrap",
    weight: 65,
    patterns: [/\bscrap\b/i, /\bbesi\s*tua\b/i, /\bbongkaran\b/i, /\bmaterial\b/i],
  },
  {
    tag: "Mesin",
    weight: 50,
    patterns: [
      /\bmesin\b/i,
      /\bperalatan\b/i,
      /\bsparepart\b/i,
      /\boverhaul\b/i,
      /\bkomatsu\b/i,
      /\bforklift\b/i,
      /\bpallet\b/i,
      /\breach\s*truck\b/i,
    ],
  },
];

export function detectCableTags(item: AuctionItem): { tags: string[]; score: number } {
  const haystack = `${item.title} ${item.category ?? ""} ${item.organizer}`;
  const tags: string[] = [];
  let score = 0;

  for (const rule of TAG_RULES) {
    if (rule.patterns.some((re) => re.test(haystack))) {
      tags.push(rule.tag);
      score += rule.weight;
    }
  }

  return { tags: tags.slice(0, 3), score };
}

export function getTermsForSource(
  preset: RadarPresetConfig,
  source: AuctionSourceId
): string[] {
  if (source === "lelang_go_id") return preset.lelangTerms;
  if (source === "mandiri_lelang") return preset.mandiriTerms;
  return [];
}
