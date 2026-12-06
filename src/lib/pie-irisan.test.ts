import { describe, expect, it } from "vitest";
import { hitungIrisan } from "./pie-irisan";

describe("hitungIrisan", () => {
  it("kosong bila total 0", () => {
    expect(hitungIrisan([{ key: "a", value: 0 }, { key: "b", value: 0 }])).toEqual([]);
  });

  it("melewati nilai nol dan menghitung persen", () => {
    const r = hitungIrisan([
      { key: "mipil", value: 50 },
      { key: "kt", value: 25 },
      { key: "t", value: 25 },
      { key: "kosong", value: 0 },
    ]);
    expect(r.map((x) => x.key)).toEqual(["mipil", "kt", "t"]);
    expect(r.map((x) => x.persen)).toEqual([50, 25, 25]);
    expect(r.every((x) => x.path && !x.penuh)).toBe(true);
  });

  it("satu irisan saja = lingkaran penuh (tanpa path)", () => {
    const r = hitungIrisan([{ key: "mipil", value: 10 }, { key: "kt", value: 0 }]);
    expect(r).toEqual([{ key: "mipil", value: 10, persen: 100, path: null, penuh: true }]);
  });

  it("irisan lebih dari setengah memakai large-arc flag 1", () => {
    const [besar, kecil] = hitungIrisan([{ key: "a", value: 75 }, { key: "b", value: 25 }]);
    expect(besar.path).toMatch(/A 50 50 0 1 1/);
    expect(kecil.path).toMatch(/A 50 50 0 0 1/);
  });
});
