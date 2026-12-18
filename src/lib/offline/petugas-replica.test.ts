import { afterEach, describe, expect, it } from "vitest";
import initSqlJs from "sql.js";
import {
  __pasangReplikaUntukTes,
  bangunReplika,
  isReplicaBasi,
  normalisasiSqlReplika,
  replicaExecute,
  replicaMilikUser,
  replicaSelect,
  REPLICA_BASI_MS,
  type PaketLapangan,
} from "./petugas-replica";

const paket: PaketLapangan = {
  versi: 1,
  dibuatAt: "2026-01-01T00:00:00Z",
  petugasId: "t1",
  userId: "u1",
  tabel: [
    { name: "krama", columns: ["id", "nomor_kartu", "banjar_id"], rows: [["k1", "A-001", "b1"]] },
    {
      name: "dudukan_pembayaran",
      columns: ["id", "krama_id", "tahun", "bulan", "jumlah"],
      rows: [["p1", "k1", 2026, 1, 10000]],
    },
    { name: "paturunan_pembayaran", columns: ["id", "krama_id", "jumlah"], rows: [] },
  ],
};

async function pasang() {
  const SQL = await initSqlJs();
  const d = bangunReplika(SQL, paket);
  __pasangReplikaUntukTes(d, {
    unduhAt: Date.now(),
    userId: "u1",
    petugasId: "t1",
    ukuranBytes: 1,
    jumlahKrama: 1,
  });
}

afterEach(() => __pasangReplikaUntukTes(null, null));

describe("petugas-replica", () => {
  it("mengubah $n menjadi ?n", () => {
    expect(normalisasiSqlReplika("SELECT $1, $2, $1")).toBe("SELECT ?1, ?2, ?1");
  });

  it("membaca dengan placeholder ? dan $n", async () => {
    await pasang();
    expect(replicaSelect<{ id: string }[]>("SELECT id FROM krama WHERE nomor_kartu = ?", ["A-001"])).toEqual([
      { id: "k1" },
    ]);
    expect(
      replicaSelect<{ s: number }[]>(
        "SELECT SUM(jumlah) AS s FROM dudukan_pembayaran WHERE krama_id = $1 AND tahun = $2",
        ["k1", 2026]
      )[0].s
    ).toBe(10000);
  });

  it("tabel kosong tetap punya kolom sehingga INSERT dari antrian berjalan", async () => {
    await pasang();
    replicaExecute(
      "INSERT INTO paturunan_pembayaran (id, krama_id, jumlah) VALUES ($1, $2, $3)",
      ["x1", "k1", 50000]
    );
    expect(replicaSelect<{ n: number }[]>("SELECT COUNT(*) AS n FROM paturunan_pembayaran")[0].n).toBe(1);
  });

  it("hanya milik akun yang mengunduh", async () => {
    await pasang();
    expect(replicaMilikUser("u1")).toBe(true);
    expect(replicaMilikUser("u2")).toBe(false);
  });

  it("basi setelah 24 jam", async () => {
    await pasang();
    expect(isReplicaBasi()).toBe(false);
    expect(isReplicaBasi(Date.now() + REPLICA_BASI_MS + 1000)).toBe(true);
  });
});
