/**
 * Klien cloud: UI di browser/PWA → API Vercel (/api/*) → database Turso.
 * Setiap SQL diperiksa RBAC di server (server/policy.ts).
 */

import type { SessionUser } from "./services/auth";
import { normalizeStaffRole } from "./auth-roles";
import { clearSelectPersist, readSelectPersist, writeSelectPersist } from "./select-persist";

const API_BASE = "/api";
const TOKEN_KEY = "kasukretan_token";
/** Fungsi serverless bisa butuh beberapa detik saat "bangun". */
const HEALTH_TIMEOUT_MS = 15000;

export type StaffApiHealth = {
  ok: boolean;
  service?: string;
  bridge?: string;
  dbReady?: boolean;
  dbError?: string;
};

export type StaffApiProbeResult = {
  available: boolean;
  /** True jika HTTP /api/health merespons, meski DB belum siap. */
  reachable: boolean;
  dbError?: string;
};

let apiAvailable: boolean | null = null;
let probePromise: Promise<boolean> | null = null;
let lastProbe: StaffApiProbeResult | null = null;

export function getLastStaffApiProbe(): StaffApiProbeResult | null {
  return lastProbe;
}

export function getStaffToken(): string | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStaffToken(token: string | null): void {
  clearSelectCache();
  if (typeof localStorage === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearStaffSession(): void {
  setStaffToken(null);
}

/** True jika probe terakhir berhasil menjangkau API cloud. */
export function isStaffApiReady(): boolean {
  return apiAvailable === true;
}

export async function probeStaffApiHealth(force = false): Promise<StaffApiProbeResult> {
  if (!force && lastProbe && apiAvailable != null) {
    return lastProbe;
  }
  const available = await probeStaffApi(force);
  return lastProbe ?? { available, reachable: false };
}

export async function probeStaffApi(force = false): Promise<boolean> {
  if (!force && apiAvailable != null) return apiAvailable;
  if (!force && probePromise) return probePromise;

  probePromise = (async () => {
    try {
      const ctrl = new AbortController();
      const t = window.setTimeout(() => ctrl.abort(), HEALTH_TIMEOUT_MS);
      const res = await fetch(`${API_BASE}/health`, {
        method: "GET",
        signal: ctrl.signal,
        cache: "no-store",
      });
      window.clearTimeout(t);
      if (!res.ok) {
        apiAvailable = false;
        lastProbe = { available: false, reachable: false };
        return false;
      }
      const data = (await res.json()) as StaffApiHealth;
      const dbError = typeof data.dbError === "string" && data.dbError.trim() ? data.dbError.trim() : undefined;
      apiAvailable = Boolean(data.ok && data.bridge === "sqlite" && data.dbReady !== false);
      lastProbe = { available: apiAvailable, reachable: true, dbError };
      return apiAvailable;
    } catch {
      apiAvailable = false;
      lastProbe = { available: false, reachable: false };
      return false;
    } finally {
      probePromise = null;
    }
  })();

  return probePromise;
}

export const SESSION_EXPIRED_EVENT = "kasukretan:session-expired";

export async function staffApiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStaffToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: "no-store" });
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi internet.");
  }
  const refreshed = res.headers.get("X-Refresh-Token");
  if (refreshed) setStaffToken(refreshed);

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(text || `Server error HTTP ${res.status}`);
  }
  if (!res.ok) {
    const err =
      data && typeof data === "object" && "error" in data
        ? String((data as { error?: string }).error)
        : `Server error HTTP ${res.status}`;
    if (res.status === 401 && token) {
      clearStaffSession();
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }
    throw new Error(err);
  }
  return data as T;
}

type ApiUser = {
  id: string;
  username: string;
  peran: string;
  nama: string | null;
  mustChangePassword: boolean;
};

function toSessionUser(u: ApiUser): SessionUser {
  return {
    id: u.id,
    username: u.username,
    peran: normalizeStaffRole(u.peran) ?? u.peran,
    nama: u.nama,
    mustChangePassword: Boolean(u.mustChangePassword),
  };
}

export async function staffLogin(username: string, password: string): Promise<SessionUser | null> {
  try {
    const res = await staffApiFetch<{ ok: boolean; token: string; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok || !res.token || !res.user) return null;
    setStaffToken(res.token);
    return toSessionUser(res.user);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/salah/i.test(msg)) return null;
    throw e;
  }
}

/** Verifikasi password tanpa mengganti sesi yang sedang aktif. */
export async function staffVerifyPassword(username: string, password: string): Promise<SessionUser | null> {
  try {
    const res = await staffApiFetch<{ ok: boolean; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    return res.ok && res.user ? toSessionUser(res.user) : null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/salah/i.test(msg)) return null;
    throw e;
  }
}

export async function staffChangePassword(oldPassword: string, newPassword: string): Promise<SessionUser> {
  const res = await staffApiFetch<{ ok: boolean; token: string; user: ApiUser }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ oldPassword, newPassword }),
  });
  setStaffToken(res.token);
  return toSessionUser(res.user);
}

export async function staffLogout(): Promise<void> {
  if (!getStaffToken()) return;
  try {
    await staffApiFetch("/auth/logout", { method: "POST", body: "{}" });
  } catch {
    /* ignore */
  } finally {
    clearStaffSession();
  }
}

export async function staffSqlExecute(sql: string, bind: unknown[] = []): Promise<{ rowsAffected: number }> {
  return staffApiFetch("/sql/execute", {
    method: "POST",
    body: JSON.stringify({ sql, bind }),
  });
}

export type SqlStatement = { sql: string; bind?: unknown[] };

/** Beberapa perintah tulis dalam satu transaksi di server (semua atau tidak sama sekali). */
export async function staffSqlBatch(statements: SqlStatement[]): Promise<{ rowsAffected: number }[]> {
  if (statements.length === 0) return [];
  const res = await staffApiFetch<{ results: { rowsAffected: number }[] }>("/sql/batch", {
    method: "POST",
    body: JSON.stringify({
      statements: statements.map((s) => ({ sql: s.sql, bind: s.bind ?? [] })),
    }),
  });
  return res.results;
}

export async function staffSqlSelect<T>(sql: string, bind: unknown[] = []): Promise<T> {
  return staffApiFetch<T>("/sql/select", {
    method: "POST",
    body: JSON.stringify({ sql, bind }),
  });
}

export async function staffSqlSelectBatch(queries: { sql: string; bind: unknown[] }[]): Promise<unknown[]> {
  if (queries.length === 0) return [];
  if (queries.length === 1) {
    return [await staffSqlSelect(queries[0].sql, queries[0].bind)];
  }
  const res = await staffApiFetch<{ results: unknown[] }>("/sql/select-batch", {
    method: "POST",
    body: JSON.stringify({ queries }),
  });
  return res.results;
}

/**
 * Query identik dalam jendela singkat memakai satu respons; Promise.all digabung
 * jadi satu HTTP batch. Hasil disimpan (sessionStorage / IndexedDB).
 * Persist yang masih “segar” tidak memicu revalidate ke Turso (hemat rows read);
 * setelah itu stale-while-revalidate. Setiap perintah tulis mengosongkan cache.
 */
const SELECT_FRESH_MS = 60_000;
/** Jangan hit Turso lagi jika persist lebih muda dari ini. */
const SELECT_SKIP_REVALIDATE_MS = 2 * 60_000;
const SELECT_PERSIST_MS = 5 * 60_000;

const selectCache = new Map<string, { at: number; promise: Promise<unknown> }>();

type PendingSelect = {
  key: string;
  sql: string;
  bind: unknown[];
  resolve: (rows: unknown) => void;
  reject: (err: unknown) => void;
};

let pendingBatch: PendingSelect[] | null = null;
let batchFlushScheduled = false;

function selectCacheKey(sql: string, bind: unknown[]): string {
  return `${sql}\u0000${JSON.stringify(bind)}`;
}

export function clearSelectCache(): void {
  selectCache.clear();
  clearSelectPersist();
  if (pendingBatch?.length) {
    const abandoned = pendingBatch;
    pendingBatch = null;
    batchFlushScheduled = false;
    for (const item of abandoned) {
      item.reject(new Error("Cache SELECT dikosongkan"));
    }
  } else {
    pendingBatch = null;
    batchFlushScheduled = false;
  }
}

function pruneFreshCache(now: number): void {
  for (const [k, v] of selectCache) {
    if (now - v.at > SELECT_FRESH_MS) selectCache.delete(k);
  }
}

async function flushSelectBatch(): Promise<void> {
  const batch = pendingBatch;
  pendingBatch = null;
  batchFlushScheduled = false;
  if (!batch?.length) return;

  /** Dedup query identik dalam batch yang sama. */
  const uniqueOrder: { key: string; sql: string; bind: unknown[] }[] = [];
  const keyToIndex = new Map<string, number>();
  for (const item of batch) {
    if (!keyToIndex.has(item.key)) {
      keyToIndex.set(item.key, uniqueOrder.length);
      uniqueOrder.push({ key: item.key, sql: item.sql, bind: item.bind });
    }
  }

  try {
    const results = await staffSqlSelectBatch(
      uniqueOrder.map((q) => ({ sql: q.sql, bind: q.bind }))
    );
    await Promise.all(
      uniqueOrder.map((q, i) => writeSelectPersist(q.key, results[i]))
    );
    for (const item of batch) {
      const idx = keyToIndex.get(item.key)!;
      item.resolve(results[idx]);
    }
  } catch (err) {
    for (const item of batch) item.reject(err);
  }
}

function scheduleSelectNetwork(key: string, sql: string, bind: unknown[]): Promise<unknown> {
  const promise = new Promise<unknown>((resolve, reject) => {
    if (!pendingBatch) pendingBatch = [];
    pendingBatch.push({ key, sql, bind, resolve, reject });
    if (!batchFlushScheduled) {
      batchFlushScheduled = true;
      queueMicrotask(() => {
        void flushSelectBatch();
      });
    }
  });
  const entry = { at: Date.now(), promise };
  selectCache.set(key, entry);
  promise.catch(() => {
    if (selectCache.get(key)?.promise === promise) selectCache.delete(key);
  });
  return promise;
}

function cachedSelect<T>(sql: string, bind: unknown[]): Promise<T> {
  const key = selectCacheKey(sql, bind);
  const now = Date.now();
  pruneFreshCache(now);

  const hit = selectCache.get(key);
  if (hit && now - hit.at <= SELECT_FRESH_MS) {
    return hit.promise.then((rows) => structuredClone(rows) as T);
  }

  return (async () => {
    const persisted = await readSelectPersist(key);
    if (persisted) {
      const age = Date.now() - persisted.at;
      if (age <= SELECT_SKIP_REVALIDATE_MS) {
        /* Masih segar — jangan konsumsi kuota Turso. */
        const entry = { at: Date.now(), promise: Promise.resolve(persisted.rows) };
        selectCache.set(key, entry);
        return structuredClone(persisted.rows) as T;
      }
      if (age <= SELECT_PERSIST_MS) {
        /* Stale-while-revalidate: tampilkan cache, perbarui di belakang. */
        void scheduleSelectNetwork(key, sql, bind);
        return structuredClone(persisted.rows) as T;
      }
    }
    return structuredClone(await scheduleSelectNetwork(key, sql, bind)) as T;
  })();
}

/** Database adapter HTTP — bentuk sama dengan desktop SQL IPC. */
export class StaffApiDatabase {
  static async load(_dbPath?: string): Promise<StaffApiDatabase> {
    const ok = await probeStaffApi(true);
    if (!ok) {
      throw new Error("Server tidak dapat dijangkau. Periksa koneksi internet lalu coba lagi.");
    }
    return new StaffApiDatabase();
  }

  async execute(sql: string, bind?: unknown[]): Promise<{ rowsAffected: number }> {
    clearSelectCache();
    try {
      return await staffSqlExecute(sql, bind ?? []);
    } finally {
      clearSelectCache();
    }
  }

  async batch(statements: SqlStatement[]): Promise<{ rowsAffected: number }[]> {
    clearSelectCache();
    try {
      return await staffSqlBatch(statements);
    } finally {
      clearSelectCache();
    }
  }

  async select<T>(sql: string, bind?: unknown[]): Promise<T> {
    return cachedSelect<T>(sql, bind ?? []);
  }

  async close(): Promise<void> {
    /* no-op — koneksi di server */
  }
}
