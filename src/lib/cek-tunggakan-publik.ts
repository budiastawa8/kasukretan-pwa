/** Path stabil untuk dibagikan ke grup WA — tidak berubah saat toggle on/off. */
export const CEK_TUNGGAKAN_PATURUNAN_PATH = "/cek-tunggakan-paturunan";

/** Apakah desa mengaktifkan halaman publik cek tunggakan Paturunan. */
export function isCekTunggakanPaturunanPublikAktif(
  desa: { cek_tunggakan_paturunan_publik?: number | null } | null | undefined
): boolean {
  return !!Number(desa?.cek_tunggakan_paturunan_publik);
}

/**
 * URL yang dibagikan: origin aplikasi saat ini (alamat Vercel desa).
 */
export function publicCekTunggakanPaturunanUrl(): string {
  const origin = typeof window !== "undefined" ? window.location?.origin?.trim() : "";
  if (origin && /^https?:\/\//i.test(origin)) {
    return `${origin.replace(/\/$/, "")}${CEK_TUNGGAKAN_PATURUNAN_PATH}`;
  }
  return CEK_TUNGGAKAN_PATURUNAN_PATH;
}
