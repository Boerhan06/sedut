import type { AuctionItem, AuctionSourceId } from "./types";

export interface PlaceholderMatch {
  url: string;
  label: string;
}

export function getPlaceholderForItem(item: {
  source: AuctionSourceId;
  title: string;
  category?: string | null;
  matchedTags?: string[];
}): PlaceholderMatch {
  const hay = `${item.title} ${item.category ?? ""} ${(item.matchedTags ?? []).join(" ")}`.toLowerCase();

  if (
    /\bkabel\b|\bcable\b|\bkonduktor\b|\bgrounding\b|\bpanel\b|\blistrik\b|\bkelistrikan\b|\brelay\b|\bswitch\b/.test(
      hay
    )
  ) {
    return { url: "/placeholders/kabel-listrik.jpg", label: "Ilustrasi" };
  }

  if (
    item.source === "pln_nusantara" ||
    /\bpln\b|\bgenset\b|\bgenerator\b|\bpembangkit|\btrafo\b|\btransformator\b|\bgardu\b|\bturbine\b|\bboiler\b/.test(
      hay
    )
  ) {
    return { url: "/placeholders/pln-pembangkit.jpg", label: "Ilustrasi" };
  }

  if (
    /\btembaga\b|\baluminium\b|\bkuningan\b|\bscrap\b|\bbesi\s*tua\b|\bbongkaran\b|\blimbah\b/.test(
      hay
    )
  ) {
    return { url: "/placeholders/tembaga-scrap.svg", label: "Ilustrasi" };
  }

  if (
    /\bpabrik\b|\bgudang\b|\bmesin\b|\bindustri\b|\bfabrikasi\b|\bsparepart\b|\boverhaul\b|\bperalatan\b/.test(
      hay
    )
  ) {
    return { url: "/placeholders/pabrik-mesin.svg", label: "Ilustrasi" };
  }

  return { url: "/placeholders/default-lelang.svg", label: "Ilustrasi" };
}

export function hasRealThumbnail(item: Pick<AuctionItem, "thumbnailUrl">): boolean {
  return Boolean(item.thumbnailUrl && item.thumbnailUrl.trim().length > 0);
}
