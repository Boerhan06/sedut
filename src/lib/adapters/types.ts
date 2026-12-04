import type { AuctionDetail, AuctionItem, AuctionSourceId, SearchFilters } from "../types";

export interface AdapterSearchResult {
  items: AuctionItem[];
  totalAvailable: number;
}

export interface AuctionAdapter {
  readonly id: AuctionSourceId;
  readonly name: string;
  search(filters: SearchFilters): Promise<AdapterSearchResult>;
  getDetail(externalId: string): Promise<AuctionDetail | null>;
}
