import type { IncomingMessage, ServerResponse } from "node:http";
import {
  HttpError,
  changeOwnPassword,
  loginWithPassword,
  resolveSession,
  signToken,
  type PublicUser,
} from "./auth.js";
import { dbBatchWrite, dbExecute, dbSelect, getClient, type DbTiming } from "./db.js";
import { ensureServerMigrations, resetServerMigrations } from "./ensure-migrations.js";
import { executePetugasPaymentWrite } from "./petugas-guard.js";
import { buildPaketLapangan } from "./petugas-paket.js";
import { authorizeSql, type PetugasGuard } from "./policy.js";
import { samarkanBaris } from "./pii-mask.js";
import {
  SCHEMA_OBJECTS_SQL,
  assertNotLocked,
  beginRestore,
  endRestore,
  finishRestore,
  holdsRestoreLock,
  restoreRows,
  restoreStatus,
} from "./restore.js";
import { convertSql, isMultiStatement, toJsonValue } from "./sql-convert.js";
import { isKkScanConfigured, kkScanModel, scanKkWithOpenRouter } from "./kk-scan.js";
import { isKtpScanConfigured, ktpScanModel, scanKtpWithOpenRouter } from "./ktp-scan.js";
import {
  handlePortalAuthedRoute,
  handlePortalLoginRoute,
  handlePortalSyncPush,
} from "./portal-routes.js";
import { handlePublikCekTunggakanRoute } from "./publik-cek-tunggakan.js";
import { handlePublikCekPetugasRoute } from "./publik-cek-petugas.js";
import { ingatPetugasSetor, setoranIngatStatus } from "./setoran-ingat.js";
import { isFonnteConfigured } from "./fonnte.js";
import {
  catatLoginBerhasil,
  catatLoginGagal,
  cekBolehLogin,
  clientIp,
  kunciLoginStaf,
} from "./login-throttle.js";

type ApiRequest = IncomingMessage & { body?: unknown };

/** Batas aman di bawah limit respons fungsi Vercel (4,5 MB). */
const DUMP_MAX_BYTES = 3 * 1024 * 1024;
const DUMP_PAGE_ROWS = 200;
/** Batas perintah dalam satu transaksi sql/batch. */
const MAX_BATCH_WRITES = 500;

function send(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(body);
}

async function readBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") return req.body ? JSON.parse(req.body) : {};
    if (Buffer.isBuffer(req.body)) return req.body.length ? JSON.parse(req.body.toString("utf8")) : {};
    return (req.body ?? {}) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function routePath(req: ApiRequest): string {
  const url = new URL(req.url ?? "/", "http://localhost");
  const fromQuery = url.searchParams.get("path");
  const raw = fromQuery ?? url.pathname.replace(/^\/api\/?/, "");
  return raw.replace(/^\/+|\/+$/g, "");
}

async function requireUser(req: ApiRequest, res: ServerResponse): Promise<PublicUser> {
  const header = String(req.headers.authorization ?? "");
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const session = token ? await resolveSession(token) : null;
  if (!session) throw new HttpError(401, "Sesi berakhir. Silakan masuk ulang.");
  if (session.refreshedToken) res.setHeader("X-Refresh-Token", session.refreshedToken);
  return session.user;
}

function requireAdmin(user: PublicUser): void {
  if (user.peran !== "admin") throw new HttpError(403, "Hanya administrator.");
}

async function objectExists(type: string, name: string): Promise<boolean> {
  const rows = await dbSelect(`SELECT 1 AS ok FROM sqlite_master WHERE type = ? AND lower(name) = ?`, [
    type,
    name.toLowerCase(),
  ]);
  return rows.length > 0;
}

async function authorizeOrThrow(
  user: PublicUser,
  sql: string
): Promise<"run" | "noop" | { guard: PetugasGuard }> {
  const decision = authorizeSql(user.peran, sql);
  if (!decision.allow) throw new HttpError(403, decision.reason);
  if (decision.ensureExists) {
    if (await objectExists(decision.ensureExists.type, decision.ensureExists.name)) return "noop";
    throw new HttpError(403, "Struktur database belum lengkap. Minta admin menjalankan npm run db:init.");
  }
  if (decision.petugasGuard) return { guard: decision.petugasGuard };
  return "run";
}

function sqlFromBody(body: Record<string, unknown>): { sql: string; bind: unknown[] } {
  const sql = String(body.sql ?? "");
  if (!sql.trim()) throw new HttpError(400, "SQL kosong");
  return { sql, bind: Array.isArray(body.bind) ? body.bind : [] };
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

async function handleRoute(path: string, req: ApiRequest, res: ServerResponse): Promise<void> {
  const method = (req.method ?? "GET").toUpperCase();

  if (path === "health" && method === "GET") {
    // Health harus cepat & selalu 200 JSON — jangan jalankan migrasi di sini
    // (migrasi bisa hang / timeout → Vercel FUNCTION_INVOCATION_FAILED).
    let dbReady = false;
    let dbError: string | undefined;
    try {
      const timing: DbTiming = { ms: 0, attempts: 0 };
      await dbSelect("SELECT 1 AS ok", undefined, timing);
      dbReady = true;
      res.setHeader("Server-Timing", `db;dur=${timing.ms};desc="${timing.attempts}x"`);
    } catch (err) {
      console.error("[health] database:", err);
      dbError = (err instanceof Error ? err.message : String(err)).replace(/eyJ[\w.-]+/g, "***");
    }
    send(res, 200, {
      ok: true,
      service: "kasukretan-pwa",
      bridge: "sqlite",
      dbReady,
      dbError,
      kkScan: { configured: isKkScanConfigured(), engine: isKkScanConfigured() ? "openrouter" : null },
      fonnte: { configured: isFonnteConfigured() },
    });
    return;
  }

  if (path === "auth/login" && method === "POST") {
    const body = await readBody(req);
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    if (!username || !password) throw new HttpError(400, "Username dan password wajib.");
    const kunci = kunciLoginStaf(username, clientIp(req.headers, req.socket?.remoteAddress));
    await cekBolehLogin(kunci);
    const user = await loginWithPassword(username, password);
    if (!user) {
      await catatLoginGagal(kunci);
      throw new HttpError(401, "Username atau password salah");
    }
    await catatLoginBerhasil(kunci);
    send(res, 200, { ok: true, token: signToken(user), user });
    return;
  }

  if (path === "auth/logout" && method === "POST") {
    send(res, 200, { ok: true });
    return;
  }

  // Skema cloud perlu mutakhir sebelum login/portal/publik/sync.
  if (
    path.startsWith("portal/") ||
    path.startsWith("publik/") ||
    path === "sync/portal/push"
  ) {
    await ensureServerMigrations();
  }

  if (
    await handlePublikCekTunggakanRoute(path, method, req, (status, data) => send(res, status, data))
  ) {
    return;
  }

  if (
    await handlePublikCekPetugasRoute(path, method, req, (status, data) => send(res, status, data))
  ) {
    return;
  }

  if (
    await handlePortalLoginRoute(
      path,
      method,
      () => readBody(req),
      (status, data) => send(res, status, data),
      clientIp(req.headers, req.socket?.remoteAddress)
    )
  ) {
    return;
  }

  if (
    await handlePortalAuthedRoute(
      path,
      method,
      req,
      (status, data) => send(res, status, data),
      () => readBody(req),
      clientIp(req.headers, req.socket?.remoteAddress)
    )
  ) {
    return;
  }

  const user = await requireUser(req, res);
  // Pastikan kolom/skema cloud (Turso) sudah mutakhir sebelum SQL klien jalan.
  await ensureServerMigrations();

  if (path === "sync/portal/push" && method === "POST") {
    requireAdmin(user);
    if (await handlePortalSyncPush(path, method, () => readBody(req), (status, data) => send(res, status, data))) {
      return;
    }
  }

  if (path === "auth/me" && method === "GET") {
    send(res, 200, { ok: true, user });
    return;
  }

  if (path === "auth/change-password" && method === "POST") {
    const body = await readBody(req);
    const fresh = await changeOwnPassword(
      user.id,
      String(body.oldPassword ?? ""),
      String(body.newPassword ?? "")
    );
    send(res, 200, { ok: true, token: signToken(fresh), user: fresh });
    return;
  }

  /** Paket data untuk pengumpulan offline (petugas lapangan). */
  if (path === "petugas/paket-lapangan" && method === "GET") {
    await ensureServerMigrations();
    send(res, 200, { ok: true, paket: await buildPaketLapangan(user) });
    return;
  }

  /** Status mesin scan KK cepat (OpenRouter Vision). */
  if (path === "kk-scan/status" && method === "GET") {
    send(res, 200, {
      ok: true,
      configured: isKkScanConfigured(),
      engine: isKkScanConfigured() ? "openrouter" : null,
      model: isKkScanConfigured() ? kkScanModel() : null,
    });
    return;
  }

  /** Status pengingat setor via Fonnte. */
  if (path === "setoran/ingat-status" && method === "GET") {
    send(res, 200, { ok: true, ...setoranIngatStatus() });
    return;
  }

  /** Kirim pengingat setor ke petugas (WhatsApp lewat Fonnte). */
  if (path === "setoran/ingat-petugas" && method === "POST") {
    const body = await readBody(req);
    const petugasId = String(body.petugasId ?? body.petugas_id ?? "");
    const message =
      typeof body.message === "string"
        ? body.message
        : typeof body.pesan === "string"
          ? body.pesan
          : undefined;
    const result = await ingatPetugasSetor(user, petugasId, message);
    send(res, 200, result);
    return;
  }

  /** Baca tabel anggota Kartu Keluarga lewat Vision (OpenRouter). */
  if (path === "kk-scan" && method === "POST") {
    if (user.peran === "prajuru") {
      throw new HttpError(403, "Peran prajuru tidak berhak scan KK.");
    }
    const body = await readBody(req);
    const imageBase64 = String(body.imageBase64 ?? body.image ?? "");
    if (!imageBase64.trim()) throw new HttpError(400, "imageBase64 wajib.");
    const members = await scanKkWithOpenRouter(imageBase64);
    send(res, 200, { ok: true, engine: "openrouter", members });
    return;
  }

  /** Status mesin scan KTP cepat (OpenRouter — kunci sama dengan KK). */
  if (path === "ktp-scan/status" && method === "GET") {
    send(res, 200, {
      ok: true,
      configured: isKtpScanConfigured(),
      engine: isKtpScanConfigured() ? "openrouter" : null,
      model: isKtpScanConfigured() ? ktpScanModel() : null,
    });
    return;
  }

  /** Baca satu KTP lewat Vision (OpenRouter). */
  if (path === "ktp-scan" && method === "POST") {
    if (user.peran === "prajuru") {
      throw new HttpError(403, "Peran prajuru tidak berhak scan KTP.");
    }
    const body = await readBody(req);
    const imageBase64 = String(body.imageBase64 ?? body.image ?? "");
    if (!imageBase64.trim()) throw new HttpError(400, "imageBase64 wajib.");
    const person = await scanKtpWithOpenRouter(imageBase64);
    send(res, 200, { ok: true, engine: "openrouter", person });
    return;
  }

  if (path === "sql/select" && method === "POST") {
    const { sql, bind } = sqlFromBody(await readBody(req));
    const auth = await authorizeOrThrow(user, sql);
    if (auth === "noop") {
      send(res, 200, []);
      return;
    }
    if (auth !== "run") throw new HttpError(403, "Perintah tulis tidak boleh lewat sql/select.");
    const timing: DbTiming = { ms: 0, attempts: 0 };
    const rows = await dbSelect(sql, bind, timing);
    res.setHeader("Server-Timing", `db;dur=${timing.ms};desc="${timing.attempts}x"`);
    send(res, 200, samarkanBaris(user.peran, rows));
    return;
  }

  /** Beberapa SELECT dalam satu round-trip (klien menggabungkan Promise.all). */
  if (path === "sql/select-batch" && method === "POST") {
    const body = await readBody(req);
    const raw = Array.isArray(body.queries) ? body.queries : null;
    if (!raw || raw.length === 0) throw new HttpError(400, "queries kosong");
    if (raw.length > 40) throw new HttpError(400, "Maksimal 40 query per batch");

    type BatchItem = { kind: "noop" } | { kind: "run"; sql: string; bind?: unknown[] };
    const prepared: BatchItem[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") throw new HttpError(400, "Query batch tidak valid");
      const { sql, bind } = sqlFromBody(item as Record<string, unknown>);
      const auth = await authorizeOrThrow(user, sql);
      if (auth === "noop") {
        prepared.push({ kind: "noop" });
        continue;
      }
      if (auth !== "run") throw new HttpError(403, "Perintah tulis tidak boleh lewat sql/select-batch.");
      prepared.push({ kind: "run", sql, bind });
    }

    const perQueryTiming = prepared.map(() => ({ ms: 0, attempts: 0 } satisfies DbTiming));
    const results = await Promise.all(
      prepared.map(async (item, i) => {
        if (item.kind === "noop") return [];
        return samarkanBaris(user.peran, await dbSelect(item.sql, item.bind, perQueryTiming[i]));
      })
    );
    const timing: DbTiming = {
      ms: Math.max(0, ...perQueryTiming.map((t) => t.ms)),
      attempts: perQueryTiming.reduce((sum, t) => sum + t.attempts, 0),
    };
    res.setHeader("Server-Timing", `db;dur=${timing.ms};desc="${timing.attempts}x"`);
    send(res, 200, { results });
    return;
  }

  if (path === "sql/execute" && method === "POST") {
    const { sql, bind } = sqlFromBody(await readBody(req));
    const auth = await authorizeOrThrow(user, sql);
    if (auth === "noop") {
      send(res, 200, { rowsAffected: 0 });
      return;
    }
    await assertNotLocked(user);
    if (auth !== "run") {
      send(res, 200, await executePetugasPaymentWrite(user, auth.guard, sql, bind));
      return;
    }
    send(res, 200, await dbExecute(sql, bind));
    return;
  }

  /** Beberapa perintah tulis dalam satu transaksi (semua tersimpan, atau tidak sama sekali). */
  if (path === "sql/batch" && method === "POST") {
    const body = await readBody(req);
    const raw = Array.isArray(body.statements) ? body.statements : null;
    if (!raw || raw.length === 0) throw new HttpError(400, "statements kosong");
    if (raw.length > MAX_BATCH_WRITES) {
      throw new HttpError(400, `Maksimal ${MAX_BATCH_WRITES} perintah per transaksi`);
    }

    // Periksa SEMUA perintah dulu: satu ditolak → tidak ada yang dijalankan.
    const runIndex: number[] = [];
    const toRun: { sql: string; bind: unknown[] }[] = [];
    for (const [i, item] of raw.entries()) {
      if (!item || typeof item !== "object") throw new HttpError(400, "Perintah batch tidak valid");
      const { sql, bind } = sqlFromBody(item as Record<string, unknown>);
      const converted = convertSql(sql, bind);
      if (isMultiStatement(converted.sql, converted.args.length)) {
        throw new HttpError(400, "Setiap perintah dalam batch harus satu statement SQL.");
      }
      const auth = await authorizeOrThrow(user, sql);
      if (auth === "noop") continue;
      if (auth !== "run") {
        throw new HttpError(403, "Pembayaran petugas lapangan dicatat satu per satu, bukan lewat batch.");
      }
      runIndex.push(i);
      toRun.push({ sql, bind });
    }
    await assertNotLocked(user);

    const results = raw.map(() => ({ rowsAffected: 0 }));
    const ran = await dbBatchWrite(toRun);
    ran.forEach((r, k) => (results[runIndex[k]] = r));
    send(res, 200, { results });
    return;
  }

  if (path === "admin/restore/status" && method === "GET") {
    requireAdmin(user);
    send(res, 200, { ok: true, ...(await restoreStatus()) });
    return;
  }

  if (path === "admin/restore/begin" && method === "POST") {
    requireAdmin(user);
    const body = await readBody(req);
    const verified =
      (await holdsRestoreLock(user)) ||
      (await loginWithPassword(user.username, String(body.password ?? "")).catch(() => null));
    if (!verified) {
      throw new HttpError(400, "Password admin salah.");
    }
    const restoreId = await beginRestore(user, body.tables);
    // Tabel user ikut diganti — token baru menunda cek ulang sesi ke database sampai restore selesai.
    res.setHeader("X-Refresh-Token", signToken(user));
    send(res, 200, { ok: true, restoreId });
    return;
  }

  if (path === "admin/restore/rows" && method === "POST") {
    requireAdmin(user);
    send(res, 200, { ok: true, inserted: await restoreRows(user, await readBody(req)) });
    return;
  }

  if (path === "admin/restore/finish" && method === "POST") {
    requireAdmin(user);
    await finishRestore(user, await readBody(req));
    // Berkas hasil restore bisa lebih lama dari skema terkini → cek ulang migrasi.
    resetServerMigrations();
    send(res, 200, { ok: true });
    return;
  }

  if (path === "admin/restore/end" && method === "POST") {
    requireAdmin(user);
    await endRestore(user);
    send(res, 200, { ok: true });
    return;
  }

  if (path === "admin/schema" && method === "GET") {
    requireAdmin(user);
    const objects = await dbSelect(
      `${SCHEMA_OBJECTS_SQL}
       ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END, name`
    );
    const version = await dbSelect(`PRAGMA user_version`);
    send(res, 200, { ok: true, userVersion: Number(version[0]?.user_version ?? 0), objects });
    return;
  }

  if (path === "admin/dump" && method === "POST") {
    requireAdmin(user);
    const body = await readBody(req);
    const table = String(body.table ?? "");
    const offset = Math.max(0, Number(body.offset ?? 0) || 0);
    if (!(await objectExists("table", table))) throw new HttpError(404, `Tabel ${table} tidak ada`);

    const client = await getClient();
    const rs = await client.execute({
      sql: `SELECT * FROM ${quoteIdent(table)} LIMIT ? OFFSET ?`,
      args: [DUMP_PAGE_ROWS, offset],
    });
    const rows: unknown[][] = [];
    let bytes = 0;
    for (const row of rs.rows) {
      const values = rs.columns.map((_c, i) => toJsonValue(row[i]));
      const size = JSON.stringify(values).length;
      if (rows.length > 0 && bytes + size > DUMP_MAX_BYTES) break;
      rows.push(values);
      bytes += size;
    }
    const done = rows.length === rs.rows.length && rs.rows.length < DUMP_PAGE_ROWS;
    send(res, 200, {
      ok: true,
      columns: rs.columns,
      rows,
      nextOffset: done ? null : offset + rows.length,
    });
    return;
  }

  throw new HttpError(404, `Endpoint tidak ditemukan: ${method} /api/${path}`);
}

export async function handleApi(req: ApiRequest, res: ServerResponse): Promise<void> {
  const path = routePath(req);
  try {
    await handleRoute(path, req, res);
  } catch (err) {
    if (err instanceof HttpError) {
      send(res, err.status, { ok: false, error: err.message });
      return;
    }
    if (err instanceof SyntaxError) {
      send(res, 400, { ok: false, error: "Body JSON tidak valid" });
      return;
    }
    console.error(`[api] ${req.method} /api/${path}:`, err);
    send(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
}
