/** Deteksi jaringan putus — dipakai outbox pembayaran & pembacaan replika offline. */

export function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

/** Gagal karena jaringan / server down (bukan penolakan bisnis/izin). */
export function isLikelyNetworkError(err: unknown): boolean {
  if (!isBrowserOnline()) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /Tidak dapat terhubung|Failed to fetch|NetworkError|Load failed|internet|ECONN|ETIMEDOUT|aborted|timeout|HTTP 5\d\d|502|503|504|network|Server tidak dapat dijangkau/i.test(
    msg
  );
}

const SESSION_USER_KEY = "kasukretan_user";

/** Sesi tersimpan di perangkat (dipakai saat offline, tanpa memanggil server). */
export function storedSessionUser(): { id: string; peran: string } | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as { id?: string; peran?: string };
    return u?.id ? { id: String(u.id), peran: String(u.peran ?? "") } : null;
  } catch {
    return null;
  }
}
