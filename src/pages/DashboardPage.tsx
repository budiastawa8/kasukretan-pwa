import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DESA_ADAT_UPDATED_EVENT, getDesaAdatWithMedia, isDesaConfigured } from "../lib/services/desa";
import {
  getDemografiKrama,
  type LaporanEksekutifDemografi,
} from "../lib/services/laporan-eksekutif";
import {
  getDashboardRingkasan,
  type DashboardRingkasan,
} from "../lib/services/dashboard-ringkasan";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { cn } from "../lib/utils";
import { getLastStaffApiProbe, isStaffApiReady, probeStaffApi } from "../lib/staff-api";
import { initStaffDatabase } from "../lib/db/init";
import { useIsPhoneClient } from "../hooks/useClientFormFactor";
import { DashboardKomposisiBanjarChart } from "../components/dashboard/DashboardKomposisiBanjarChart";
import { DashboardMenuGrid } from "../components/dashboard/DashboardMenuGrid";
import { DashboardSetupChecklist } from "../components/dashboard/DashboardSetupChecklist";
import { DashboardPerhatian } from "../components/dashboard/DashboardPerhatian";
import { DashboardAktivitasTerbaru } from "../components/dashboard/DashboardAktivitasTerbaru";
import { DashboardSkeleton } from "../components/dashboard/DashboardSkeleton";
import { susunPerhatian } from "../lib/dashboard-perhatian";
import { formatRupiah } from "../lib/paturunan-hitung";
import { canAccessPath, canViewLaporan, isAdmin } from "../lib/auth-roles";
import { JenisKramaBreakdownTable } from "../components/laporan/JenisKramaBreakdownTable";
import { useAuth } from "../context/AuthContext";
import { ArrowRight, ChevronDown, Landmark, RefreshCw, TrendingDown, TrendingUp, Users } from "lucide-react";

function greetingJam(): string {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

function tanggalHariIni(): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function namaBulan(tahun: number, bulan: number): string {
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(
    new Date(tahun, bulan - 1, 1)
  );
}

function DashboardDesaLogo({ logoUrl }: { logoUrl: string }) {
  if (logoUrl) {
    return (
      <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-xl bg-copper-50 p-1.5 sm:p-2 shadow-md ring-1 ring-copper-100/50">
        <img
          src={logoUrl}
          alt="Logo Desa Adat"
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-xl bg-copper-50/95 p-2 sm:p-3 backdrop-blur-sm ring-1 ring-copper-100/40">
      <Landmark size={28} className="text-copper-700" strokeWidth={1.5} />
    </div>
  );
}

/** Pemasukan & pengeluaran bulan berjalan dalam satu kartu ringkas. */
function KartuBulanIni({
  ringkasan,
  href,
}: {
  ringkasan: DashboardRingkasan;
  href?: string;
}) {
  const isi = (
    <Card className="!p-0 h-full">
      <div className="border-b border-copper-200/70 px-3.5 py-2">
        <h3 className="text-sm font-semibold text-copper-950">
          {namaBulan(ringkasan.periode.tahun, ringkasan.periode.bulan)}
        </h3>
        <p className="text-[11px] text-muted">Kas bulan berjalan</p>
      </div>
      <div className="divide-y divide-copper-100">
        <div className="flex items-center gap-2.5 px-3.5 py-2.5">
          <TrendingUp size={18} className="shrink-0 text-emerald-700" />
          <span className="flex-1 text-sm text-copper-900">Pemasukan</span>
          <span className="text-base font-bold tabular-nums text-emerald-800">
            {formatRupiah(ringkasan.pemasukan_bulan)}
          </span>
        </div>
        <div className="flex items-center gap-2.5 px-3.5 py-2.5">
          <TrendingDown size={18} className="shrink-0 text-rose-700" />
          <span className="flex-1 text-sm text-copper-900">Pengeluaran</span>
          <span className="text-base font-bold tabular-nums text-rose-800">
            {formatRupiah(ringkasan.pengeluaran_bulan)}
          </span>
        </div>
      </div>
    </Card>
  );
  return href ? (
    <Link to={href} className="block hover:opacity-95">
      {isi}
    </Link>
  ) : (
    isi
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<LaporanEksekutifDemografi | null>(null);
  const [ringkasan, setRingkasan] = useState<DashboardRingkasan | null>(null);
  const [ringkasanError, setRingkasanError] = useState("");
  const [desaNama, setDesaNama] = useState("");
  const [desaLogoUrl, setDesaLogoUrl] = useState("");
  const [desaOk, setDesaOk] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectError, setConnectError] = useState("");
  const [diperbarui, setDiperbarui] = useState<Date | null>(null);

  const isPhone = useIsPhoneClient();
  const peran = user?.peran;
  const lihatKeuangan = canViewLaporan(peran);

  const load = useCallback(
    async (paksaMuatUlang = false) => {
      setLoading(true);
      setError("");
      setConnectError("");
      setRingkasanError("");
      try {
        if (!isStaffApiReady()) {
          const ok = await probeStaffApi(true);
          if (!ok) {
            const probe = getLastStaffApiProbe();
            const detail = probe?.dbError?.trim();
            setConnectError(
              detail
                ? `Server belum siap: ${detail}`
                : "Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi."
            );
            setData(null);
            return;
          }
          await initStaffDatabase();
        }

        // Ringkasan keuangan gagal tidak boleh menghalangi demografi.
        const ringkasanTask = lihatKeuangan
          ? getDashboardRingkasan({ paksaMuatUlang }).then(
              (r) => ({ r, err: "" }),
              (e) => ({ r: null as DashboardRingkasan | null, err: String(e) })
            )
          : Promise.resolve({ r: null as DashboardRingkasan | null, err: "" });

        const [demografi, desa, ring] = await Promise.all([
          getDemografiKrama({ paksaMuatUlang }),
          getDesaAdatWithMedia(),
          ringkasanTask,
        ]);
        setData(demografi);
        setRingkasan(ring.r);
        setRingkasanError(ring.err);
        setDesaNama(desa?.nama_desa_adat?.trim() ?? "");
        setDesaLogoUrl(desa?.logo_url?.trim() ?? "");
        setDesaOk(isDesaConfigured(desa));
        setDiperbarui(new Date());
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    },
    [lihatKeuangan]
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onDesaUpdated = () => {
      void load();
    };
    window.addEventListener(DESA_ADAT_UPDATED_EVENT, onDesaUpdated);
    return () => window.removeEventListener(DESA_ADAT_UPDATED_EVENT, onDesaUpdated);
  }, [load]);

  const perhatian = useMemo(
    () =>
      susunPerhatian({
        demografi: data,
        bisaBuka: (path) => canAccessPath(peran, path),
      }),
    [data, peran]
  );

  if (connectError) {
    return (
      <div className="space-y-4">
        <Card className="!p-5 space-y-3">
          <p className="text-sm text-copper-900 font-medium">Ringkasan belum dapat dimuat</p>
          <p className="text-sm text-muted leading-relaxed">{connectError}</p>
          <p className="text-[11px] text-muted leading-relaxed">
            Pastikan alamat aplikasi benar dan server dapat dijangkau
            (API <code className="text-[10px]">/api/health</code> harus merespons).
          </p>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Coba lagi
          </Button>
        </Card>
      </div>
    );
  }

  const mipilCount = data?.mipil ?? 0;
  const kramaTamiuCount = data?.krama_tamiu ?? 0;
  const tamiuCount = data?.tamiu ?? 0;
  const totalKramaAktif = mipilCount + kramaTamiuCount + tamiuCount;

  return (
    <div className={cn(isPhone ? "space-y-3" : "space-y-4")}>
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border border-copper-900/20 px-4 shadow-md shadow-copper-950/25 sm:rounded-2xl sm:px-6",
          isPhone ? "py-3.5" : "py-4",
          desaOk
            ? "bg-gradient-to-br from-copper-600 via-copper-800 to-red-900 text-white"
            : "bg-gradient-to-br from-red-900 via-[#8b3a2f] to-copper-950 text-white"
        )}
      >
        <div
          className="pointer-events-none absolute -right-6 -top-10 h-40 w-40 rounded-full bg-copper-300/20 blur-2xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-8 -left-4 h-32 w-32 rounded-full bg-red-950/30 blur-xl"
          aria-hidden
        />
        <div className="relative flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            <DashboardDesaLogo logoUrl={desaLogoUrl} />
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-copper-100/90">
                Desa Adat
              </p>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-0.5 truncate text-copper-50">
                {desaNama || "Belum dikonfigurasi"}
              </h2>
              {!desaOk && (
                <p className="text-xs sm:text-sm text-copper-100/90 mt-1.5">
                  Lengkapi profil desa di Pengaturan agar laporan dan cetak berjalan benar.
                </p>
              )}
              {totalKramaAktif > 0 && (
                <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-medium backdrop-blur-sm">
                    <Users size={13} />
                    {totalKramaAktif} krama aktif
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="shrink-0 text-left sm:text-right w-full sm:w-auto">
            <p className="text-sm sm:text-base font-medium text-copper-50/95">
              {greetingJam()}
              {user?.nama ? `, ${user.nama}` : ""}
            </p>
            <p className="text-xs sm:text-sm text-copper-100/75 mt-0.5">{tanggalHariIni()}</p>
          </div>
        </div>
      </div>

      {isAdmin(peran) ? <DashboardSetupChecklist /> : null}

      {isPhone ? <DashboardMenuGrid peran={peran} /> : null}

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {loading && !data ? (
        <DashboardSkeleton />
      ) : data ? (
        <>
          {lihatKeuangan ? <DashboardPerhatian items={perhatian} /> : null}

          {lihatKeuangan && ringkasanError ? (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Ringkasan keuangan belum dapat dimuat. Data krama tetap ditampilkan.
            </p>
          ) : null}

          {lihatKeuangan && ringkasan ? (
            <div className="grid gap-3 lg:grid-cols-2">
              <KartuBulanIni
                ringkasan={ringkasan}
                href={canAccessPath(peran, "/laporan/buku-kas") ? "/laporan/buku-kas" : undefined}
              />
              <DashboardAktivitasTerbaru items={ringkasan.aktivitas} />
            </div>
          ) : null}

          <details className="group rounded-lg border border-copper-300/75 bg-card shadow-sm shadow-copper-900/8">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-copper-950">Komposisi krama</span>
                <span className="block truncate text-[11px] text-muted tabular-nums">
                  Mipil {mipilCount} · Krama Tamiu {kramaTamiuCount} · Tamiu {tamiuCount}
                </span>
              </span>
              <ChevronDown size={16} className="shrink-0 text-copper-700 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-3 border-t border-copper-200/70 p-3">
              <DashboardKomposisiBanjarChart items={data.per_banjar ?? []} />
              <div className="grid gap-3 lg:grid-cols-3">
                <JenisKramaBreakdownTable
                  title="Jenis Krama Mipil"
                  total={data.mipil}
                  rows={data.per_jenis.mipil}
                />
                <JenisKramaBreakdownTable
                  title="Jenis Krama Tamiu"
                  total={data.krama_tamiu}
                  rows={data.per_jenis.krama_tamiu}
                />
                <JenisKramaBreakdownTable
                  title="Jenis Tamiu"
                  total={data.tamiu}
                  rows={data.per_jenis.tamiu}
                />
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-1 text-xs text-copper-800">
            <Link to="/laporan/eksekutif" className="hover:underline inline-flex items-center gap-1">
              Ringkasan eksekutif <ArrowRight size={12} />
            </Link>
            <Link to="/laporan" className="hover:underline">
              Semua laporan
            </Link>
            <span className="ml-auto inline-flex items-center gap-2 text-[11px] text-muted">
              {diperbarui
                ? `Diperbarui pukul ${diperbarui.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
                : null}
              <button
                type="button"
                onClick={() => void load(true)}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-md border border-copper-300/80 px-2 py-1 text-copper-900 hover:bg-copper-50 disabled:opacity-50"
              >
                <RefreshCw size={12} className={cn(loading && "animate-spin")} />
                Muat ulang
              </button>
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}
