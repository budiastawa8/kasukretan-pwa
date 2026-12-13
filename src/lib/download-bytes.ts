import { isThermalNativeRuntime, shareFileNative } from "./thermal-native-print";

export type DownloadFileFilter = { name: string; extensions: string[] };

/** Simpan berkas lewat unduhan browser. `_filters` tetap diterima agar pemanggil lama cocok. */
export async function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  _filters: DownloadFileFilter[] = [{ name: "PDF", extensions: ["pdf"] }]
): Promise<boolean> {
  // WebView APK tidak menjalankan unduhan blob: kirim ke lembar bagikan Android (ada "Simpan").
  if (isThermalNativeRuntime()) {
    await shareFileNative(bytes, filename, mimeType);
    return true;
  }
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 2000);
  return true;
}
