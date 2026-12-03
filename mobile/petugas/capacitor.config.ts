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
    // Hanya host desa yang dikelola (sinkron dengan DEFAULTS di www/index.html).
    // Desa baru: tambahkan di sini DAN di www/index.html, lalu bangun ulang APK.
    allowNavigation: [
      "baluk.vercel.app",
      "bbagung.vercel.app",
      "kerthajaya.vercel.app",
      "kasukretan-pwa.vercel.app",
      "localhost",
    ],
  },
  android: {
    allowMixedContent: false,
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
