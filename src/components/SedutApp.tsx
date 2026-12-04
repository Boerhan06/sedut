"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Download,
  Gavel,
  History,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { AuctionCard } from "./AuctionCard";
import { DetailDrawer } from "./DetailDrawer";
import { WatchlistView } from "./WatchlistView";
import { formatDateTimeId, formatShortRupiah } from "@/lib/format";
import {
  AUCTION_SOURCES,
  type AuctionItem,
  type AuctionSourceId,
  type SearchHistoryEntry,
  type SearchResponse,
  type SortOption,
  type WatchlistEntry,
} from "@/lib/types";

const CATEGORIES = [
  "Semua",
  "Rumah",
  "Tanah",
  "Ruko",
  "Mobil",
  "Motor",
  "Apartemen",
  "Pabrik & Gudang",
];

const SOURCE_ORDER: AuctionSourceId[] = [
  "lelang_go_id",
  "mandiri_lelang",
  "bri_lelang",
];

type ActiveTab = "catalog" | "watchlist" | "history";

export function SedutApp() {
  const [tab, setTab] = useState<ActiveTab>("catalog");

  // Search & filter states
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [city, setCity] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortOption>("relevance");
  const [sources, setSources] = useState<AuctionSourceId[]>([
    "lelang_go_id",
    "mandiri_lelang",
  ]);
  const [page, setPage] = useState(1);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Results
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Drawer
  const [selectedItem, setSelectedItem] = useState<AuctionItem | null>(null);

  // Watchlist & History
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [recheckingUid, setRecheckingUid] = useState<string | null>(null);
  const [recheckingAll, setRecheckingAll] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const savedUidSet = useMemo(
    () => new Set(watchlist.map((w) => w.uid)),
    [watchlist]
  );

  const fetchWatchlist = useCallback(async () => {
    try {
      const res = await fetch("/api/watchlist");
      if (res.ok) {
        const json = (await res.json()) as { items: WatchlistEntry[] };
        setWatchlist(json.items ?? []);
      }
    } catch {
      // ignore transient
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/history");
      if (res.ok) {
        const json = (await res.json()) as { items: SearchHistoryEntry[] };
        setHistory(json.items ?? []);
      }
    } catch {
      // ignore transient
    }
  }, []);

  const runSearch = useCallback(
    async (opts?: {
      q?: string;
      category?: string;
      city?: string;
      minPrice?: string;
      maxPrice?: string;
      sort?: SortOption;
      sources?: AuctionSourceId[];
      page?: number;
      refresh?: boolean;
    }) => {
      const nextQ = opts?.q ?? query;
      const nextCat = opts?.category ?? category;
      const nextCity = opts?.city ?? city;
      const nextMin = opts?.minPrice ?? minPrice;
      const nextMax = opts?.maxPrice ?? maxPrice;
      const nextSort = opts?.sort ?? sort;
      const nextSources = opts?.sources ?? sources;
      const nextPage = opts?.page ?? page;

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (nextQ.trim()) params.set("q", nextQ.trim());
        if (nextCat && nextCat !== "Semua") params.set("category", nextCat);
        if (nextCity.trim()) params.set("city", nextCity.trim());
        if (nextMin.trim()) params.set("minPrice", nextMin.replace(/\D/g, ""));
        if (nextMax.trim()) params.set("maxPrice", nextMax.replace(/\D/g, ""));
        params.set("sort", nextSort);
        params.set("sources", nextSources.join(","));
        params.set("page", String(nextPage));
        params.set("limit", "24");
        if (opts?.refresh) params.set("refresh", "1");

        const res = await fetch(`/api/search?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Gagal mengambil data lelang");
        }
        setData(json as SearchResponse);
        fetchHistory();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan jaringan");
      } finally {
        setLoading(false);
      }
    },
    [query, category, city, minPrice, maxPrice, sort, sources, page, fetchHistory]
  );

  // Initial load
  useEffect(() => {
    runSearch({ page: 1 });
    fetchWatchlist();
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setTab("catalog");
    runSearch({ page: 1 });
  };

  const toggleSource = (src: AuctionSourceId) => {
    setSources((prev) => {
      const exists = prev.includes(src);
      if (exists && prev.length === 1) {
        showToast("Minimal 1 sumber lelang harus aktif.");
        return prev;
      }
      const next = exists ? prev.filter((s) => s !== src) : [...prev, src];
      setPage(1);
      runSearch({ sources: next, page: 1 });
      return next;
    });
  };

  const handleCategoryClick = (cat: string) => {
    setCategory(cat);
    setPage(1);
    runSearch({ category: cat, page: 1 });
  };

  const handleSortChange = (nextSort: SortOption) => {
    setSort(nextSort);
    setPage(1);
    runSearch({ sort: nextSort, page: 1 });
  };

  const handleResetFilters = () => {
    setQuery("");
    setCategory("Semua");
    setCity("");
    setMinPrice("");
    setMaxPrice("");
    setSort("relevance");
    const defaultSources: AuctionSourceId[] = ["lelang_go_id", "mandiri_lelang"];
    setSources(defaultSources);
    setPage(1);
    runSearch({
      q: "",
      category: "Semua",
      city: "",
      minPrice: "",
      maxPrice: "",
      sort: "relevance",
      sources: defaultSources,
      page: 1,
    });
  };

  const handleToggleSave = async (item: AuctionItem, notes?: string) => {
    if (savedUidSet.has(item.uid)) {
      const res = await fetch(
        `/api/watchlist?uid=${encodeURIComponent(item.uid)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setWatchlist((prev) => prev.filter((w) => w.uid !== item.uid));
        showToast("Dihapus dari Watchlist");
      }
    } else {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item, notes: notes ?? "" }),
      });
      if (res.ok) {
        const json = (await res.json()) as { item: WatchlistEntry };
        setWatchlist((prev) => [
          json.item,
          ...prev.filter((w) => w.uid !== json.item.uid),
        ]);
        showToast("Disimpan ke Watchlist");
      }
    }
  };

  const handleUpdateNotes = async (uid: string, notes: string) => {
    const res = await fetch("/api/watchlist", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, notes }),
    });
    if (res.ok) {
      setWatchlist((prev) =>
        prev.map((w) => (w.uid === uid ? { ...w, notes } : w))
      );
      showToast("Catatan berhasil disimpan");
    }
  };

  const handleRemoveWatchlist = async (uid: string) => {
    const res = await fetch(`/api/watchlist?uid=${encodeURIComponent(uid)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setWatchlist((prev) => prev.filter((w) => w.uid !== uid));
      showToast("Item dihapus dari Watchlist");
    }
  };

  const handleRecheckWatchlist = async (uid?: string) => {
    if (uid) setRecheckingUid(uid);
    else setRecheckingAll(true);
    try {
      const res = await fetch("/api/watchlist/recheck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uid ? { uid } : {}),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          items: WatchlistEntry[];
          checkedCount: number;
        };
        setWatchlist(json.items ?? []);
        showToast(`Selesai cek ulang ${json.checkedCount} item secara live`);
      }
    } finally {
      setRecheckingUid(null);
      setRecheckingAll(false);
    }
  };

  const handleExportCsv = async (mode: "search" | "watchlist") => {
    const payload =
      mode === "watchlist"
        ? { mode: "watchlist" }
        : { mode: "search", items: data?.items ?? [] };

    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      showToast("Tidak ada data untuk diekspor");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      mode === "watchlist"
        ? `sedut-watchlist-${new Date().toISOString().slice(0, 10)}.csv`
        : `sedut-lelang-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("File CSV berhasil diunduh");
  };

  const handleReplayHistory = (entry: SearchHistoryEntry) => {
    const f = entry.filters;
    setQuery(entry.query);
    setCategory(f.category || "Semua");
    setCity(f.city || "");
    setMinPrice(f.minPrice ? String(f.minPrice) : "");
    setMaxPrice(f.maxPrice ? String(f.maxPrice) : "");
    setSort(f.sort || "relevance");
    setSources(f.sources?.length ? f.sources : ["lelang_go_id", "mandiri_lelang"]);
    setPage(1);
    setTab("catalog");
    runSearch({
      q: entry.query,
      category: f.category || "Semua",
      city: f.city || "",
      minPrice: f.minPrice ? String(f.minPrice) : "",
      maxPrice: f.maxPrice ? String(f.maxPrice) : "",
      sort: f.sort || "relevance",
      sources: f.sources?.length ? f.sources : ["lelang_go_id", "mandiri_lelang"],
      page: 1,
    });
  };

  const handleClearHistory = async () => {
    const res = await fetch("/api/history", { method: "DELETE" });
    if (res.ok) {
      setHistory([]);
      showToast("Riwayat pencarian dihapus");
    }
  };

  const selectedWatchlistEntry = selectedItem
    ? watchlist.find((w) => w.uid === selectedItem.uid)
    : undefined;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
              <Gavel className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  Sedut Lelang
                </h1>
                <span className="hidden rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 sm:inline-block">
                  Live Verified Links
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 sm:block">
                Agregasi real-time lelang.go.id (DJKN) & portal lelang bank resmi
              </p>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab("catalog")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === "catalog"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Katalog Live
            </button>
            <button
              type="button"
              onClick={() => setTab("watchlist")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === "watchlist"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Watchlist
              {watchlist.length > 0 && (
                <span className="rounded-full bg-teal-700 px-1.5 py-0.2 text-[10px] text-white">
                  {watchlist.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === "history"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Riwayat</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {tab === "catalog" && (
          <div className="space-y-5">
            {/* Search & Filter Panel */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <form onSubmit={handleSearchSubmit} className="space-y-4">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Cari barang lelang... (misal: innova, rumah bandung, tanah semarang, ruko)"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                  <div className="relative sm:w-52">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Kota / Kabupaten"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdvanced((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                      showAdvanced || minPrice || maxPrice
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    Filter Harga
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Cari Live
                  </button>
                </div>

                {/* Advanced Price Filter */}
                {showAdvanced && (
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Harga Limit Minimum (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000000}
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value)}
                        placeholder="Contoh: 50000000"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Harga Limit Maksimum (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000000}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder="Contoh: 500000000"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        type="submit"
                        className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Terapkan Harga
                      </button>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    </div>
                  </div>
                )}

                {/* Categories + Sources Row */}
                <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 lg:flex-row lg:items-center lg:justify-between">
                  {/* Category pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleCategoryClick(cat)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          category === cat
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Source toggles */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Sumber:</span>
                    {SOURCE_ORDER.map((srcId) => {
                      const meta = AUCTION_SOURCES[srcId];
                      const active = sources.includes(srcId);
                      return (
                        <button
                          key={srcId}
                          type="button"
                          onClick={() => toggleSource(srcId)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? "border-teal-600 bg-teal-50 text-teal-800"
                              : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              active ? "bg-teal-600" : "bg-slate-300"
                            }`}
                          />
                          {meta.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </form>
            </section>

            {/* Transparent Source Health + Sort + Export Bar */}
            <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {data?.sources.map((s) => (
                  <div
                    key={s.source}
                    title={s.errorMessage || `Durasi ${s.durationMs}ms`}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                      s.status === "live"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : s.status === "cached"
                          ? "border-sky-200 bg-sky-50 text-sky-800"
                          : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                  >
                    {s.status === "live" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : s.status === "cached" ? (
                      <Database className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="font-semibold">{s.sourceName}:</span>
                    {s.status === "error" || s.status === "timeout" ? (
                      <span>{s.errorMessage || "Offline"}</span>
                    ) : (
                      <span>
                        {s.itemCount} tampil ({s.totalAvailable.toLocaleString("id-ID")} total) •{" "}
                        {s.status === "live" ? `Live ${s.durationMs}ms` : "Cache lokal"}
                      </span>
                    )}
                  </div>
                ))}
                {!data && loading && (
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menghubungi server lelang resmi...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sort}
                  onChange={(e) => handleSortChange(e.target.value as SortOption)}
                  aria-label="Urutkan hasil"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                >
                  <option value="relevance">Urutkan: Fokus lelang.go.id</option>
                  <option value="price_asc">Harga Limit Terendah</option>
                  <option value="price_desc">Harga Limit Tertinggi</option>
                  <option value="ending_soon">Batas Lelang Terdekat</option>
                </select>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runSearch({ refresh: true })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  title="Lewati cache dan tarik data terbaru langsung dari situs asli"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh Live
                </button>

                <button
                  type="button"
                  disabled={!data || data.items.length === 0}
                  onClick={() => handleExportCsv("search")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </section>

            {/* Error State */}
            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <div className="font-bold">Gagal memuat data pencarian</div>
                  <div className="mt-0.5 text-xs">{error}</div>
                </div>
              </div>
            )}

            {/* Loading Skeletons */}
            {loading && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="aspect-[16/10] animate-pulse bg-slate-200" />
                    <div className="space-y-3 p-4">
                      <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
                      <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
                      <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Results Grid */}
            {!loading && data && data.items.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((item) => (
                    <AuctionCard
                      key={item.uid}
                      item={item}
                      isSaved={savedUidSet.has(item.uid)}
                      onSelect={setSelectedItem}
                      onToggleSave={(it) => handleToggleSave(it)}
                    />
                  ))}
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                  <span className="text-slate-600">
                    Halaman <strong className="text-slate-900">{page}</strong> • Menampilkan{" "}
                    <strong className="text-slate-900">{data.items.length}</strong> lot terverifikasi
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1 || loading}
                      onClick={() => {
                        const next = Math.max(1, page - 1);
                        setPage(next);
                        runSearch({ page: next });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={loading || data.items.length === 0}
                      onClick={() => {
                        const next = page + 1;
                        setPage(next);
                        runSearch({ page: next });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Berikutnya
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Empty State */}
            {!loading && data && data.items.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <h3 className="text-base font-bold text-slate-900">
                  Tidak ada lot lelang yang cocok
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  Coba longgarkan kata kunci, ubah kota, atau perlebar rentang harga limit.
                  Aplikasi ini hanya menampilkan data asli langsung dari situs lelang.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Semua Filter
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "watchlist" && (
          <WatchlistView
            items={watchlist}
            recheckingUid={recheckingUid}
            recheckingAll={recheckingAll}
            onRecheck={handleRecheckWatchlist}
            onRemove={handleRemoveWatchlist}
            onUpdateNotes={handleUpdateNotes}
            onInspect={setSelectedItem}
            onExportCsv={() => handleExportCsv("watchlist")}
          />
        )}

        {tab === "history" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Riwayat Pencarian ({history.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Klik salah satu riwayat untuk menjalankan ulang pencarian secara live.
                </p>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Semua
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                Belum ada riwayat pencarian tersimpan.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleReplayHistory(h)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {h.query || "(Tanpa kata kunci)"}
                        </span>
                        {h.filters.category && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {h.filters.category}
                          </span>
                        )}
                        {h.filters.city && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {h.filters.city}
                          </span>
                        )}
                        {(h.filters.minPrice || h.filters.maxPrice) && (
                          <span className="rounded bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
                            {h.filters.minPrice ? formatShortRupiah(h.filters.minPrice) : "Rp 0"} –{" "}
                            {h.filters.maxPrice ? formatShortRupiah(h.filters.maxPrice) : "Maks"}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <Clock className="h-3 w-3" />
                        <span>{formatDateTimeId(h.createdAt)}</span>
                        <span>•</span>
                        <span>{h.resultCount} hasil</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-teal-700">
                      Jalankan →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Detail Slide-over */}
      <DetailDrawer
        item={selectedItem}
        isSaved={selectedItem ? savedUidSet.has(selectedItem.uid) : false}
        savedNotes={selectedWatchlistEntry?.notes ?? ""}
        onClose={() => setSelectedItem(null)}
        onToggleSave={handleToggleSave}
        onUpdateNotes={handleUpdateNotes}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
