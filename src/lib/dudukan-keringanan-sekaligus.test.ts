import { describe, expect, it } from "vitest";
import { bacaKeringananSekaligus, hitungBulanPotongDudukan } from "./dudukan-hitung";

describe("keringanan dudukan bayar sekaligus", () => {
  const kebijakan = { bayar: 12, potong: 2 };

  it("12 bulan → potong 2; kurang dari 12 → 0; 24 → 4", () => {
    expect(hitungBulanPotongDudukan(12, kebijakan)).toBe(2);
    expect(hitungBulanPotongDudukan(11, kebijakan)).toBe(0);
    expect(hitungBulanPotongDudukan(23, kebijakan)).toBe(2);
    expect(hitungBulanPotongDudukan(24, kebijakan)).toBe(4);
  });

  it("kebijakan nonaktif → 0", () => {
    expect(hitungBulanPotongDudukan(12, null)).toBe(0);
  });

  it("bacaKeringananSekaligus menolak konfigurasi tidak valid", () => {
    expect(bacaKeringananSekaligus({ keringanan_dudukan_bulan_bayar: 12, keringanan_dudukan_bulan_potong: 0 })).toBeNull();
    expect(bacaKeringananSekaligus({ keringanan_dudukan_bulan_bayar: 2, keringanan_dudukan_bulan_potong: 2 })).toBeNull();
    expect(bacaKeringananSekaligus({ keringanan_dudukan_bulan_bayar: 12, keringanan_dudukan_bulan_potong: 2 })).toEqual(kebijakan);
    expect(bacaKeringananSekaligus(null)).toBeNull();
  });
});
