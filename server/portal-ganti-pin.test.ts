import { describe, expect, it } from "vitest";
import { validasiPinBaruPortal } from "./portal-auth";

describe("validasiPinBaruPortal", () => {
  it("menerima PIN 4–8 digit yang berbeda dari PIN lama", () => {
    expect(validasiPinBaruPortal("12031975", "4821")).toBeNull();
    expect(validasiPinBaruPortal("1234", "12345678")).toBeNull();
  });
  it("menolak PIN bukan angka atau panjang tidak sesuai", () => {
    expect(validasiPinBaruPortal("1234", "123")).not.toBeNull();
    expect(validasiPinBaruPortal("1234", "123456789")).not.toBeNull();
    expect(validasiPinBaruPortal("1234", "12ab")).not.toBeNull();
  });
  it("menolak PIN baru yang sama dengan PIN lama", () => {
    expect(validasiPinBaruPortal("4821", "4821")).not.toBeNull();
  });
});
