import { staffApiFetch } from "../staff-api";

export type IngatPetugasSetorResult = {
  ok: true;
  petugas_nama: string;
  target: string;
  detail?: string;
};

export async function fetchSetoranIngatStatus(): Promise<{ configured: boolean }> {
  const res = await staffApiFetch<{ ok: boolean; configured: boolean }>("/setoran/ingat-status");
  return { configured: Boolean(res.configured) };
}

/** Kirim pengingat setor via Fonnte (server). Hanya admin/keuangan. */
export async function ingatPetugasSetorViaFonnte(
  petugasId: string,
  message?: string
): Promise<IngatPetugasSetorResult> {
  return staffApiFetch<IngatPetugasSetorResult>("/setoran/ingat-petugas", {
    method: "POST",
    body: JSON.stringify({ petugasId, message: message?.trim() || undefined }),
  });
}
