export type AuctionSourceId = "lelang_go_id" | "mandiri_lelang" | "bri_lelang";

export interface AuctionSourceMeta {
  id: AuctionSourceId;
  name: string;
  shortName: string;
  baseUrl: string;
  description: string;
  isPrimary?: boolean;
}

export const AUCTION_SOURCES: Record<AuctionSourceId, AuctionSourceMeta> = {
  lelang_go_id: {
    id: "lelang_go_id",
    name: "Lelang Indonesia (DJKN Kemenkeu)",
    shortName: "lelang.go.id",
    baseUrl: "https://lelang.go.id",
    description: "Portal resmi lelang negara DJKN Kementerian Keuangan RI",
    isPrimary: true,
  },
  mandiri_lelang: {
    id: "mandiri_lelang",
    name: "Lelang Bank Mandiri",
    shortName: "Bank Mandiri",
    baseUrl: "https://lelang.bankmandiri.co.id",
    description: "Portal resmi lelang agunan & properti Bank Mandiri",
  },
  bri_lelang: {
    id: "bri_lelang",
    name: "Info Lelang BRI",
    shortName: "Info Lelang BRI",
    baseUrl: "https://infolelang.bri.co.id",
    description: "Portal resmi aset lelang & agunan Bank BRI",
  },
};

export interface AuctionItem {
  /** Composite unique key: `${source}:${externalId}` */
  uid: string;
  source: AuctionSourceId;
  sourceName: string;
  externalId: string;
  code?: string | null;
  title: string;
  category?: string | null;
  priceLimit: number;
  priceBefore?: number | null;
  discountPercent?: number | null;
  depositAmount?: number | null;
  location: string;
  province?: string | null;
  organizer: string;
  organizerId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  depositDeadline?: string | null;
  biddingType?: string | null;
  status: string;
  thumbnailUrl?: string | null;
  imageUrls: string[];
  /** Verified direct URL to the live auction lot on the source portal */
  sourceUrl: string;
  highlights?: string[];
  fetchedAt: string;
}

export interface AuctionObjectSpec {
  name: string;
  ownershipProof?: string | null;
  ownershipNumber?: string | null;
  ownershipDate?: string | null;
  address?: string | null;
  area?: string | null;
  year?: string | null;
  color?: string | null;
  plateNumber?: string | null;
  chassisNumber?: string | null;
  stnk?: string | null;
  itemType?: string | null;
  objectCategory?: string | null;
}

export interface AuctionDetail extends AuctionItem {
  description?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  objects: AuctionObjectSpec[];
  seller?: {
    name?: string | null;
    organization?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    province?: string | null;
  } | null;
  organizerDetail?: {
    name?: string | null;
    bank?: string | null;
    phone?: string | null;
    address?: string | null;
  } | null;
  extraSpecs?: Array<{ label: string; value: string }>;
  externalAuctionUrl?: string | null;
}

export type SortOption =
  | "relevance"
  | "price_asc"
  | "price_desc"
  | "ending_soon";

export interface SearchFilters {
  q?: string;
  sources: AuctionSourceId[];
  category?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: SortOption;
  page?: number;
  limit?: number;
  refresh?: boolean;
}

export interface SourceFetchStatus {
  source: AuctionSourceId;
  sourceName: string;
  status: "live" | "cached" | "error" | "timeout";
  itemCount: number;
  totalAvailable: number;
  durationMs: number;
  cachedAt?: string;
  errorMessage?: string;
}

export interface SearchResponse {
  items: AuctionItem[];
  totalItems: number;
  page: number;
  limit: number;
  totalPages: number;
  sources: SourceFetchStatus[];
  executedAt: string;
}

export interface PriceHistoryPoint {
  id: number;
  uid: string;
  priceLimit: number;
  status: string;
  checkedAt: string;
}

export interface WatchlistEntry {
  uid: string;
  source: AuctionSourceId;
  externalId: string;
  title: string;
  category?: string | null;
  priceLimit: number;
  initialPriceLimit: number;
  depositAmount?: number | null;
  location: string;
  organizer: string;
  endDate?: string | null;
  status: string;
  thumbnailUrl?: string | null;
  sourceUrl: string;
  notes: string;
  savedAt: string;
  lastCheckedAt: string;
  lastCheckStatus: "ok" | "price_changed" | "ended_or_missing" | "error";
  lastCheckMessage?: string | null;
  priceHistory?: PriceHistoryPoint[];
}

export interface SearchHistoryEntry {
  id: number;
  query: string;
  filters: {
    sources: AuctionSourceId[];
    category?: string;
    city?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: SortOption;
  };
  resultCount: number;
  createdAt: string;
}
