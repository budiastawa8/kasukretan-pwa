import { getDb } from "../db/client";
import { normalizeStaffRole } from "../auth-roles";
import { staffLogin, staffVerifyPassword } from "../staff-api";
import { isTimBantuanLoginDiblokir } from "./tim-bantuan-auth";

export const SESSION_USER_KEY = "kasukretan_user";

export interface SessionUser {
  id: string;
  username: string;
  peran: string;
  nama?: string | null;
  mustChangePassword?: boolean;
}

/** Login staf — password diperiksa di server (lihat server/auth.ts). */
export async function login(
  username: string,
  password: string
): Promise<SessionUser | null> {
  return staffLogin(username, password);
}

/** Muat ulang sesi dari database (validasi user masih aktif). */
export async function refreshSessionUser(userId: string): Promise<SessionUser | null> {
  const db = await getDb();
  const rows = await db.select<
    { id: string; username: string; peran: string; nama: string | null; must_change_password?: number }[]
  >(
    `SELECT id, username, peran, nama, must_change_password FROM user WHERE id = ? AND aktif = 1`,
    [userId]
  );
  const user = rows[0];
  if (!user) return null;
  if (await isTimBantuanLoginDiblokir(user.id)) return null;
  return {
    id: user.id,
    username: user.username,
    peran: normalizeStaffRole(user.peran) ?? user.peran,
    nama: user.nama,
    mustChangePassword: (user.must_change_password ?? 0) === 1,
  };
}

/** Verifikasi ulang password untuk tindakan sensitif (hanya admin). */
export async function verifyAdminPassword(
  username: string,
  password: string
): Promise<boolean> {
  const user = await staffVerifyPassword(username, password);
  return normalizeStaffRole(user?.peran) === "admin";
}

/** Sesi login tersimpan (untuk PDF/cetak). */
export function readStoredSessionUser(): SessionUser | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(SESSION_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function sessionUserDisplayName(user: SessionUser | null | undefined): string {
  return user?.nama?.trim() || user?.username?.trim() || "—";
}
