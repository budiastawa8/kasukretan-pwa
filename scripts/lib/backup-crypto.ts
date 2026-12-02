/**
 * Format berkas backup terenkripsi (.db.gz.enc):
 *
 *   "KSKBAK1\0" (8 byte) | salt (16) | iv (12) | ciphertext | tag GCM (16)
 *
 * Isi = berkas SQLite yang dikompres gzip, lalu dienkripsi AES-256-GCM dengan kunci
 * dari kata sandi (scrypt). Tanpa kata sandi, isinya tidak bisa dibaca; berkas yang
 * rusak atau diubah ditolak saat dekripsi (tag GCM).
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

const MAGIC = Buffer.from("KSKBAK1\0", "latin1");
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

/** Kata sandi minimal 16 karakter — berkas bisa diunduh siapa pun yang punya akses bucket. */
export const MIN_PASSPHRASE_LEN = 16;

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  if (passphrase.length < MIN_PASSPHRASE_LEN) {
    throw new Error(`Kata sandi backup minimal ${MIN_PASSPHRASE_LEN} karakter.`);
  }
  return scryptSync(passphrase, salt, 32, SCRYPT);
}

export function encryptBackup(plain: Buffer, passphrase: string): Buffer {
  const salt = randomBytes(SALT_LEN);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  const body = Buffer.concat([cipher.update(gzipSync(plain, { level: 9 })), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, body, cipher.getAuthTag()]);
}

export function decryptBackup(file: Buffer, passphrase: string): Buffer {
  const head = MAGIC.length + SALT_LEN + IV_LEN;
  if (file.length < head + TAG_LEN || !file.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Bukan berkas backup Kasukretan terenkripsi.");
  }
  const salt = file.subarray(MAGIC.length, MAGIC.length + SALT_LEN);
  const iv = file.subarray(MAGIC.length + SALT_LEN, head);
  const tag = file.subarray(file.length - TAG_LEN);
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  let gz: Buffer;
  try {
    gz = Buffer.concat([decipher.update(file.subarray(head, file.length - TAG_LEN)), decipher.final()]);
  } catch {
    throw new Error("Kata sandi salah, atau berkas backup rusak.");
  }
  return gunzipSync(gz);
}

/** Nama desa aman untuk path: huruf kecil, angka, tanda minus. */
export function slugDesa(nama: string): string {
  const slug = nama
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) throw new Error(`Nama desa tidak valid: "${nama}"`);
  return slug;
}

/**
 * Lokasi objek untuk satu backup. Selalu ada salinan harian; hari Minggu juga
 * mingguan; tanggal 1 juga bulanan. Penghapusan salinan lama diatur aturan
 * lifecycle bucket (lihat docs/BACKUP.md).
 */
export function backupKeys(desa: string, date: Date, ext = ".db.gz.enc"): string[] {
  const slug = slugDesa(desa);
  // Tanggal & hari menurut WITA (UTC+8), zona waktu desa.
  const wita = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const tgl = wita.toISOString().slice(0, 10);
  const file = `${slug}-${tgl}${ext}`;
  const keys = [`harian/${slug}/${file}`];
  if (wita.getUTCDay() === 0) keys.push(`mingguan/${slug}/${file}`);
  if (wita.getUTCDate() === 1) keys.push(`bulanan/${slug}/${file}`);
  return keys;
}
