import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Card } from "../ui/Card";

export type PerhatianItem = {
  id: string;
  teks: string;
  /** Rincian kecil di bawah teks (mis. nominal). */
  sub?: string;
  /** Tautan hanya diisi bila peran boleh membuka halamannya. */
  href?: string;
};

export function DashboardPerhatian({ items }: { items: PerhatianItem[] }) {
  // Tidak ada masalah = tidak ada panel (dashboard tetap lengang).
  if (items.length === 0) return null;

  return (
    <Card className="!p-0 border-amber-300 bg-amber-50/50">
      <div className="flex items-center gap-2 border-b border-amber-200/80 px-3.5 py-2">
        <AlertTriangle size={15} className="shrink-0 text-amber-800" />
        <h3 className="text-sm font-semibold text-amber-950">Perlu perhatian</h3>
      </div>
      <ul className="divide-y divide-amber-200/70">
        {items.map((item) => {
          const isi = (
            <div className="flex items-center gap-2 px-3.5 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-amber-950">{item.teks}</p>
                {item.sub ? <p className="text-[11px] text-amber-900/70">{item.sub}</p> : null}
              </div>
              {item.href ? <ArrowRight size={14} className="shrink-0 text-amber-800" /> : null}
            </div>
          );
          return (
            <li key={item.id}>
              {item.href ? (
                <Link to={item.href} className="block hover:bg-amber-100/60">
                  {isi}
                </Link>
              ) : (
                isi
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
