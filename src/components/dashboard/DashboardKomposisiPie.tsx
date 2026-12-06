import { Link } from "react-router-dom";
import { UserCircle, UserSquare, Users, type LucideIcon } from "lucide-react";
import { Card } from "../ui/Card";
import { cn } from "../../lib/utils";
import { hitungIrisan } from "../../lib/pie-irisan";

type Seri = {
  key: "mipil" | "krama_tamiu" | "tamiu";
  label: string;
  icon: LucideIcon;
  fill: string;
  dot: string;
  text: string;
  href: string;
};

/** Warna sama dengan grafik per banjar agar konsisten (teal / ungu / kuning tua). */
const SERI: Seri[] = [
  { key: "mipil", label: "Krama Mipil", icon: Users, fill: "fill-teal-600", dot: "bg-teal-600", text: "text-teal-700", href: "/krama-mipil" },
  { key: "krama_tamiu", label: "Krama Tamiu", icon: UserCircle, fill: "fill-violet-600", dot: "bg-violet-600", text: "text-violet-700", href: "/krama-pemasih" },
  { key: "tamiu", label: "Tamiu", icon: UserSquare, fill: "fill-amber-600", dot: "bg-amber-600", text: "text-amber-700", href: "/krama-pemasih" },
];

/** Grafik donut (irisan lingkaran + lubang tengah). */
export function DashboardKomposisiPie({
  mipil,
  kramaTamiu,
  tamiu,
  className,
}: {
  mipil: number;
  kramaTamiu: number;
  tamiu: number;
  className?: string;
}) {
  const nilai = { mipil, krama_tamiu: kramaTamiu, tamiu };
  const total = mipil + kramaTamiu + tamiu;
  const irisan = hitungIrisan(SERI.map((s) => ({ key: s.key, value: nilai[s.key] })));
  const persenDari = (key: Seri["key"]) => irisan.find((i) => i.key === key)?.persen ?? 0;

  return (
    <Card compact className={cn("!p-3", className)}>
      <div className="mb-2">
        <h4 className="text-sm font-semibold text-copper-950">Total krama aktif</h4>
        <p className="mt-0.5 text-[11px] text-muted">Perbandingan Krama Mipil, Krama Tamiu, dan Tamiu</p>
      </div>

      {total === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Belum ada krama aktif.</p>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <svg
            viewBox="0 0 100 100"
            className="h-36 w-36 shrink-0"
            role="img"
            aria-label={`Krama aktif: Mipil ${mipil}, Krama Tamiu ${kramaTamiu}, Tamiu ${tamiu}`}
          >
            {irisan.map((i) => {
              const seri = SERI.find((s) => s.key === i.key)!;
              return i.penuh ? (
                <circle key={i.key} cx="50" cy="50" r="50" className={seri.fill} />
              ) : (
                <path key={i.key} d={i.path!} className={cn(seri.fill, "stroke-card")} strokeWidth="1" />
              );
            })}
            {/* Lubang tengah = donut; total krama ditulis di dalamnya. */}
            <circle cx="50" cy="50" r="31" className="fill-card" />
            <text
              x="50"
              y="50"
              textAnchor="middle"
              className="fill-copper-950 text-[17px] font-bold"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {total}
            </text>
            <text x="50" y="62" textAnchor="middle" className="fill-muted text-[7px]">
              krama aktif
            </text>
          </svg>

          <ul className="min-w-[11rem] space-y-1.5">
            {SERI.map((s) => (
              <li key={s.key}>
                <Link
                  to={s.href}
                  className="flex items-center gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-copper-50"
                >
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", s.dot)} />
                  <s.icon size={14} className={cn("shrink-0", s.text)} />
                  <span className="flex-1 text-copper-900">{s.label}</span>
                  <span className="font-bold tabular-nums text-copper-950">{nilai[s.key]}</span>
                  <span className="w-9 text-right text-[11px] tabular-nums text-muted">
                    {persenDari(s.key)}%
                  </span>
                </Link>
              </li>
            ))}
            <li className="flex items-center gap-2 border-t border-copper-200/70 px-1.5 pt-1.5 text-sm">
              <span className="flex-1 font-medium text-copper-900">Total</span>
              <span className="font-bold tabular-nums text-copper-950">{total}</span>
              <span className="w-9" />
            </li>
          </ul>
        </div>
      )}
    </Card>
  );
}
