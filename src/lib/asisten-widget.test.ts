import { describe, expect, it } from "vitest";
import { bacaWidgetConfig, widgetAktifDiPath } from "./asisten-widget";

describe("widgetAktifDiPath", () => {
  it("aktif di portal dan halaman publik", () => {
    expect(widgetAktifDiPath("/portal")).toBe(true);
    expect(widgetAktifDiPath("/portal/kartu")).toBe(true);
    expect(widgetAktifDiPath("/portal/login")).toBe(true);
    expect(widgetAktifDiPath("/cek-petugas/123")).toBe(true);
    expect(widgetAktifDiPath("/cek-tunggakan-paturunan")).toBe(true);
  });
  it("nonaktif di area staf", () => {
    for (const p of ["/", "/login", "/keuangan", "/krama-mipil/1", "/portalx", "/laporan/buku-kas"]) {
      expect(widgetAktifDiPath(p)).toBe(false);
    }
  });
});

describe("bacaWidgetConfig", () => {
  it("valid", () => {
    expect(bacaWidgetConfig("https://jawabin-two.vercel.app/", " wk_8d089d84 ")).toEqual({
      url: "https://jawabin-two.vercel.app",
      key: "wk_8d089d84",
    });
  });
  it("kosong/tidak valid → null", () => {
    expect(bacaWidgetConfig(undefined, undefined)).toBeNull();
    expect(bacaWidgetConfig("https://x.app", "")).toBeNull();
    expect(bacaWidgetConfig("http://x.app", "wk_abc")).toBeNull();
    expect(bacaWidgetConfig("bukan-url", "wk_abc")).toBeNull();
    expect(bacaWidgetConfig("https://x.app", "abc")).toBeNull();
  });
});
