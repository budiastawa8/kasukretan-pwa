import { describe, expect, it } from "vitest";
import { susunPerhatian } from "./dashboard-perhatian";
import type { LaporanEksekutifDemografi } from "./services/laporan-eksekutif";

function demografi(kosong: { mipil?: number; kt?: number; t?: number } = {}): LaporanEksekutifDemografi {
  const baris = (n = 0) => (n > 0 ? [{ jenis_id: "", jenis_nama: "Belum diisi", jumlah_krama: n }] : []);
  return {
    total_krama: 0,
    mipil: 0,
    krama_tamiu: 0,
    tamiu: 0,
    pemasih: 0,
    per_jenis: { mipil: baris(kosong.mipil), krama_tamiu: baris(kosong.kt), tamiu: baris(kosong.t) },
    per_banjar: [],
  };
}

describe("susunPerhatian", () => {
  it("kosong bila data lengkap atau belum dimuat", () => {
    expect(susunPerhatian({ demografi: demografi(), bisaBuka: () => true })).toEqual([]);
    expect(susunPerhatian({ demografi: null, bisaBuka: () => true })).toEqual([]);
  });

  it("memuat krama yang jenisnya belum diisi, per klasifikasi", () => {
    const r = susunPerhatian({ demografi: demografi({ mipil: 5, t: 2 }), bisaBuka: () => true });
    expect(r.map((x) => x.teks)).toEqual([
      "5 Krama Mipil belum diisi jenisnya",
      "2 Tamiu belum diisi jenisnya",
    ]);
    expect(r[0].href).toBe("/krama-mipil");
    expect(r[1].href).toBe("/krama-pemasih");
  });

  it("tidak menautkan bila peran tidak boleh membuka halamannya", () => {
    const r = susunPerhatian({ demografi: demografi({ mipil: 1 }), bisaBuka: () => false });
    expect(r).toHaveLength(1);
    expect(r[0].href).toBeUndefined();
  });

  it("memuat Pipil habis dan akan habis, tertaut ke tab Perlu Perhatian Pipil", () => {
    const r = susunPerhatian({
      demografi: demografi(),
      bisaBuka: () => true,
      pipil: { tidakAktif: 1, akanHabis: 4 },
    });
    expect(r.map((x) => x.href)).toEqual([
      "/krama-mipil?tab=perhatian&filter=tidak-aktif",
      "/krama-mipil?tab=perhatian&filter=akan-habis",
    ]);
  });

  it("memuat Pemasih tidak aktif dan akan habis, tertaut ke tab Perlu Perhatian", () => {
    const r = susunPerhatian({
      demografi: demografi(),
      bisaBuka: () => true,
      pemasih: { tidakAktif: 3, akanHabis: 2 },
    });
    expect(r.map((x) => x.href)).toEqual([
      "/krama-pemasih?tab=perhatian&filter=tidak-aktif",
      "/krama-pemasih?tab=perhatian&filter=akan-habis",
    ]);
    expect(susunPerhatian({ demografi: demografi(), bisaBuka: () => true, pemasih: { tidakAktif: 0, akanHabis: 0 } })).toEqual([]);
  });
});
