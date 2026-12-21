import type { CapacitorConfig } from "@capacitor/core";

/**
 * Shell lokal (`www`) menampilkan pemilih server desa.
 * Setelah dipilih, WebView navigasi ke URL Vercel desa (lihat allowNavigation).
 *
 * Override bootstrap (opsional, build tunggal-desa lama):
 *   $env:PETUGAS_SERVER_URL = "https://...."
 * Jika di-set, app langsung memuat URL itu tanpa pemilih lokal.
 */
const SERVER_URL = process.env.PETUGAS_SERVER_URL?.trim() || "";

const config: CapacitorConfig = {
  appId: "id.kasukretan.petugas",
  appName: "Kasukretan Petugas",
  webDir: "www",
  server: {
    ...(SERVER_URL ? { url: SERVER_URL } : {}),
    cleartext: false,
    // Petugas mengisi alamat desanya sendiri di pemilih (hanya *.vercel.app yang diterima pemilih),
    // jadi desa baru tidak butuh APK baru. Domain sendiri (bukan vercel.app) harus ditambahkan di sini.
    allowNavigation: ["*.vercel.app", "kasukretan.net", "*.kasukretan.net", "localhost"],
  },
  android: {
    allowMixedContent: false,
    // Build per desa (URL tertanam): tandai agar web app menyembunyikan "Ganti desa / server".
    ...(SERVER_URL ? { appendUserAgent: "KasukretanServerTetap" } : {}),
    backgroundColor: "#faf3eb",
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#3d2310",
    },
  },
};

export default config;
