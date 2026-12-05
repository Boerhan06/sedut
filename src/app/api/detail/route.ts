import { NextRequest, NextResponse } from "next/server";
import { getAuctionDetail } from "@/lib/adapters";
import { DEFAULT_ACTIVE_SOURCES, type AuctionSourceId } from "@/lib/types";

const VALID_SOURCES = new Set<AuctionSourceId>(DEFAULT_ACTIVE_SOURCES);

export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const source = sp.get("source") as AuctionSourceId | null;
  const id = sp.get("id");

  if (!source || !VALID_SOURCES.has(source) || !id) {
    return NextResponse.json(
      { error: "Parameter 'source' dan 'id' wajib diisi dengan benar." },
      { status: 400 }
    );
  }

  try {
    const detail = await getAuctionDetail(source, id);
    if (!detail) {
      return NextResponse.json(
        { error: "Lot lelang tidak ditemukan atau sudah tidak tayang di situs sumber." },
        { status: 404 }
      );
    }
    return NextResponse.json({ detail });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal mengambil detail lot dari server sumber";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
