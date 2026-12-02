import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.fn();
const dbExecute = vi.fn();

vi.mock("./db.js", () => ({
  dbSelect: (...args: unknown[]) => dbSelect(...args),
  dbExecute: (...args: unknown[]) => dbExecute(...args),
}));

import {
  LOGIN_JENDELA_SEC,
  LOGIN_MAX_GAGAL_AKUN,
  LOGIN_MAX_GAGAL_IP,
  catatLoginBerhasil,
  cekBolehLogin,
  clientIp,
  kunciLoginPortal,
  kunciLoginStaf,
} from "./login-throttle";

/** Isi tabel login_gagal palsu: kunci -> { jumlah, sejak }. */
function setCatatan(rows: Record<string, { jumlah: number; sejak: number }>) {
  dbSelect.mockImplementation(async (_sql: string, bind: unknown[]) => {
    const row = rows[String(bind[0])];
    return row ? [{ jumlah: row.jumlah, sejak: row.sejak }] : [];
  });
}

const sekarang = () => Math.floor(Date.now() / 1000);

describe("login-throttle", () => {
  beforeEach(() => {
    dbSelect.mockReset();
    dbExecute.mockReset();
    dbExecute.mockResolvedValue({ rowsAffected: 0 });
  });

  it("mengambil IP pertama dari x-forwarded-for", () => {
    expect(clientIp({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })).toBe("203.0.113.7");
    expect(clientIp({ "x-forwarded-for": ["198.51.100.2"] })).toBe("198.51.100.2");
    expect(clientIp({}, "192.0.2.9")).toBe("192.0.2.9");
    expect(clientIp({})).toBe("unknown");
  });

  it("memakai kunci akun yang tidak peka huruf besar", () => {
    expect(kunciLoginStaf("  Admin ", "1.2.3.4").akun).toBe("staf:admin");
    expect(kunciLoginPortal(" 51040017010001 ", "1.2.3.4").akun).toBe("portal:51040017010001");
  });

  it("mengizinkan login jika belum ada catatan gagal", async () => {
    setCatatan({});
    await expect(cekBolehLogin(kunciLoginStaf("admin", "1.2.3.4"))).resolves.toBeUndefined();
  });

  it("menolak dengan 429 setelah batas gagal per akun tercapai", async () => {
    const k = kunciLoginStaf("admin", "1.2.3.4");
    setCatatan({ [k.akun]: { jumlah: LOGIN_MAX_GAGAL_AKUN, sejak: sekarang() } });
    await expect(cekBolehLogin(k)).rejects.toMatchObject({ status: 429 });
  });

  it("masih mengizinkan saat gagal kurang dari batas akun", async () => {
    const k = kunciLoginStaf("admin", "1.2.3.4");
    setCatatan({ [k.akun]: { jumlah: LOGIN_MAX_GAGAL_AKUN - 1, sejak: sekarang() } });
    await expect(cekBolehLogin(k)).resolves.toBeUndefined();
  });

  it("gembok berakhir setelah jendela waktu lewat", async () => {
    const k = kunciLoginStaf("admin", "1.2.3.4");
    setCatatan({
      [k.akun]: { jumlah: LOGIN_MAX_GAGAL_AKUN, sejak: sekarang() - LOGIN_JENDELA_SEC - 1 },
    });
    await expect(cekBolehLogin(k)).resolves.toBeUndefined();
  });

  it("menolak jika satu IP sudah melewati batas IP, walau akunnya baru", async () => {
    const k = kunciLoginPortal("51040017010001", "203.0.113.5");
    setCatatan({ [k.ip]: { jumlah: LOGIN_MAX_GAGAL_IP, sejak: sekarang() } });
    await expect(cekBolehLogin(k)).rejects.toMatchObject({ status: 429 });
  });

  it("membuat ulang tabel jika hilang (mis. setelah restore) lalu mencoba lagi", async () => {
    setCatatan({});
    dbSelect.mockReset();
    dbSelect.mockRejectedValueOnce(new Error("SQLITE_ERROR: no such table: login_gagal"));
    dbSelect.mockResolvedValue([]);
    dbExecute.mockClear();
    await expect(cekBolehLogin(kunciLoginStaf("admin", "1.2.3.4"))).resolves.toBeUndefined();
    const buatUlang = dbExecute.mock.calls.filter(([sql]) => String(sql).includes("CREATE TABLE"));
    expect(buatUlang.length).toBeGreaterThanOrEqual(1);
    expect(dbSelect).toHaveBeenCalledTimes(3);
  });

  it("login berhasil hanya menghapus hitungan akun, bukan hitungan IP", async () => {
    const k = kunciLoginStaf("admin", "1.2.3.4");
    await catatLoginBerhasil(k);
    const hapus = dbExecute.mock.calls.filter(([sql]) => String(sql).startsWith("DELETE"));
    expect(hapus).toHaveLength(1);
    expect(hapus[0][1]).toEqual([k.akun]);
  });
});
