/** Widget asisten AI (Jawabin). Hanya dimuat di halaman publik/portal, tidak di area staf. */

const PREFIX_AKTIF = ["/portal", "/cek-tunggakan-paturunan", "/cek-petugas"];

export function widgetAktifDiPath(pathname: string): boolean {
  return PREFIX_AKTIF.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export type WidgetConfig = { url: string; key: string };

/** Kembalikan null bila env kosong/tidak valid (widget nonaktif). Hanya https. */
export function bacaWidgetConfig(url?: string, key?: string): WidgetConfig | null {
  const k = key?.trim();
  const u = url?.trim().replace(/\/+$/, "");
  if (!u || !k || !/^wk_[A-Za-z0-9]+$/.test(k)) return null;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "https:") return null;
    return { url: parsed.origin, key: k };
  } catch {
    return null;
  }
}
