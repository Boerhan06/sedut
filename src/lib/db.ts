import fs from "node:fs";
import path from "node:path";
import type {
  AuctionItem,
  AuctionSourceId,
  PriceHistoryPoint,
  SearchHistoryEntry,
  WatchlistEntry,
} from "./types";

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? "/tmp" : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "sedut.db");

interface SqliteStatement {
  get(...args: unknown[]): unknown;
  all(...args: unknown[]): unknown[];
  run(...args: unknown[]): { changes?: number | bigint };
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}

let dbInstance: SqliteDatabase | null = null;
let dbUnavailable = false;

// Graceful in-memory fallback if node:sqlite is unavailable in a serverless runtime
const memCache = new Map<
  string,
  { items: AuctionItem[]; totalAvailable: number; fetchedAt: number }
>();
const memWatchlist = new Map<string, WatchlistEntry>();
const memHistory: SearchHistoryEntry[] = [];
let memHistorySeq = 1;

export interface AlertSubscription {
  id: number;
  name: string;
  email: string;
  whatsapp: string;
  keywords: string;
  city: string;
  maxBudget: string;
  plan: "pro_monthly" | "business";
  paymentStatus: "pending" | "paid";
  mayarTransactionId?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

const memAlerts: AlertSubscription[] = [];
let memAlertSeq = 1;

function getDb(): SqliteDatabase | null {
  if (dbUnavailable) return null;
  if (dbInstance) return dbInstance;

  try {
    // Load node:sqlite dynamically so bundlers & older Node runtimes never fail
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const dynamicRequire = Function("return require")() as NodeRequire;
    const { DatabaseSync } = dynamicRequire("node:sqlite") as {
      DatabaseSync: new (filename: string) => SqliteDatabase;
    };

    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const db = new DatabaseSync(DB_PATH);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS search_cache (
        cache_key TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        total_available INTEGER NOT NULL DEFAULT 0,
        fetched_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS watchlist (
        uid TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        external_id TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT,
        price_limit INTEGER NOT NULL,
        initial_price_limit INTEGER NOT NULL,
        deposit_amount INTEGER,
        location TEXT NOT NULL,
        organizer TEXT NOT NULL,
        end_date TEXT,
        status TEXT NOT NULL,
        thumbnail_url TEXT,
        source_url TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        saved_at TEXT NOT NULL,
        last_checked_at TEXT NOT NULL,
        last_check_status TEXT NOT NULL DEFAULT 'ok',
        last_check_message TEXT
      );

      CREATE TABLE IF NOT EXISTS price_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL,
        price_limit INTEGER NOT NULL,
        status TEXT NOT NULL,
        checked_at TEXT NOT NULL,
        FOREIGN KEY (uid) REFERENCES watchlist(uid) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS search_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        query TEXT NOT NULL,
        filters_json TEXT NOT NULL,
        result_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS alert_subscribers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        whatsapp TEXT NOT NULL,
        keywords TEXT NOT NULL,
        city TEXT NOT NULL DEFAULT '',
        max_budget TEXT NOT NULL DEFAULT '',
        plan TEXT NOT NULL DEFAULT 'pro_monthly',
        payment_status TEXT NOT NULL DEFAULT 'pending',
        mayar_transaction_id TEXT,
        paid_at TEXT,
        created_at TEXT NOT NULL
      );
    `);

    // Safe additive migrations for existing local SQLite databases
    for (const alterSql of [
      "ALTER TABLE alert_subscribers ADD COLUMN email TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE alert_subscribers ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'pending'",
      "ALTER TABLE alert_subscribers ADD COLUMN mayar_transaction_id TEXT",
      "ALTER TABLE alert_subscribers ADD COLUMN paid_at TEXT",
    ]) {
      try {
        db.exec(alterSql);
      } catch {
        // column already exists
      }
    }

    dbInstance = db;
    return db;
  } catch {
    dbUnavailable = true;
    return null;
  }
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function getCachedSourceResult(
  cacheKey: string,
  allowStale = false
): { items: AuctionItem[]; totalAvailable: number; fetchedAt: number; isStale: boolean } | null {
  const db = getDb();
  if (!db) {
    const hit = memCache.get(cacheKey);
    if (!hit) return null;
    const isStale = Date.now() - hit.fetchedAt > CACHE_TTL_MS;
    if (isStale && !allowStale) return null;
    return { ...hit, isStale };
  }

  const row = db
    .prepare(
      "SELECT payload_json, total_available, fetched_at FROM search_cache WHERE cache_key = ?"
    )
    .get(cacheKey) as
    | { payload_json: string; total_available: number; fetched_at: number }
    | undefined;

  if (!row) return null;
  const age = Date.now() - row.fetched_at;
  const isStale = age > CACHE_TTL_MS;
  if (isStale && !allowStale) return null;

  try {
    const items = JSON.parse(row.payload_json) as AuctionItem[];
    return {
      items,
      totalAvailable: row.total_available,
      fetchedAt: row.fetched_at,
      isStale,
    };
  } catch {
    return null;
  }
}

export function setCachedSourceResult(
  cacheKey: string,
  source: AuctionSourceId,
  items: AuctionItem[],
  totalAvailable: number
): void {
  const db = getDb();
  if (!db) {
    memCache.set(cacheKey, { items, totalAvailable, fetchedAt: Date.now() });
    return;
  }

  db.prepare(
    `INSERT INTO search_cache (cache_key, source, payload_json, total_available, fetched_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       payload_json = excluded.payload_json,
       total_available = excluded.total_available,
       fetched_at = excluded.fetched_at`
  ).run(cacheKey, source, JSON.stringify(items), totalAvailable, Date.now());
}

export function listWatchlist(): WatchlistEntry[] {
  const db = getDb();
  if (!db) {
    return Array.from(memWatchlist.values()).sort((a, b) =>
      b.savedAt.localeCompare(a.savedAt)
    );
  }

  const rows = db
    .prepare("SELECT * FROM watchlist ORDER BY saved_at DESC")
    .all() as Array<Record<string, unknown>>;

  const historyStmt = db.prepare(
    "SELECT id, uid, price_limit, status, checked_at FROM price_history WHERE uid = ? ORDER BY checked_at DESC LIMIT 10"
  );

  return rows.map((r) => {
    const uid = String(r.uid);
    const histRows = historyStmt.all(uid) as Array<Record<string, unknown>>;
    const priceHistory: PriceHistoryPoint[] = histRows.map((h) => ({
      id: Number(h.id),
      uid: String(h.uid),
      priceLimit: Number(h.price_limit),
      status: String(h.status),
      checkedAt: String(h.checked_at),
    }));

    return {
      uid,
      source: r.source as AuctionSourceId,
      externalId: String(r.external_id),
      title: String(r.title),
      category: r.category ? String(r.category) : null,
      priceLimit: Number(r.price_limit),
      initialPriceLimit: Number(r.initial_price_limit),
      depositAmount: r.deposit_amount != null ? Number(r.deposit_amount) : null,
      location: String(r.location),
      organizer: String(r.organizer),
      endDate: r.end_date ? String(r.end_date) : null,
      status: String(r.status),
      thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : null,
      sourceUrl: String(r.source_url),
      notes: String(r.notes ?? ""),
      savedAt: String(r.saved_at),
      lastCheckedAt: String(r.last_checked_at),
      lastCheckStatus: (r.last_check_status as WatchlistEntry["lastCheckStatus"]) ?? "ok",
      lastCheckMessage: r.last_check_message ? String(r.last_check_message) : null,
      priceHistory,
    };
  });
}

export function upsertWatchlistItem(item: AuctionItem, notes = ""): WatchlistEntry {
  const db = getDb();
  const now = new Date().toISOString();

  if (!db) {
    const existing = memWatchlist.get(item.uid);
    const entry: WatchlistEntry = {
      uid: item.uid,
      source: item.source,
      externalId: item.externalId,
      title: item.title,
      category: item.category ?? null,
      priceLimit: item.priceLimit,
      initialPriceLimit: existing?.initialPriceLimit ?? item.priceLimit,
      depositAmount: item.depositAmount ?? null,
      location: item.location,
      organizer: item.organizer,
      endDate: item.endDate ?? null,
      status: item.status,
      thumbnailUrl: item.thumbnailUrl ?? null,
      sourceUrl: item.sourceUrl,
      notes: notes || existing?.notes || "",
      savedAt: existing?.savedAt ?? now,
      lastCheckedAt: now,
      lastCheckStatus: existing?.lastCheckStatus ?? "ok",
      lastCheckMessage: existing?.lastCheckMessage ?? "Tersimpan dari data live",
      priceHistory: existing?.priceHistory ?? [
        { id: 1, uid: item.uid, priceLimit: item.priceLimit, status: item.status, checkedAt: now },
      ],
    };
    memWatchlist.set(item.uid, entry);
    return entry;
  }

  const existing = db
    .prepare("SELECT uid, notes, initial_price_limit, saved_at FROM watchlist WHERE uid = ?")
    .get(item.uid) as
    | { uid: string; notes: string; initial_price_limit: number; saved_at: string }
    | undefined;

  if (existing) {
    db.prepare(
      `UPDATE watchlist SET
        title = ?, category = ?, price_limit = ?, deposit_amount = ?,
        location = ?, organizer = ?, end_date = ?, status = ?,
        thumbnail_url = ?, source_url = ?, notes = ?, last_checked_at = ?
       WHERE uid = ?`
    ).run(
      item.title,
      item.category ?? null,
      item.priceLimit,
      item.depositAmount ?? null,
      item.location,
      item.organizer,
      item.endDate ?? null,
      item.status,
      item.thumbnailUrl ?? null,
      item.sourceUrl,
      notes || existing.notes,
      now,
      item.uid
    );
  } else {
    db.prepare(
      `INSERT INTO watchlist (
        uid, source, external_id, title, category, price_limit, initial_price_limit,
        deposit_amount, location, organizer, end_date, status, thumbnail_url,
        source_url, notes, saved_at, last_checked_at, last_check_status, last_check_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ok', 'Tersimpan dari data live')`
    ).run(
      item.uid,
      item.source,
      item.externalId,
      item.title,
      item.category ?? null,
      item.priceLimit,
      item.priceLimit,
      item.depositAmount ?? null,
      item.location,
      item.organizer,
      item.endDate ?? null,
      item.status,
      item.thumbnailUrl ?? null,
      item.sourceUrl,
      notes,
      now,
      now
    );

    db.prepare(
      "INSERT INTO price_history (uid, price_limit, status, checked_at) VALUES (?, ?, ?, ?)"
    ).run(item.uid, item.priceLimit, item.status, now);
  }

  return listWatchlist().find((w) => w.uid === item.uid)!;
}

export function updateWatchlistNotes(uid: string, notes: string): boolean {
  const db = getDb();
  if (!db) {
    const existing = memWatchlist.get(uid);
    if (!existing) return false;
    memWatchlist.set(uid, { ...existing, notes });
    return true;
  }

  const res = db
    .prepare("UPDATE watchlist SET notes = ? WHERE uid = ?")
    .run(notes, uid);
  return Number(res.changes) > 0;
}

export function removeWatchlistItem(uid: string): boolean {
  const db = getDb();
  if (!db) {
    return memWatchlist.delete(uid);
  }
  const res = db.prepare("DELETE FROM watchlist WHERE uid = ?").run(uid);
  return Number(res.changes) > 0;
}

export function recordWatchlistRecheck(
  uid: string,
  update: {
    priceLimit?: number;
    status?: string;
    endDate?: string | null;
    lastCheckStatus: WatchlistEntry["lastCheckStatus"];
    lastCheckMessage: string;
  }
): void {
  const db = getDb();
  const now = new Date().toISOString();

  if (!db) {
    const current = memWatchlist.get(uid);
    if (!current) return;
    const nextPrice = update.priceLimit ?? current.priceLimit;
    const nextStatus = update.status ?? current.status;
    const nextHistory = [...(current.priceHistory ?? [])];
    if (nextPrice !== current.priceLimit || nextStatus !== current.status) {
      nextHistory.unshift({
        id: nextHistory.length + 1,
        uid,
        priceLimit: nextPrice,
        status: nextStatus,
        checkedAt: now,
      });
    }
    memWatchlist.set(uid, {
      ...current,
      priceLimit: nextPrice,
      status: nextStatus,
      endDate: update.endDate !== undefined ? update.endDate : current.endDate,
      lastCheckedAt: now,
      lastCheckStatus: update.lastCheckStatus,
      lastCheckMessage: update.lastCheckMessage,
      priceHistory: nextHistory.slice(0, 10),
    });
    return;
  }

  const current = db
    .prepare("SELECT price_limit, status, end_date FROM watchlist WHERE uid = ?")
    .get(uid) as
    | { price_limit: number; status: string; end_date: string | null }
    | undefined;
  if (!current) return;

  const nextPrice = update.priceLimit ?? current.price_limit;
  const nextStatus = update.status ?? current.status;
  const nextEndDate = update.endDate !== undefined ? update.endDate : current.end_date;

  db.prepare(
    `UPDATE watchlist SET
      price_limit = ?,
      status = ?,
      end_date = ?,
      last_checked_at = ?,
      last_check_status = ?,
      last_check_message = ?
     WHERE uid = ?`
  ).run(
    nextPrice,
    nextStatus,
    nextEndDate,
    now,
    update.lastCheckStatus,
    update.lastCheckMessage,
    uid
  );

  if (nextPrice !== current.price_limit || nextStatus !== current.status) {
    db.prepare(
      "INSERT INTO price_history (uid, price_limit, status, checked_at) VALUES (?, ?, ?, ?)"
    ).run(uid, nextPrice, nextStatus, now);
  }
}

export function saveSearchHistory(
  query: string,
  filters: SearchHistoryEntry["filters"],
  resultCount: number
): void {
  const trimmed = query.trim();
  if (!trimmed && !filters.category && !filters.city && !filters.minPrice && !filters.maxPrice) {
    return;
  }
  const now = new Date().toISOString();
  const db = getDb();

  if (!db) {
    const latest = memHistory[0];
    if (latest && latest.query === trimmed && JSON.stringify(latest.filters) === JSON.stringify(filters)) {
      latest.resultCount = resultCount;
      latest.createdAt = now;
      return;
    }
    memHistory.unshift({
      id: memHistorySeq++,
      query: trimmed,
      filters,
      resultCount,
      createdAt: now,
    });
    if (memHistory.length > 30) memHistory.length = 30;
    return;
  }

  const filtersJson = JSON.stringify(filters);
  const latest = db
    .prepare("SELECT id, query, filters_json FROM search_history ORDER BY id DESC LIMIT 1")
    .get() as { id: number; query: string; filters_json: string } | undefined;

  if (latest && latest.query === trimmed && latest.filters_json === filtersJson) {
    db.prepare("UPDATE search_history SET result_count = ?, created_at = ? WHERE id = ?").run(
      resultCount,
      now,
      latest.id
    );
    return;
  }

  db.prepare(
    "INSERT INTO search_history (query, filters_json, result_count, created_at) VALUES (?, ?, ?, ?)"
  ).run(trimmed, filtersJson, resultCount, now);

  db.prepare(
    "DELETE FROM search_history WHERE id NOT IN (SELECT id FROM search_history ORDER BY id DESC LIMIT 30)"
  ).run();
}

export function listSearchHistory(): SearchHistoryEntry[] {
  const db = getDb();
  if (!db) {
    return memHistory.slice(0, 20);
  }

  const rows = db
    .prepare("SELECT * FROM search_history ORDER BY id DESC LIMIT 20")
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    query: String(r.query),
    filters: JSON.parse(String(r.filters_json)),
    resultCount: Number(r.result_count),
    createdAt: String(r.created_at),
  }));
}

export function clearSearchHistory(): void {
  const db = getDb();
  if (!db) {
    memHistory.length = 0;
    return;
  }
  db.prepare("DELETE FROM search_history").run();
}

export function saveAlertSubscription(input: {
  name: string;
  email?: string;
  whatsapp: string;
  keywords: string;
  city?: string;
  maxBudget?: string;
  plan?: "pro_monthly" | "business";
  mayarTransactionId?: string | null;
}): AlertSubscription {
  const now = new Date().toISOString();
  const plan = input.plan ?? "pro_monthly";
  const email = (input.email ?? "").trim().toLowerCase();
  const city = (input.city ?? "").trim();
  const maxBudget = (input.maxBudget ?? "").replace(/\D/g, "");
  const txId = input.mayarTransactionId ?? null;
  const db = getDb();

  if (!db) {
    const entry: AlertSubscription = {
      id: memAlertSeq++,
      name: input.name.trim(),
      email,
      whatsapp: input.whatsapp.trim(),
      keywords: input.keywords.trim(),
      city,
      maxBudget,
      plan,
      paymentStatus: "pending",
      mayarTransactionId: txId,
      paidAt: null,
      createdAt: now,
    };
    memAlerts.unshift(entry);
    return entry;
  }

  db.prepare(
    `INSERT INTO alert_subscribers (
      name, email, whatsapp, keywords, city, max_budget, plan,
      payment_status, mayar_transaction_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
  ).run(
    input.name.trim(),
    email,
    input.whatsapp.trim(),
    input.keywords.trim(),
    city,
    maxBudget,
    plan,
    txId,
    now
  );

  const latest = db
    .prepare("SELECT * FROM alert_subscribers ORDER BY id DESC LIMIT 1")
    .get() as Record<string, unknown>;

  return {
    id: Number(latest.id),
    name: String(latest.name),
    email: String(latest.email ?? ""),
    whatsapp: String(latest.whatsapp),
    keywords: String(latest.keywords),
    city: String(latest.city ?? ""),
    maxBudget: String(latest.max_budget ?? ""),
    plan: (latest.plan as AlertSubscription["plan"]) ?? "pro_monthly",
    paymentStatus: (latest.payment_status as AlertSubscription["paymentStatus"]) ?? "pending",
    mayarTransactionId: latest.mayar_transaction_id ? String(latest.mayar_transaction_id) : null,
    paidAt: latest.paid_at ? String(latest.paid_at) : null,
    createdAt: String(latest.created_at),
  };
}

export function attachMayarTransaction(subscriptionId: number, transactionId: string): void {
  const db = getDb();
  if (!db) {
    const hit = memAlerts.find((a) => a.id === subscriptionId);
    if (hit) hit.mayarTransactionId = transactionId;
    return;
  }
  db.prepare("UPDATE alert_subscribers SET mayar_transaction_id = ? WHERE id = ?").run(
    transactionId,
    subscriptionId
  );
}

export function markAlertSubscriptionPaid(match: {
  transactionId?: string | null;
  email?: string | null;
  mobile?: string | null;
}): boolean {
  const now = new Date().toISOString();
  const db = getDb();
  const emailLower = (match.email ?? "").trim().toLowerCase();
  const mobileClean = (match.mobile ?? "").replace(/\D/g, "");

  if (!db) {
    const hit = memAlerts.find(
      (a) =>
        (match.transactionId && a.mayarTransactionId === match.transactionId) ||
        (emailLower && a.email === emailLower) ||
        (mobileClean && a.whatsapp.replace(/\D/g, "").endsWith(mobileClean.slice(-9)))
    );
    if (!hit) return false;
    hit.paymentStatus = "paid";
    hit.paidAt = now;
    if (match.transactionId) hit.mayarTransactionId = match.transactionId;
    return true;
  }

  if (match.transactionId) {
    const r = db
      .prepare(
        "UPDATE alert_subscribers SET payment_status = 'paid', paid_at = ? WHERE mayar_transaction_id = ?"
      )
      .run(now, match.transactionId);
    if (Number(r.changes) > 0) return true;
  }

  if (emailLower) {
    const r = db
      .prepare(
        `UPDATE alert_subscribers SET payment_status = 'paid', paid_at = ?, mayar_transaction_id = COALESCE(mayar_transaction_id, ?)
         WHERE id = (SELECT id FROM alert_subscribers WHERE lower(email) = ? ORDER BY id DESC LIMIT 1)`
      )
      .run(now, match.transactionId ?? null, emailLower);
    if (Number(r.changes) > 0) return true;
  }

  if (mobileClean.length >= 9) {
    const tail = `%${mobileClean.slice(-9)}`;
    const r = db
      .prepare(
        `UPDATE alert_subscribers SET payment_status = 'paid', paid_at = ?, mayar_transaction_id = COALESCE(mayar_transaction_id, ?)
         WHERE id = (SELECT id FROM alert_subscribers WHERE whatsapp LIKE ? ORDER BY id DESC LIMIT 1)`
      )
      .run(now, match.transactionId ?? null, tail);
    if (Number(r.changes) > 0) return true;
  }

  return false;
}

export function listAlertSubscriptions(): AlertSubscription[] {
  const db = getDb();
  if (!db) return memAlerts.slice(0, 50);

  const rows = db
    .prepare("SELECT * FROM alert_subscribers ORDER BY id DESC LIMIT 50")
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    email: String(r.email ?? ""),
    whatsapp: String(r.whatsapp),
    keywords: String(r.keywords),
    city: String(r.city ?? ""),
    maxBudget: String(r.max_budget ?? ""),
    plan: (r.plan as AlertSubscription["plan"]) ?? "pro_monthly",
    paymentStatus: (r.payment_status as AlertSubscription["paymentStatus"]) ?? "pending",
    mayarTransactionId: r.mayar_transaction_id ? String(r.mayar_transaction_id) : null,
    paidAt: r.paid_at ? String(r.paid_at) : null,
    createdAt: String(r.created_at),
  }));
}
