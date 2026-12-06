export type PieItem = { key: string; value: number };

export type PieIrisan = {
  key: string;
  value: number;
  /** Persen dibulatkan (0–100). */
  persen: number;
  /** Path SVG irisan; null bila irisan = seluruh lingkaran (pakai <circle>). */
  path: string | null;
  penuh: boolean;
};

function titik(cx: number, cy: number, r: number, sudut: number): [number, number] {
  return [cx + r * Math.cos(sudut), cy + r * Math.sin(sudut)];
}

/**
 * Irisan grafik lingkaran mulai dari jam 12, searah jarum jam.
 * Nilai ≤ 0 dilewati; total 0 menghasilkan daftar kosong.
 */
export function hitungIrisan(items: PieItem[], cx = 50, cy = 50, r = 50): PieIrisan[] {
  const aktif = items.filter((i) => Number.isFinite(i.value) && i.value > 0);
  const total = aktif.reduce((s, i) => s + i.value, 0);
  if (total <= 0) return [];

  let mulai = -Math.PI / 2;
  return aktif.map((i) => {
    const bagian = i.value / total;
    const persen = Math.round(bagian * 100);
    if (bagian >= 1) {
      return { key: i.key, value: i.value, persen: 100, path: null, penuh: true };
    }
    const selesai = mulai + bagian * 2 * Math.PI;
    const [x1, y1] = titik(cx, cy, r, mulai);
    const [x2, y2] = titik(cx, cy, r, selesai);
    const besar = bagian > 0.5 ? 1 : 0;
    const path = `M ${cx} ${cy} L ${x1.toFixed(3)} ${y1.toFixed(3)} A ${r} ${r} 0 ${besar} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
    mulai = selesai;
    return { key: i.key, value: i.value, persen, path, penuh: false };
  });
}
