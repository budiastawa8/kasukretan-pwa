export const CEK_PETUGAS_PATH = "/cek-petugas";

/**
 * URL yang dibagikan: origin aplikasi saat ini (alamat Vercel desa).
 */
export function publicCekPetugasUrl(): string {
  const origin = typeof window !== "undefined" ? window.location?.origin?.trim() : "";
  if (origin && /^https?:\/\//i.test(origin)) {
    return `${origin.replace(/\/$/, "")}${CEK_PETUGAS_PATH}`;
  }
  return CEK_PETUGAS_PATH;
}
