import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronRight, Circle, ListChecks, X } from "lucide-react";
import { DESA_ADAT_UPDATED_EVENT, getDesaAdat, isDesaConfigured } from "../../lib/services/desa";
import { listBanjar, listJenisMipil } from "../../lib/services/master";
import { listIuranPaturunan } from "../../lib/services/iuran-paturunan";
import { listAkunKeuangan } from "../../lib/services/akun-keuangan";
import { listUsers } from "../../lib/services/users";
import { settingsPath } from "../../lib/settings-routes";
import { cn } from "../../lib/utils";

type Step = { id: string; label: string; hint: string; to: string; done: boolean };

const HIDE_KEY = "kasukretan_setup_checklist_hidden";

/**
 * Panduan penyiapan desa baru (admin). Pengaturan tersebar di Pengaturan, Master
 * dan Paturunan — daftar ini menunjukkan urutannya dan mana yang sudah beres.
 * Hilang sendiri bila semua langkah selesai; bisa disembunyikan manual.
 */
export function DashboardSetupChecklist() {
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === "1");

  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    const load = async () => {
      const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
      const [desa, banjar, jenis, iuran, akun, users] = await Promise.all([
        getDesaAdat().catch(() => null),
        safe(listBanjar()),
        safe(listJenisMipil()),
        safe(listIuranPaturunan()),
        safe(listAkunKeuangan()),
        safe(listUsers()),
      ]);
      if (cancelled) return;
      setSteps([
        {
          id: "desa",
          label: "Profil & kode wilayah desa",
          hint: "Nama desa adat dan kode kabupaten/kecamatan/desa untuk penomoran kartu.",
          to: settingsPath(),
          done: isDesaConfigured(desa),
        },
        {
          id: "banjar",
          label: "Banjar, tempek & arahan",
          hint: "Wilayah tempat krama terdaftar.",
          to: "/master?tab=wilayah",
          done: banjar.length > 0,
        },
        {
          id: "jenis",
          label: "Jenis krama & tarif",
          hint: "Jenis Krama Mipil/Tamiu beserta nominal dudukan.",
          to: "/master?tab=jenis",
          done: jenis.length > 0,
        },
        {
          id: "iuran",
          label: "Iuran paturunan",
          hint: "Jenis iuran wajib krama Mipil yang akan ditagih.",
          to: "/paturunan",
          done: iuran.length > 0,
        },
        {
          id: "akun",
          label: "Akun keuangan",
          hint: "Akun kas/bank tempat pembayaran dicatat.",
          to: "/master?tab=keuangan",
          done: akun.length > 0,
        },
        {
          id: "pengguna",
          label: "Akun staf",
          hint: "Tambahkan operator, keuangan, atau prajuru selain admin.",
          to: settingsPath("pengguna"),
          done: users.length > 1,
        },
      ]);
    };
    void load();
    window.addEventListener(DESA_ADAT_UPDATED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(DESA_ADAT_UPDATED_EVENT, load);
    };
  }, [hidden]);

  if (hidden || !steps) return null;
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;
  const nextId = steps.find((s) => !s.done)?.id;

  return (
    <section className="rounded-xl border border-copper-200 bg-card p-3 shadow-sm sm:p-4">
      <div className="mb-2 flex items-start gap-2">
        <ListChecks size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-copper-600" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-copper-950">Penyiapan desa</h3>
          <p className="text-xs text-muted">
            {doneCount} dari {steps.length} langkah selesai. Ikuti urutannya agar pendataan dan laporan
            berjalan benar.
          </p>
        </div>
        <button
          type="button"
          className="rounded-md p-1.5 text-copper-500 hover:bg-copper-100 hover:text-copper-800"
          title="Sembunyikan panduan"
          aria-label="Sembunyikan panduan penyiapan"
          onClick={() => {
            localStorage.setItem(HIDE_KEY, "1");
            setHidden(true);
          }}
        >
          <X size={16} />
        </button>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-copper-100">
        <div
          className="h-full rounded-full bg-copper-500 transition-all"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="space-y-1">
        {steps.map((s, i) => (
          <li key={s.id}>
            <Link
              to={s.to}
              className={cn(
                "flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-copper-50",
                s.id === nextId && "bg-copper-50 ring-1 ring-copper-300"
              )}
            >
              {s.done ? (
                <CheckCircle2 size={18} className="shrink-0 text-emerald-700" aria-label="Selesai" />
              ) : (
                <Circle size={18} className="shrink-0 text-copper-400" aria-label="Belum" />
              )}
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-sm font-medium",
                    s.done ? "text-muted line-through" : "text-copper-950"
                  )}
                >
                  {i + 1}. {s.label}
                </span>
                {!s.done && <span className="block text-xs text-muted">{s.hint}</span>}
              </span>
              <ChevronRight size={16} className="shrink-0 text-copper-400" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
