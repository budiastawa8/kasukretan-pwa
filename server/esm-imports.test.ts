import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Fungsi Vercel (api/index.ts) dimuat oleh Node ESM biasa, tanpa bundler. Impor relatif
 * tanpa ekstensi (`./date-iso`) jalan di tsx/vitest tetapi membuat fungsi crash di
 * produksi (ERR_MODULE_NOT_FOUND → FUNCTION_INVOCATION_FAILED). Tes ini menelusuri seluruh
 * rantai impor dari api/index.ts dan menolak impor relatif tanpa ekstensi `.js`/`.json`.
 */
const ROOT = resolve(__dirname, "..");
const IMPOR = /(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

function spesifier(sumber: string): string[] {
  const hasil: string[] = [];
  // Komentar dibuang agar contoh impor di dokumentasi tidak ikut terhitung.
  const bersih = sumber.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const m of bersih.matchAll(IMPOR)) hasil.push(m[1] ?? m[2] ?? m[3]);
  return hasil.filter((s) => s.startsWith("."));
}

/** `./x.js` → `./x.ts` (sumber TypeScript yang dikompilasi Vercel). */
function keSumber(jalur: string): string {
  return jalur.replace(/\.js$/, ".ts");
}

function telusuri(entry: string): { pelanggaran: string[]; berkas: string[] } {
  const pelanggaran: string[] = [];
  const dikunjungi = new Set<string>();
  const antrean = [entry];
  while (antrean.length > 0) {
    const berkas = antrean.pop()!;
    if (dikunjungi.has(berkas)) continue;
    dikunjungi.add(berkas);
    const rel = berkas.slice(ROOT.length + 1).replace(/\\/g, "/");
    for (const spec of spesifier(readFileSync(berkas, "utf8"))) {
      if (/\.json$/.test(spec)) continue;
      if (!/\.(js|mjs)$/.test(spec)) {
        pelanggaran.push(`${rel}: impor "${spec}" tanpa ekstensi .js`);
        continue;
      }
      const target = keSumber(resolve(dirname(berkas), spec));
      if (!existsSync(target)) {
        pelanggaran.push(`${rel}: impor "${spec}" menunjuk berkas yang tidak ada`);
        continue;
      }
      antrean.push(target);
    }
  }
  return { pelanggaran, berkas: [...dikunjungi] };
}

describe("impor ESM fungsi Vercel", () => {
  it("seluruh rantai impor api/index.ts memakai ekstensi .js (Node ESM tanpa bundler)", () => {
    const { pelanggaran, berkas } = telusuri(resolve(ROOT, "api/index.ts"));
    expect(berkas.length).toBeGreaterThan(5); // pastikan penelusuran benar-benar berjalan
    expect(pelanggaran).toEqual([]);
  });

  it("mendeteksi impor tanpa ekstensi (pemeriksa itu sendiri berfungsi)", () => {
    expect(spesifier(`import { a } from "./tanpa-ekstensi";\nimport b from "./ok.js";\nimport c from "pkg";`)).toEqual([
      "./tanpa-ekstensi",
      "./ok.js",
    ]);
  });
});
