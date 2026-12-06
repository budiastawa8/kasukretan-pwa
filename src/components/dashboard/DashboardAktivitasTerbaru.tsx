import { Card } from "../ui/Card";
import { cn, formatTanggalSingkat } from "../../lib/utils";
import { formatRupiah } from "../../lib/paturunan-hitung";
import type {
  DashboardAktivitas,
  DashboardAktivitasJenis,
} from "../../lib/services/dashboard-ringkasan";

/** Warna per jenis sengaja dibedakan (dipakai pengguna untuk membedakan transaksi). */
const JENIS: Record<DashboardAktivitasJenis, { label: string; badge: string }> = {
  paturunan: { label: "Paturunan", badge: "bg-teal-100 text-teal-800" },
  dudukan: { label: "Dudukan", badge: "bg-violet-100 text-violet-800" },
  penerimaan_lain: { label: "Penerimaan lain", badge: "bg-amber-100 text-amber-800" },
  pemasukan: { label: "Pemasukan", badge: "bg-emerald-100 text-emerald-800" },
  pengeluaran: { label: "Pengeluaran", badge: "bg-rose-100 text-rose-800" },
};

export function DashboardAktivitasTerbaru({ items }: { items: DashboardAktivitas[] }) {
  return (
    <Card className="!p-0">
      <div className="border-b border-copper-200/70 px-3.5 py-2">
        <h3 className="text-sm font-semibold text-copper-950">Aktivitas terbaru</h3>
        <p className="text-[11px] text-muted">Transaksi terakhir yang tercatat</p>
      </div>
      {items.length === 0 ? (
        <p className="px-3.5 py-3 text-sm text-muted">Belum ada transaksi.</p>
      ) : (
        <ul className="divide-y divide-copper-100">
          {items.map((a) => {
            const j = JENIS[a.jenis];
            return (
              <li key={`${a.jenis}-${a.id}`} className="flex items-center gap-2.5 px-3.5 py-2">
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    j.badge
                  )}
                >
                  {j.label}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-copper-950">{a.label || "—"}</p>
                  <p className="text-[11px] text-muted tabular-nums">{formatTanggalSingkat(a.tanggal)}</p>
                </div>
                <p
                  className={cn(
                    "shrink-0 text-sm font-semibold tabular-nums",
                    a.jenis === "pengeluaran" ? "text-rose-700" : "text-copper-950"
                  )}
                >
                  {a.jenis === "pengeluaran" ? "−" : ""}
                  {formatRupiah(a.jumlah)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
