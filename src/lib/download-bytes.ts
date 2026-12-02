export type DownloadFileFilter = { name: string; extensions: string[] };

/** Simpan berkas lewat unduhan browser. `_filters` tetap diterima agar pemanggil lama cocok. */
export async function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  _filters: DownloadFileFilter[] = [{ name: "PDF", extensions: ["pdf"] }]
): Promise<boolean> {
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
