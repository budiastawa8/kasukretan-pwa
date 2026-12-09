import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DESA_ADAT_UPDATED_EVENT, getDesaAdatWithMedia, isDesaConfigured } from "../lib/services/desa";
import {
  getDemografiKrama,
  type LaporanEksekutifDemografi,
} from "../lib/services/laporan-eksekutif";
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
import { DashboardKomposisiPie } from "../components/dashboard/DashboardKomposisiPie";
import { DashboardSkeleton } from "../components/dashboard/DashboardSkeleton";
import { getPemasihPerhatianRingkasan } from "../lib/services/krama";
import { susunPerhatian } from "../lib/dashboard-perhatian";
import { canAccessPath, canViewLaporan, isAdmin } from "../lib/auth-roles";
import { JenisKramaBreakdownTable } from "../components/laporan/JenisKramaBreakdownTable";
import { useAuth } from "../context/AuthContext";
import { ArrowRight, Landmark, RefreshCw, Users } from "lucide-react";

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

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<LaporanEksekutifDemografi | null>(null);
  const [desaNama, setDesaNama] = useState("");
  const [desaLogoUrl, setDesaLogoUrl] = useState("");
  const [desaOk, setDesaOk] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectError, setConnectError] = useState("");
  const [pemasihRingkasan, setPemasihRingkasan] = useState<{ tidakAktif: number; akanHabis: number } | null>(null);
  const [pipilRingkasan, setPipilRingkasan] = useState<{ tidakAktif: number; akanHabis: number } | null>(null);
  const [diperbarui, setDiperbarui] = useState<Date | null>(null);

  const isPhone = useIsPhoneClient();
  const peran = user?.peran;
  const lihatPerhatian = canViewLaporan(peran);

  const load = useCallback(
    async (paksaMuatUlang = false) => {
      setLoading(true);
      setError("");
      setConnectError("");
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

        const [demografi, desa] = await Promise.all([
          getDemografiKrama({ paksaMuatUlang }),
          getDesaAdatWithMedia(),
        ]);
        setData(demografi);
        getPemasihPerhatianRingkasan()
          .then(setPemasihRingkasan)
          .catch(() => setPemasihRingkasan(null));
        getPemasihPerhatianRingkasan("mipil")
          .then(setPipilRingkasan)
          .catch(() => setPipilRingkasan(null));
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
    []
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
        pemasih: pemasihRingkasan,
        pipil: pipilRingkasan,
      }),
    [data, peran, pemasihRingkasan, pipilRingkasan]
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
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-copper-950 tracking-tight">Komposisi krama</h3>
            <div className="grid gap-3 lg:grid-cols-2">
              <DashboardKomposisiPie
                mipil={mipilCount}
                kramaTamiu={kramaTamiuCount}
                tamiu={tamiuCount}
              />
              <DashboardKomposisiBanjarChart items={data.per_banjar ?? []} />
            </div>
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
          </section>

          {lihatPerhatian ? <DashboardPerhatian items={perhatian} /> : null}

          {isAdmin(peran) ? <DashboardSetupChecklist /> : null}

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
