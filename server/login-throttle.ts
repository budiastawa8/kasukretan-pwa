/**
 * Pembatasan percobaan login yang gagal (login staf dan PIN portal krama).
 *
 * Disimpan di database (bukan memori), karena setiap instance fungsi Vercel
 * punya memorinya sendiri. Dengan database, hitungan berlaku untuk semua instance.
 *
 * Dua kunci dihitung untuk setiap percobaan:
 * - per akun / nomor kartu: gembok setelah beberapa kali gagal
 * - per alamat IP: batas lebih tinggi, karena satu IP publik bisa dipakai banyak staf
 *   di kantor yang sama. Batas ini tetap menahan serangan dari satu sumber.
 *
 * Gembok berlaku sampai jendela waktu berakhir. Login yang berhasil menghapus
 * hitungan untuk akun itu saja (bukan untuk IP).
 */

import { HttpError } from "./auth.js";
import { dbExecute, dbSelect } from "./db.js";

export const LOGIN_MAX_GAGAL_AKUN = 5;
export const LOGIN_MAX_GAGAL_IP = 50;
export const LOGIN_JENDELA_SEC = 15 * 60;

export type KunciLogin = { akun: string; ip: string };

let tableReady: Promise<void> | null = null;

function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = dbExecute(
      `CREATE TABLE IF NOT EXISTS login_gagal (
         kunci TEXT PRIMARY KEY,
         jumlah INTEGER NOT NULL,
         sejak INTEGER NOT NULL
       )`
    )
      .then(() => undefined)
      .catch((err) => {
        tableReady = null;
        throw err;
      });
  }
  return tableReady;
}

/**
 * Jalankan operasi tabel. Jika tabel hilang (mis. setelah restore database yang
 * menghapus semua tabel), buat ulang lalu coba sekali lagi.
 */
async function dalamTabel<T>(fn: () => Promise<T>): Promise<T> {
  await ensureTable();
  try {
    return await fn();
  } catch (err) {
    if (!/no such table/i.test(String(err))) throw err;
    tableReady = null;
    await ensureTable();
    return fn();
  }
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

/** Alamat klien. Di Vercel, `x-forwarded-for` berisi IP asli di posisi pertama. */
export function clientIp(
  headers: { [key: string]: string | string[] | undefined },
  remoteAddress?: string
): string {
  const xf = headers["x-forwarded-for"];
  const first = Array.isArray(xf) ? xf[0] : xf;
  if (first && first.trim()) return first.split(",")[0]!.trim();
  return remoteAddress ?? "unknown";
}

export function kunciLoginStaf(username: string, ip: string): KunciLogin {
  return { akun: `staf:${username.trim().toLowerCase()}`, ip: `staf-ip:${ip}` };
}

export function kunciLoginPortal(nomorKartu: string, ip: string): KunciLogin {
  return { akun: `portal:${nomorKartu.trim()}`, ip: `portal-ip:${ip}` };
}

async function jumlahGagal(kunci: string): Promise<{ jumlah: number; sejak: number } | null> {
  const rows = await dbSelect(`SELECT jumlah, sejak FROM login_gagal WHERE kunci = ?`, [kunci]);
  const row = rows[0];
  if (!row) return null;
  return { jumlah: Number(row.jumlah), sejak: Number(row.sejak) };
}

function sedangDigembok(
  catatan: { jumlah: number; sejak: number } | null,
  maks: number,
  now: number
): boolean {
  return catatan !== null && now - catatan.sejak < LOGIN_JENDELA_SEC && catatan.jumlah >= maks;
}

/** Lempar 429 jika akun atau IP sedang digembok. Panggil sebelum memeriksa password. */
export async function cekBolehLogin(kunci: KunciLogin): Promise<void> {
  const now = nowSec();
  const [akun, ip] = await dalamTabel(async () => [
    await jumlahGagal(kunci.akun),
    await jumlahGagal(kunci.ip),
  ]);
  if (sedangDigembok(akun, LOGIN_MAX_GAGAL_AKUN, now) || sedangDigembok(ip, LOGIN_MAX_GAGAL_IP, now)) {
    throw new HttpError(429, "Terlalu banyak percobaan masuk yang gagal. Coba lagi beberapa menit lagi.");
  }
}

/** Catat satu kegagalan untuk akun dan IP. Jendela waktu mulai ulang jika sudah lewat. */
export async function catatLoginGagal(kunci: KunciLogin): Promise<void> {
  const now = nowSec();
  await dalamTabel(async () => {
    for (const k of [kunci.akun, kunci.ip]) {
      await dbExecute(
        `INSERT INTO login_gagal (kunci, jumlah, sejak) VALUES (?, 1, ?)
         ON CONFLICT(kunci) DO UPDATE SET
           jumlah = CASE WHEN ? - sejak >= ? THEN 1 ELSE jumlah + 1 END,
           sejak = CASE WHEN ? - sejak >= ? THEN ? ELSE sejak END`,
        [k, now, now, LOGIN_JENDELA_SEC, now, LOGIN_JENDELA_SEC, now]
      );
    }
  });
}

/** Login berhasil: hapus hitungan untuk akun itu. Hitungan IP tetap berjalan. */
export async function catatLoginBerhasil(kunci: KunciLogin): Promise<void> {
  await dalamTabel(() => dbExecute(`DELETE FROM login_gagal WHERE kunci = ?`, [kunci.akun]));
}
