import { describe, expect, it } from "vitest";
import { pinDariTanggalLahir } from "./krama-portal";

describe("pinDariTanggalLahir", () => {
  it("mengubah yyyy-mm-dd menjadi ddmmyyyy", () => {
    expect(pinDariTanggalLahir("1975-03-12")).toBe("12031975");
    expect(pinDariTanggalLahir("2001-11-20T00:00:00")).toBe("20112001");
  });
  it("null untuk kosong atau format tidak valid", () => {
    expect(pinDariTanggalLahir(null)).toBeNull();
    expect(pinDariTanggalLahir("")).toBeNull();
    expect(pinDariTanggalLahir("12/03/1975")).toBeNull();
  });
});
