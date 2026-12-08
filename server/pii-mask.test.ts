import { describe, expect, it } from "vitest";
import { samarkanBaris } from "./pii-mask.js";

const baris = [{ id: 1, nama: "Wayan", nik_kependudukan: "5103012345670001", no_hp: "081234567890", alamat_domisili: "Jl. Pura 1", nik_atau_nika: null }];

describe("samarkanBaris", () => {
  it("admin & operator tetap lengkap", () => {
    expect(samarkanBaris("admin", baris)).toEqual(baris);
    expect(samarkanBaris("operator", baris)).toEqual(baris);
    expect(samarkanBaris("keuangan", baris)).toEqual(baris);
  });
  it("prajuru: NIK, HP, alamat disamarkan", () => {
    const r = "prajuru" as const;
    const [o] = samarkanBaris(r, baris) as Record<string, unknown>[];
    expect(o.nik_kependudukan).toBe("5103********0001".slice(0, 4) + "*".repeat(10) + "01");
    expect(o.no_hp).toBe("*********890");
    expect(o.alamat_domisili).toBe("****");
    expect(o.nik_atau_nika).toBeNull();
    expect(o.nama).toBe("Wayan");
  });
  it("petugas: NIK & HP disamarkan, alamat tetap", () => {
    const [o] = samarkanBaris("petugas", baris) as Record<string, unknown>[];
    expect(o.no_hp).toBe("*********890");
    expect(o.alamat_domisili).toBe("Jl. Pura 1");
  });
});
