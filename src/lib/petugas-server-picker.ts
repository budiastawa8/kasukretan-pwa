import { Capacitor } from "@capacitor/core";

/** True di shell Capacitor APK petugas (bukan browser biasa). */
export function isPetugasNativeShell(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** APK per desa (URL server tertanam): tidak ada pemilih lokal untuk kembali. */
export function isPetugasServerTetap(): boolean {
  return typeof navigator !== "undefined" && /KasukretanServerTetap/.test(navigator.userAgent);
}

/**
 * Kembali ke pemilih server lokal di APK (`www/index.html`).
 * Capacitor Android menyajikan aset lokal di https://localhost.
 */
export function openPetugasServerPicker(): void {
  if (!isPetugasNativeShell() || isPetugasServerTetap()) return;
  // ?pick=1 mencegah auto-redirect ke server aktif
  window.location.assign("https://localhost/?pick=1");
}
