import { NextResponse } from "next/server";
import { clearSearchHistory, listSearchHistory } from "@/lib/db";

export async function GET() {
  try {
    const items = listSearchHistory();
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membaca riwayat pencarian";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    clearSearchHistory();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menghapus riwayat";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
