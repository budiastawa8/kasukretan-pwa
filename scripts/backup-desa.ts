/**
 * Backup terenkripsi semua database desa.
 *
 *   npx tsx scripts/backup-desa.ts --config=scripts/backup-desa.local.json   → simpan lokal
 *   npx tsx scripts/backup-desa.ts --upload                                  → unggah ke R2
 *
 * Daftar desa dibaca dari env BACKUP_DESA_JSON (GitHub Secret) atau --config=<berkas>:
 *   [{ "desa": "baluk", "url": "libsql://…", "token": "…", "passphrase": "…" }, …]
 * `passphrase` per desa; bila kosong dipakai env BACKUP_PASSPHRASE.
 *
 * Unggah (--upload) memakai AWS CLI ke Cloudflare R2, env:
 *   R2_ACCOUNT_ID, R2_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
 *
 * Panduan lengkap: docs/BACKUP.md
 */
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { createDbClient } from "../server/db.js";
import { backupKeys, encryptBackup, slugDesa } from "./lib/backup-crypto.js";
import { createClient } from "@libsql/client";
import { copyDatabase } from "./lib/db-tools.js";

const run = promisify(execFile);
const KONKURENSI = 4;

type DesaConfig = { desa: string; url: string; token?: string; passphrase?: string };

const args = process.argv.slice(2);
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const upload = args.includes("--upload");
const outDir = resolve(opt("out") ?? "backup/terenkripsi");

function loadConfig(): DesaConfig[] {
  const file = opt("config");
  const raw = file ? readFileSync(file, "utf8") : process.env.BACKUP_DESA_JSON;
  if (!raw?.trim()) {
    throw new Error("Daftar desa kosong: isi secret BACKUP_DESA_JSON atau pakai --config=<berkas>.");
  }
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    throw new Error("BACKUP_DESA_JSON bukan JSON yang valid.");
  }
  if (!Array.isArray(list) || list.length === 0) throw new Error("Daftar desa harus array berisi minimal satu desa.");
  const seen = new Set<string>();
  return list.map((d, i) => {
    const item = d as Partial<DesaConfig>;
    if (!item.desa || !item.url) throw new Error(`Desa ke-${i + 1}: "desa" dan "url" wajib diisi.`);
    const slug = slugDesa(item.desa);
    if (seen.has(slug)) throw new Error(`Nama desa ganda: ${slug}`);
    seen.add(slug);
    const passphrase = item.passphrase || process.env.BACKUP_PASSPHRASE || "";
    if (!passphrase) throw new Error(`Desa ${slug}: kata sandi backup belum diisi.`);
    return { desa: slug, url: item.url, token: item.token, passphrase };
  });
}

async function r2(argv: string[]): Promise<void> {
  const account = process.env.R2_ACCOUNT_ID;
  if (!account) throw new Error("R2_ACCOUNT_ID belum di-set.");
  await run("aws", [...argv, "--endpoint-url", `https://${account}.r2.cloudflarestorage.com`, "--only-show-errors"], {
    env: {
      ...process.env,
      AWS_DEFAULT_REGION: "auto",
      // AWS CLI baru menambah checksum yang tidak selalu didukung R2.
      AWS_REQUEST_CHECKSUM_CALCULATION: "WHEN_REQUIRED",
      AWS_RESPONSE_CHECKSUM_VALIDATION: "WHEN_REQUIRED",
    },
  });
}

/**
 * Salinan .db polos (belum terenkripsi) harus terhapus. Salinan dibuat di memori lalu
 * ditulis dengan VACUUM INTO, yang langsung menutup berkasnya — jadi bisa dihapus
 * juga di Windows (koneksi libsql ke berkas baru melepas kuncinya saat proses selesai).
 */
function hapusSalinanPolos(path: string): void {
  rmSync(path, { force: true, recursive: true, maxRetries: 10, retryDelay: 200 });
}

async function backupSatuDesa(d: DesaConfig, now: Date, workDir: string): Promise<string> {
  const plainPath = join(workDir, `${d.desa}.db`);
  const source = await createDbClient({ url: d.url, authToken: d.token || undefined });
  const memory = createClient({ url: ":memory:" });
  try {
    await copyDatabase(source, memory, () => {});
    // Pastikan salinan utuh sebelum disimpan sebagai backup.
    const check = await memory.execute(`PRAGMA integrity_check`);
    if (String(check.rows[0]?.[0]) !== "ok") throw new Error("salinan database gagal integrity_check");
    const tables = await memory.execute(`SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'`);
    if (Number(tables.rows[0]?.[0] ?? 0) === 0) throw new Error("database kosong (tidak ada tabel)");
    await memory.execute({ sql: `VACUUM INTO ?`, args: [plainPath] });
  } finally {
    source.close();
    memory.close();
  }

  let plain: Buffer;
  try {
    plain = readFileSync(plainPath);
  } finally {
    hapusSalinanPolos(plainPath);
  }
  const enc = encryptBackup(plain, d.passphrase!);
  const keys = backupKeys(d.desa, now);
  const localPath = join(outDir, keys[0]);
  mkdirSync(join(localPath, ".."), { recursive: true });
  writeFileSync(localPath, enc);

  if (upload) {
    const bucket = process.env.R2_BUCKET;
    if (!bucket) throw new Error("R2_BUCKET belum di-set.");
    await r2(["s3", "cp", localPath, `s3://${bucket}/${keys[0]}`]);
    for (const k of keys.slice(1)) await r2(["s3", "cp", `s3://${bucket}/${keys[0]}`, `s3://${bucket}/${k}`]);
    rmSync(localPath, { force: true });
  }
  const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);
  return `${size(plain.length)} → ${size(enc.length)} terenkripsi → ${upload ? keys.join(", ") : localPath}`;
}

const desaList = loadConfig();
const now = new Date();
const workDir = mkdtempSync(join(tmpdir(), "kasukretan-backup-"));
mkdirSync(outDir, { recursive: true });
console.log(`[backup] ${desaList.length} desa, ${upload ? "unggah ke R2" : `simpan lokal di ${outDir}`}`);

const gagal: string[] = [];
let next = 0;
async function worker(): Promise<void> {
  while (next < desaList.length) {
    const d = desaList[next++];
    const t0 = Date.now();
    try {
      const info = await backupSatuDesa(d, now, workDir);
      console.log(`[backup] ✓ ${d.desa} (${((Date.now() - t0) / 1000).toFixed(1)} s): ${info}`);
    } catch (err) {
      gagal.push(d.desa);
      // Jangan cetak objek error mentah: bisa memuat URL/token.
      console.error(`[backup] ✗ ${d.desa}: ${String((err as Error)?.message ?? err).replace(/\?authToken=[^\s&]+/g, "")}`);
    }
  }
}
await Promise.all(Array.from({ length: Math.min(KONKURENSI, desaList.length) }, worker));
try {
  hapusSalinanPolos(workDir);
} catch {
  console.error(`[backup] PERINGATAN: hapus manual folder sementara berisi data belum terenkripsi: ${workDir}`);
  process.exitCode = 1;
}

if (gagal.length > 0) {
  console.error(`[backup] GAGAL ${gagal.length}/${desaList.length} desa: ${gagal.join(", ")}`);
  process.exit(1);
}
console.log(`[backup] selesai: ${desaList.length} desa.`);
