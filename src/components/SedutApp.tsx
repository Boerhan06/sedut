"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Download,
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
import { ProModal } from "./ProModal";
import { SedutLogo } from "./SedutLogo";
import { WatchlistView } from "./WatchlistView";
import { formatDateTimeId, formatShortRupiah } from "@/lib/format";
import { searchLelangGoIdClient } from "@/lib/client-lelang";
import {
  EASE_SMOOTH,
  itemReveal,
  SPRING_SNAPPY,
  staggerContainer,
  tabContentVariants,
  toastVariants,
  TWEEN_FAST,
} from "@/lib/motion";
import { detectCableTags, RADAR_PRESETS } from "@/lib/radar-presets";
import {
  ALL_SOURCES,
  AUCTION_SOURCES,
  DEFAULT_ACTIVE_SOURCES,
  type AuctionItem,
  type AuctionSourceId,
  type RadarPresetId,
  type SearchHistoryEntry,
  type SearchResponse,
  type SortOption,
  type WatchlistEntry,
} from "@/lib/types";

const SOURCE_ORDER: AuctionSourceId[] = ALL_SOURCES;

type ActiveTab = "catalog" | "watchlist" | "history";

export function SedutApp() {
  const [tab, setTab] = useState<ActiveTab>("catalog");

  // Search & filter states
  const [query, setQuery] = useState("");
  const [preset, setPreset] = useState<RadarPresetId>("all_cable_pln");
  const [city, setCity] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortOption>("relevance");
  const [sources, setSources] = useState<AuctionSourceId[]>(DEFAULT_ACTIVE_SOURCES);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  // Results
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Drawer
  // Detail Drawer & Pro Modal
  const [selectedItem, setSelectedItem] = useState<AuctionItem | null>(null);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [proPrefill, setProPrefill] = useState<{ keywords?: string; city?: string }>({});

  // Watchlist & History
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [recheckingUid, setRecheckingUid] = useState<string | null>(null);
  const [recheckingAll, setRecheckingAll] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    const ms = msg.length > 32 ? 4800 : 2800;
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, ms);
  }, []);

  const savedUidSet = useMemo(
    () => new Set(watchlist.map((w) => w.uid)),
    [watchlist]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (city.trim()) count++;
    if (minPrice.trim()) count++;
    if (maxPrice.trim()) count++;
    if (sources.length !== DEFAULT_ACTIVE_SOURCES.length) {
      count++;
    }
    return count;
  }, [city, minPrice, maxPrice, sources]);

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
      preset?: RadarPresetId;
      city?: string;
      minPrice?: string;
      maxPrice?: string;
      sort?: SortOption;
      sources?: AuctionSourceId[];
      page?: number;
      refresh?: boolean;
    }) => {
      const nextQ = opts?.q ?? query;
      const nextPreset = opts?.preset ?? preset;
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
        params.set("preset", nextPreset);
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
        let merged = json as SearchResponse;

        // If Vercel cloud IP is geo-throttled by DJKN lelang.go.id, seamlessly fetch directly from user's browser (CORS-enabled official API)
        const lelangStatus = merged.sources.find((s) => s.source === "lelang_go_id");
        if (
          nextSources.includes("lelang_go_id") &&
          lelangStatus &&
          (lelangStatus.status === "timeout" || lelangStatus.status === "error")
        ) {
          try {
            const clientRes = await searchLelangGoIdClient({
              q: nextQ,
              preset: nextPreset,
              city: nextCity,
              minPrice: nextMin,
              maxPrice: nextMax,
              page: nextPage,
            });
            const existingIds = new Set(merged.items.map((i) => i.uid));
            const combined = [
              ...clientRes.items.filter((i) => !existingIds.has(i.uid)),
              ...merged.items,
            ];
            const sortedCombined =
              nextSort === "price_asc"
                ? combined.sort(
                    (a, b) =>
                      (a.priceLimit || Number.MAX_SAFE_INTEGER) -
                      (b.priceLimit || Number.MAX_SAFE_INTEGER)
                  )
                : nextSort === "price_desc"
                  ? combined.sort((a, b) => b.priceLimit - a.priceLimit)
                  : nextSort === "ending_soon"
                    ? combined.sort(
                        (a, b) =>
                          (a.endDate
                            ? new Date(a.endDate).getTime()
                            : Number.MAX_SAFE_INTEGER) -
                          (b.endDate
                            ? new Date(b.endDate).getTime()
                            : Number.MAX_SAFE_INTEGER)
                      )
                    : combined.sort((a, b) => {
                        const sa =
                          detectCableTags(a).score +
                          (a.source === "lelang_go_id" ? 15 : 0);
                        const sb =
                          detectCableTags(b).score +
                          (b.source === "lelang_go_id" ? 15 : 0);
                        return sb - sa;
                      });

            merged = {
              ...merged,
              items: sortedCombined,
              totalItems: merged.totalItems + clientRes.totalAvailable,
              sources: merged.sources.map((s) =>
                s.source === "lelang_go_id"
                  ? {
                      ...s,
                      status: "live",
                      itemCount: clientRes.items.length,
                      totalAvailable: clientRes.totalAvailable,
                      durationMs: clientRes.durationMs,
                      errorMessage: undefined,
                    }
                  : s
              ),
            };
          } catch {
            // Keep transparent server timeout status if browser fetch also fails
          }
        }

        setData(merged);
        fetchHistory();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Koneksi bermasalah");
      } finally {
        setLoading(false);
      }
    },
    [query, preset, city, minPrice, maxPrice, sort, sources, page, fetchHistory]
  );

  useEffect(() => {
    runSearch({ page: 1 });
    fetchWatchlist();
    fetchHistory();

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.get("pro") === "success") {
        showToast("Pembayaran Sedut Pro berhasil! Alert WA segera aktif.");
        url.searchParams.delete("pro");
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    }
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
        showToast("Minimal 1 sumber aktif");
        return prev;
      }
      const next = exists ? prev.filter((s) => s !== src) : [...prev, src];
      setPage(1);
      runSearch({ sources: next, page: 1 });
      return next;
    });
  };

  const handlePresetClick = (nextPreset: RadarPresetId) => {
    setPreset(nextPreset);
    setQuery("");
    setPage(1);
    runSearch({ q: "", preset: nextPreset, page: 1 });
  };

  const handleSortChange = (nextSort: SortOption) => {
    setSort(nextSort);
    setPage(1);
    runSearch({ sort: nextSort, page: 1 });
  };

  const handleResetFilters = () => {
    setQuery("");
    setPreset("all_cable_pln");
    setCity("");
    setMinPrice("");
    setMaxPrice("");
    setSort("relevance");
    setSources(DEFAULT_ACTIVE_SOURCES);
    setPage(1);
    runSearch({
      q: "",
      preset: "all_cable_pln",
      city: "",
      minPrice: "",
      maxPrice: "",
      sort: "relevance",
      sources: DEFAULT_ACTIVE_SOURCES,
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
        showToast("Tersimpan di Watchlist");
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
      showToast("Catatan tersimpan");
    }
  };

  const handleRemoveWatchlist = async (uid: string) => {
    const res = await fetch(`/api/watchlist?uid=${encodeURIComponent(uid)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setWatchlist((prev) => prev.filter((w) => w.uid !== uid));
      showToast("Dihapus dari Watchlist");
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
        showToast(`${json.checkedCount} item diperbarui`);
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
      showToast("Tidak ada data untuk diunduh");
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
    showToast("CSV diunduh");
  };

  const handleReplayHistory = (entry: SearchHistoryEntry) => {
    const f = entry.filters;
    setQuery(entry.query);
    setPreset("all_cable_pln");
    setCity(f.city || "");
    setMinPrice(f.minPrice ? String(f.minPrice) : "");
    setMaxPrice(f.maxPrice ? String(f.maxPrice) : "");
    setSort(f.sort || "relevance");
    setSources(f.sources?.length ? f.sources : DEFAULT_ACTIVE_SOURCES);
    setPage(1);
    setTab("catalog");
    runSearch({
      q: entry.query,
      preset: "all_cable_pln",
      city: f.city || "",
      minPrice: f.minPrice ? String(f.minPrice) : "",
      maxPrice: f.maxPrice ? String(f.maxPrice) : "",
      sort: f.sort || "relevance",
      sources: f.sources?.length ? f.sources : DEFAULT_ACTIVE_SOURCES,
      page: 1,
    });
  };

  const handleClearHistory = async () => {
    const res = await fetch("/api/history", { method: "DELETE" });
    if (res.ok) {
      setHistory([]);
      showToast("Riwayat dibersihkan");
    }
  };

  const selectedWatchlistEntry = selectedItem
    ? watchlist.find((w) => w.uid === selectedItem.uid)
    : undefined;

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon?: React.ReactNode;
    badge?: number;
    hideLabelOnMobile?: boolean;
  }> = [
    { id: "catalog", label: "Katalog" },
    {
      id: "watchlist",
      label: "Watchlist",
      icon: <Bookmark className="h-3.5 w-3.5" />,
      badge: watchlist.length,
    },
    {
      id: "history",
      label: "Riwayat",
      icon: <History className="h-3.5 w-3.5" />,
      hideLabelOnMobile: true,
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F5] text-stone-900">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              onClick={() => setTab("catalog")}
              className="flex cursor-pointer items-center gap-2.5"
            >
              <SedutLogo size={34} rounded="full" />
              <h1 className="text-sm font-bold tracking-tight text-stone-900 sm:text-base">
                Sedut Lelang
              </h1>
            </motion.div>

            {/* Shared layoutId Tab Switcher */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <nav className="relative flex items-center gap-0.5 rounded-xl bg-stone-100/90 p-0.5 sm:gap-1 sm:p-1">
                {navItems.map((nav) => {
                  const isActive = tab === nav.id;
                  return (
                    <motion.button
                      key={nav.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => setTab(nav.id)}
                      aria-label={nav.label}
                      className={`relative z-10 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:gap-1.5 sm:px-3 ${
                        isActive
                          ? "text-stone-900"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="nav-active-tab"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 -z-10 rounded-lg bg-white shadow-2xs"
                        />
                      )}
                      {nav.icon}
                      <span className={nav.hideLabelOnMobile ? "hidden sm:inline" : ""}>
                        {nav.label}
                      </span>
                      {nav.badge != null && nav.badge > 0 && (
                        <motion.span
                          key={nav.badge}
                          initial={{ scale: 0.7 }}
                          animate={{ scale: 1 }}
                          transition={SPRING_SNAPPY}
                          className="rounded-full bg-orange-600 px-1.5 text-[10px] text-white"
                        >
                          {nav.badge}
                        </motion.span>
                      )}
                    </motion.button>
                  );
                })}
              </nav>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={SPRING_SNAPPY}
                onClick={() => {
                  setProPrefill({ keywords: query || "kabel, genset, tembaga", city });
                  setProModalOpen(true);
                }}
                aria-label="Alert WA"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 transition-colors hover:bg-orange-100 sm:px-3"
              >
                <BellRing className="h-3.5 w-3.5 text-orange-600" />
                <span className="hidden sm:inline">Alert WA</span>
              </motion.button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-3 py-3.5 sm:px-6 sm:py-6">
          <AnimatePresence mode="wait">
            {tab === "catalog" && (
              <motion.div
                key="tab-catalog"
                variants={tabContentVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-3.5 sm:space-y-5"
              >
                {/* Search & Preset Bar */}
                <motion.section
                  layout
                  transition={SPRING_SNAPPY}
                  className="rounded-xl border border-stone-200/90 bg-white p-3 shadow-2xs sm:rounded-2xl sm:p-4"
                >
                  <form onSubmit={handleSearchSubmit} className="space-y-2.5 sm:space-y-3.5">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <div className="relative min-w-0 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 sm:left-3.5" />
                        <input
                          type="text"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Cari kabel, PLN, pabrik..."
                          className="w-full rounded-xl border border-stone-300/90 bg-white py-2 pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 transition-shadow focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 sm:py-2.5 sm:pl-10 sm:pr-4 sm:text-sm"
                        />
                      </div>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => setShowFilters((v) => !v)}
                        aria-label="Filter"
                        className={`relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2.5 ${
                          showFilters || activeFilterCount > 0
                            ? "border-orange-300 bg-orange-50 text-orange-800"
                            : "border-stone-300/90 bg-white text-stone-700 hover:bg-stone-50"
                        }`}
                      >
                        <SlidersHorizontal className="h-4 w-4" />
                        <span className="hidden sm:inline">Filter</span>
                        {activeFilterCount > 0 && (
                          <motion.span
                            key={activeFilterCount}
                            initial={{ scale: 0.6 }}
                            animate={{ scale: 1 }}
                            transition={SPRING_SNAPPY}
                            className="rounded-full bg-orange-600 px-1.5 text-[10px] text-white"
                          >
                            {activeFilterCount}
                          </motion.span>
                        )}
                      </motion.button>
                      <motion.button
                        type="submit"
                        disabled={loading}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs shadow-orange-600/15 transition-colors hover:bg-orange-700 disabled:opacity-60 sm:px-5 sm:py-2.5 sm:text-sm"
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Search className="hidden h-4 w-4 sm:block" />
                        )}
                        Cari
                      </motion.button>
                    </div>

                    {/* Collapsible Advanced Filters (City, Price, Sources) */}
                    <AnimatePresence initial={false}>
                      {showFilters && (
                        <motion.div
                          key="advanced-filters"
                          layout
                          initial={{ opacity: 0, y: -8, scale: 0.99 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{
                            opacity: 0,
                            y: -6,
                            scale: 0.99,
                            transition: { duration: 0.16, ease: EASE_SMOOTH },
                          }}
                          transition={SPRING_SNAPPY}
                          className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/90 p-4"
                        >
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div>
                              <label className="block text-xs font-semibold text-stone-600">
                                Kota
                              </label>
                              <div className="relative mt-1">
                                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                                <input
                                  type="text"
                                  value={city}
                                  onChange={(e) => setCity(e.target.value)}
                                  placeholder="Bandung, Surabaya..."
                                  className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-8 pr-3 text-xs focus:border-orange-500 focus:outline-none"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-stone-600">
                                Harga Min (Rp)
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={1000000}
                                value={minPrice}
                                onChange={(e) => setMinPrice(e.target.value)}
                                placeholder="50000000"
                                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs tabular-nums focus:border-orange-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-stone-600">
                                Harga Maks (Rp)
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={1000000}
                                value={maxPrice}
                                onChange={(e) => setMaxPrice(e.target.value)}
                                placeholder="500000000"
                                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs tabular-nums focus:border-orange-500 focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mr-1 text-xs font-semibold text-stone-600">
                                Sumber
                              </span>
                              {SOURCE_ORDER.map((srcId) => {
                                const meta = AUCTION_SOURCES[srcId];
                                const active = sources.includes(srcId);
                                return (
                                  <motion.button
                                    key={srcId}
                                    type="button"
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.95 }}
                                    transition={SPRING_SNAPPY}
                                    onClick={() => toggleSource(srcId)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                      active
                                        ? "border-orange-300 bg-orange-50 text-orange-800"
                                        : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
                                    }`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full transition-colors ${
                                        active ? "bg-orange-600" : "bg-stone-300"
                                      }`}
                                    />
                                    {meta.shortName}
                                  </motion.button>
                                );
                              })}
                            </div>

                            <div className="flex items-center gap-2">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.96 }}
                                transition={SPRING_SNAPPY}
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reset
                              </motion.button>
                              <motion.button
                                type="submit"
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.96 }}
                                transition={SPRING_SNAPPY}
                                className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                              >
                                Terapkan
                              </motion.button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Radar Preset Pills with shared layoutId indicator */}
                    <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 sm:flex-wrap sm:overflow-visible">
                      {RADAR_PRESETS.map((p) => {
                        const isActive = preset === p.id && !query.trim();
                        return (
                          <motion.button
                            key={p.id}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            transition={SPRING_SNAPPY}
                            onClick={() => handlePresetClick(p.id)}
                            className={`relative z-10 shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors sm:text-xs ${
                              isActive
                                ? "text-white"
                                : "bg-stone-100 text-stone-600 hover:bg-orange-50 hover:text-orange-800"
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="active-radar-preset"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 -z-10 rounded-lg bg-stone-900"
                              />
                            )}
                            {p.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  </form>
                </motion.section>

                {/* Compact Status & Controls Bar */}
                <section className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                  <motion.div
                    layout
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px] sm:flex-wrap sm:gap-2 sm:text-xs"
                  >
                    {data?.sources.map((s) => (
                      <motion.span
                        key={s.source}
                        layout
                        variants={itemReveal}
                        title={
                          s.errorMessage ||
                          `${s.status === "live" ? "Live" : "Cache"} · ${s.itemCount} tampil (${s.totalAvailable.toLocaleString("id-ID")} total) · ${s.durationMs}ms`
                        }
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 font-medium sm:gap-1.5 sm:px-2.5 ${
                          s.status === "live"
                            ? "border-emerald-200 bg-emerald-50/90 text-emerald-800"
                            : s.status === "cached"
                              ? "border-orange-200 bg-orange-50/90 text-orange-800"
                              : "border-rose-200 bg-rose-50 text-rose-800"
                        }`}
                      >
                        {s.status === "live" ? (
                          <motion.span
                            animate={{ opacity: [1, 0.4, 1] }}
                            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                            className="inline-flex"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                          </motion.span>
                        ) : s.status === "cached" ? (
                          <Database className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                        )}
                        <span className="font-semibold">{s.sourceName}</span>
                        {s.status === "timeout" ? (
                          <span>· Timeout</span>
                        ) : s.status === "error" ? (
                          <span>· Offline</span>
                        ) : (
                          <span className="tabular-nums">
                            · {s.itemCount.toLocaleString("id-ID")}
                          </span>
                        )}
                      </motion.span>
                    ))}
                    {!data && loading && (
                      <span className="inline-flex items-center gap-1.5 text-stone-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-600" />
                        Memuat...
                      </span>
                    )}
                  </motion.div>

                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <select
                      value={sort}
                      onChange={(e) => handleSortChange(e.target.value as SortOption)}
                      aria-label="Urutan"
                      className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs font-semibold text-stone-700 focus:border-orange-500 focus:outline-none sm:flex-none sm:px-2.5"
                    >
                      <option value="relevance">Paling Relevan</option>
                      <option value="price_asc">Termurah</option>
                      <option value="price_desc">Termahal</option>
                      <option value="ending_soon">Segera Berakhir</option>
                    </select>

                    <motion.button
                      type="button"
                      disabled={loading}
                      whileHover="hover"
                      whileTap={{ scale: 0.95 }}
                      variants={{ hover: { scale: 1.02 } }}
                      transition={SPRING_SNAPPY}
                      onClick={() => runSearch({ refresh: true })}
                      title="Segarkan"
                      aria-label="Segarkan"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                    >
                      <motion.span
                        className="inline-flex"
                        variants={{ hover: { rotate: 180 } }}
                        transition={{ duration: 0.35, ease: EASE_SMOOTH }}
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                      </motion.span>
                      <span className="hidden sm:inline">Segarkan</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      disabled={!data || data.items.length === 0}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => handleExportCsv("search")}
                      title="Unduh CSV"
                      aria-label="Unduh CSV"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Unduh CSV</span>
                    </motion.button>
                  </div>
                </section>

                {/* Error State */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      key="search-error"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={TWEEN_FAST}
                      className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{error}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Loading Skeletons */}
                {loading && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={TWEEN_FAST}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
                  >
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="flex flex-row overflow-hidden rounded-xl border border-stone-200 bg-white sm:flex-col"
                      >
                        <div className="w-28 shrink-0 animate-pulse bg-stone-200/80 sm:aspect-[16/10] sm:w-full" />
                        <div className="flex-1 space-y-2.5 p-3 sm:space-y-3 sm:p-4">
                          <div className="h-3.5 w-4/5 animate-pulse rounded bg-stone-200/80 sm:h-4" />
                          <div className="h-5 w-1/2 animate-pulse rounded bg-stone-200/80 sm:h-6" />
                          <div className="h-3 w-2/3 animate-pulse rounded bg-stone-100" />
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}

                {/* Results Grid with Staggered Choreography */}
                {!loading && data && data.items.length > 0 && (
                  <>
                    <motion.div
                      key={`${data.executedAt}-${sort}`}
                      layout
                      variants={staggerContainer}
                      initial="hidden"
                      animate="visible"
                      className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
                    >
                      {data.items.map((item) => (
                        <AuctionCard
                          key={item.uid}
                          item={item}
                          isSaved={savedUidSet.has(item.uid)}
                          onSelect={setSelectedItem}
                          onToggleSave={(it) => handleToggleSave(it)}
                        />
                      ))}
                    </motion.div>

                    {/* Pagination with whileInView */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={TWEEN_FAST}
                      className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs"
                    >
                      <span className="font-medium text-stone-600">
                        Hal. <strong className="text-stone-900">{page}</strong> · {data.items.length} lot
                      </span>
                      <div className="flex items-center gap-2">
                        <motion.button
                          type="button"
                          disabled={page <= 1 || loading}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            const next = Math.max(1, page - 1);
                            setPage(next);
                            runSearch({ page: next });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          Sebelumnya
                        </motion.button>
                        <motion.button
                          type="button"
                          disabled={loading || data.items.length === 0}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            const next = page + 1;
                            setPage(next);
                            runSearch({ page: next });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                        >
                          Berikutnya
                          <ChevronRight className="h-4 w-4" />
                        </motion.button>
                      </div>
                    </motion.div>
                  </>
                )}

                {/* Empty State */}
                {!loading && data && data.items.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={TWEEN_FAST}
                    className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center"
                  >
                    <h3 className="text-sm font-bold text-stone-900">Tidak Ada Hasil</h3>
                    <p className="mt-1 text-xs text-stone-500">
                      Coba ubah kata kunci, kota, atau rentang harga.
                    </p>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_SNAPPY}
                      onClick={handleResetFilters}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Filter
                    </motion.button>
                  </motion.div>
                )}
              </motion.div>
            )}

            {tab === "watchlist" && (
              <motion.div
                key="tab-watchlist"
                variants={tabContentVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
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
              </motion.div>
            )}

            {tab === "history" && (
              <motion.div
                key="tab-history"
                variants={tabContentVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-4"
              >
                <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-stone-900">Riwayat Pencarian</h2>
                    <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800">
                      {history.length}
                    </span>
                  </div>
                  {history.length > 0 && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING_SNAPPY}
                      onClick={handleClearHistory}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Bersihkan
                    </motion.button>
                  )}
                </div>

                {history.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-xs text-stone-500">
                    Belum ada riwayat pencarian.
                  </div>
                ) : (
                  <motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white"
                  >
                    {history.map((h) => (
                      <motion.button
                        key={h.id}
                        type="button"
                        variants={itemReveal}
                        whileHover="hover"
                        whileTap={{ scale: 0.99 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => handleReplayHistory(h)}
                        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-orange-50/40"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-stone-900">
                              {h.query || "Semua Lot"}
                            </span>
                            {h.filters.category && (
                              <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                                {h.filters.category}
                              </span>
                            )}
                            {h.filters.city && (
                              <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                                {h.filters.city}
                              </span>
                            )}
                            {(h.filters.minPrice || h.filters.maxPrice) && (
                              <span className="rounded bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-800">
                                {h.filters.minPrice ? formatShortRupiah(h.filters.minPrice) : "0"}–
                                {h.filters.maxPrice ? formatShortRupiah(h.filters.maxPrice) : "Maks"}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-stone-500">
                            <Clock className="h-3 w-3" />
                            <span>{formatDateTimeId(h.createdAt)}</span>
                            <span>·</span>
                            <span>{h.resultCount} hasil</span>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-orange-700">
                          Cari
                          <motion.span
                            className="inline-flex"
                            variants={{ hover: { x: 3 } }}
                            transition={SPRING_SNAPPY}
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </motion.span>
                        </span>
                      </motion.button>
                    ))}
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Subtle Brand Footer with Profile Avatar */}
        <footer className="mt-8 border-t border-stone-200/70 bg-white/60">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-stone-500 sm:px-6">
            <div className="flex items-center gap-2">
              <SedutLogo size={22} rounded="full" className="ring-1" />
              <span className="font-semibold text-stone-700">Sedut Lelang</span>
              <span className="text-stone-300">·</span>
              <span className="text-stone-500">by Burhan Abdur Rahman</span>
            </div>
            <span>5 Sumber Live Terverifikasi</span>
          </div>
        </footer>

        {/* Detail Slide-over / Bottom Sheet */}
        <DetailDrawer
          item={selectedItem}
          isSaved={selectedItem ? savedUidSet.has(selectedItem.uid) : false}
          savedNotes={selectedWatchlistEntry?.notes ?? ""}
          onClose={() => setSelectedItem(null)}
          onToggleSave={handleToggleSave}
          onUpdateNotes={handleUpdateNotes}
          onOpenPro={(prefill) => {
            setSelectedItem(null);
            setProPrefill(prefill);
            setProModalOpen(true);
          }}
        />

        <ProModal
          open={proModalOpen}
          defaultKeywords={proPrefill.keywords}
          defaultCity={proPrefill.city}
          onClose={() => setProModalOpen(false)}
          onSuccess={(msg) => showToast(msg)}
        />

        {/* Animated Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast}
              variants={toastVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed bottom-5 right-5 z-50 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
