/**
 * Backup otomatis semua database desa ke folder di komputer ini (dijadwalkan lewat
 * Windows Task Scheduler — lihat docs/BACKUP.md).
 *
 *   npm run backup:lokal
 *
 * Daftar desa: scripts/backup-lokal.local.json (tidak ikut git), contoh:
 *   {
 *     "folder": "E:\\Backup Kasukretan",
 *     "desa": [
 *       { "desa": "baluk", "env": ".env.turso" },
 *       { "desa": "bbagung", "url": "libsql://bbagung-xxx.turso.io", "token": "eyJ..." }
 *     ]
 *   }
 * `env` menunjuk berkas .env berisi TURSO_DATABASE_URL & TURSO_AUTH_TOKEN; atau isi
 * `url` + `token` langsung.
 *
 * Mode satu berkas: tambahkan `"satuBerkas": true` di config. Setiap desa hanya punya
 * <folder>/<desa>/<desa>.db yang ditimpa tiap hari (tanpa harian/mingguan/bulanan), agar
 * penyimpanan tidak membengkak. Berkas lama baru diganti setelah salinan baru lolos
 * pemeriksaan, jadi backup yang gagal tidak merusak yang sudah ada.
 *
 * Hasil (mode biasa): <folder>/harian|mingguan|bulanan/<desa>/<desa>-YYYY-MM-DD.db (berkas SQLite
 * biasa, bisa langsung di-restore dari aplikasi). Salinan lama dihapus otomatis:
 * harian > 7 hari, mingguan > 35 hari, bulanan > 366 hari. Catatan di <folder>/backup.log.
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { backupKeys, slugDesa } from "./lib/backup-crypto.js";
import { hapusBerkas, pesanAman, salinDatabaseKeBerkas } from "./lib/backup-salin.js";

const CONFIG = resolve(
  process.argv.slice(2).find((a) => a.startsWith("--config="))?.slice("--config=".length) ??
    "scripts/backup-lokal.local.json"
);
const SIMPAN_HARI: Record<string, number> = { harian: 7, mingguan: 35, bulanan: 366 };

type DesaEntry = { desa: string; env?: string; url?: string; token?: string };
type Config = { folder: string; desa: DesaEntry[]; satuBerkas?: boolean };

function baca(path: string): string {
  return readFileSync(path, "utf8").replace(/^\uFEFF/, "");
}

function bacaEnv(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of baca(path).split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

function loadConfig(): Config {
  if (!existsSync(CONFIG)) throw new Error(`Daftar desa belum ada: ${CONFIG}`);
  const cfg = JSON.parse(baca(CONFIG)) as Config;
  if (!cfg.folder) throw new Error(`"folder" belum diisi di ${CONFIG}`);
  if (!Array.isArray(cfg.desa) || cfg.desa.length === 0) throw new Error(`"desa" kosong di ${CONFIG}`);
  return cfg;
}

function kredensial(d: DesaEntry): { url: string; token?: string } {
  if (d.env) {
    const envPath = resolve(dirname(CONFIG), "..", d.env);
    if (!existsSync(envPath)) throw new Error(`berkas ${d.env} tidak ditemukan`);
    const env = bacaEnv(envPath);
    if (!env.TURSO_DATABASE_URL) throw new Error(`TURSO_DATABASE_URL tidak ada di ${d.env}`);
    return { url: env.TURSO_DATABASE_URL, token: env.TURSO_AUTH_TOKEN };
  }
  if (!d.url) throw new Error(`isi "env" atau "url"`);
  return { url: d.url, token: d.token };
}

/** Hapus salinan yang lebih tua dari batas simpan, menurut tanggal di nama berkas. */
function rotasi(folder: string, now: Date): number {
  let dihapus = 0;
  for (const [jenis, hari] of Object.entries(SIMPAN_HARI)) {
    const batas = now.getTime() - hari * 24 * 60 * 60 * 1000;
    const dirJenis = join(folder, jenis);
    if (!existsSync(dirJenis)) continue;
    for (const desa of readdirSync(dirJenis)) {
      const dirDesa = join(dirJenis, desa);
      if (!statSync(dirDesa).isDirectory()) continue;
      for (const f of readdirSync(dirDesa)) {
        const m = f.match(/-(\d{4}-\d{2}-\d{2})\.db$/);
        if (m && Date.parse(`${m[1]}T00:00:00+08:00`) < batas) {
          hapusBerkas(join(dirDesa, f));
          dihapus++;
        }
      }
    }
  }
  return dihapus;
}

const now = new Date();
const stamp = new Date(now.getTime() + 8 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 16) + " WITA";
let logPath = "";
function log(msg: string) {
  const line = `[${stamp}] ${msg}`;
  console.log(line);
  if (logPath) appendFileSync(logPath, line + "\r\n");
}

let gagal = 0;
try {
  const cfg = loadConfig();
  mkdirSync(cfg.folder, { recursive: true });
  logPath = join(cfg.folder, "backup.log");
  log(`mulai: ${cfg.desa.length} desa -> ${cfg.folder}`);

  for (const d of cfg.desa) {
    const nama = slugDesa(d.desa);
    const t0 = Date.now();
    try {
      const { url, token } = kredensial(d);
      const keys = cfg.satuBerkas ? [join(nama, `${nama}.db`)] : backupKeys(nama, now, ".db");
      const utama = join(cfg.folder, keys[0]);
      mkdirSync(dirname(utama), { recursive: true });
      if (cfg.satuBerkas) {
        // Tulis ke berkas sementara dulu; yang lama diganti hanya bila salinan baru sukses.
        const sementara = `${utama}.baru`;
        try {
          await salinDatabaseKeBerkas(url, token, sementara);
          renameSync(sementara, utama);
        } finally {
          hapusBerkas(sementara);
        }
      } else {
        await salinDatabaseKeBerkas(url, token, utama);
      }
      for (const k of keys.slice(1)) {
        mkdirSync(dirname(join(cfg.folder, k)), { recursive: true });
        copyFileSync(utama, join(cfg.folder, k));
      }
      const mb = (statSync(utama).size / 1024 / 1024).toFixed(1);
      log(`OK  ${nama}: ${mb} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${keys.join(", ")}`);
    } catch (err) {
      gagal++;
      log(`GAGAL ${nama}: ${pesanAman(err)}`);
    }
  }
  if (!cfg.satuBerkas) log(`rotasi: ${rotasi(cfg.folder, now)} salinan lama dihapus`);
  log(gagal ? `SELESAI dengan ${gagal} desa gagal` : "SELESAI tanpa kesalahan");
} catch (err) {
  gagal++;
  log(`GAGAL: ${pesanAman(err)}`);
}
process.exit(gagal ? 1 : 0);
