import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { scrollAppMainToTop } from "../lib/scroll-main";
import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle, BookOpen, HandCoins, Wallet } from "lucide-react";
import { WARNA_TAB } from "../components/keuangan/keuangan-warna";
import { isAkunKelompokRow, listAkunKeuanganHierarkis, resolveAkunDisplayNama } from "../lib/services/akun-keuangan";
import {
  filterAkunTanpaDanaTimBantuanTersembunyi,
  isDanaTimBantuanPembukuanDisembunyikan,
  listRingkasanSaldoDisplay,
  type RingkasanSaldoAkun,
} from "../lib/services/buku-kas";
import { listPosBiaya } from "../lib/services/pos-biaya";
import { listPosPemasukan } from "../lib/services/pos-pemasukan";
import type { AkunKeuanganRow, PosBiayaRow, PosPemasukanRow } from "../lib/types";
import { cn, formatTanggalLahir } from "../lib/utils";
import { useAuth } from "../context/AuthContext";
import { canEditKeuangan } from "../lib/auth-roles";
import { BukuKasSaldoRingkasan } from "../components/keuangan/BukuKasSaldoRingkasan";
import { SetoranPanel } from "../components/keuangan/SetoranPanel";
import { AKUN_SEMUA, KeuanganBukuKasTab, useBukuKas } from "../components/keuangan/KeuanganBukuKasTab";
import {
  KeuanganTransferHapusDialog,
  KeuanganTransferTab,
  useTransferTab,
} from "../components/keuangan/KeuanganTransferTab";
import {
  KeuanganPemasukanHapusDialog,
  KeuanganPemasukanTab,
  usePemasukanTab,
} from "../components/keuangan/KeuanganPemasukanTab";
import {
  KeuanganPengeluaranHapusDialog,
  KeuanganPengeluaranTab,
  usePengeluaranTab,
} from "../components/keuangan/KeuanganPengeluaranTab";
import type { KeuanganRiwayatFilter, KeuanganTabDeps } from "../components/keuangan/keuangan-shared";
import { PembayaranSavedBanner, usePageOkFlash } from "../components/pembayaran/pembayaran-dialog-shared";
import { useIsPhoneClient } from "../hooks/useClientFormFactor";

type Tab = "buku-kas" | "setoran" | "transfer" | "pemasukan" | "pengeluaran";

const KEUANGAN_TABS: Tab[] = ["buku-kas", "setoran", "transfer", "pemasukan", "pengeluaran"];

function parseKeuanganTab(raw: string | null): Tab {
  if (raw && (KEUANGAN_TABS as string[]).includes(raw)) return raw as Tab;
  return "buku-kas";
}

/** Warna tab = warna jenis transaksinya (sama dengan judul form dan badge Buku Kas). */
const TAB_STYLES = WARNA_TAB;

const TAB_ICON = {
  "buku-kas": BookOpen,
  setoran: HandCoins,
  transfer: ArrowLeftRight,
  pemasukan: ArrowDownCircle,
  pengeluaran: ArrowUpCircle,
} as const;

function TabIcon({ tab }: { tab: Tab }) {
  const Icon = TAB_ICON[tab];
  return <Icon size={15} strokeWidth={2.25} aria-hidden />;
}

/**
 * Halaman Keuangan. State & form tiap tab ada di hook masing-masing (src/components/keuangan/),
 * tetapi hook dipanggil di sini agar isian form tidak hilang saat berpindah tab.
 */
export function KeuanganPage() {
  const { user } = useAuth();
  const isPhone = useIsPhoneClient();
  const canEdit = canEditKeuangan(user?.peran);
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => parseKeuanganTab(searchParams.get("tab")));
  const [akun, setAkun] = useState<AkunKeuanganRow[]>([]);
  const [posBiaya, setPosBiaya] = useState<PosBiayaRow[]>([]);
  const [posPemasukan, setPosPemasukan] = useState<PosPemasukanRow[]>([]);
  const [ringkasanSaldo, setRingkasanSaldo] = useState<RingkasanSaldoAkun[]>([]);
  const [totalSaldoRingkasan, setTotalSaldoRingkasan] = useState(0);
  const [ringkasanLoading, setRingkasanLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      const [aRaw, p, pm, hideDanaTimBantuan] = await Promise.all([
        listAkunKeuanganHierarkis(true),
        listPosBiaya(true),
        listPosPemasukan(true),
        isDanaTimBantuanPembukuanDisembunyikan(),
      ]);
      setAkun(filterAkunTanpaDanaTimBantuanTersembunyi(aRaw, hideDanaTimBantuan));
      setPosBiaya(p);
      setPosPemasukan(pm);
    })();
  }, []);

  useEffect(() => {
    setTab(parseKeuanganTab(searchParams.get("tab")));
  }, [searchParams]);

  const selectTab = useCallback(
    (next: Tab) => {
      setTab(next);
      if (next === "buku-kas") {
        setSearchParams({}, { replace: true });
      } else {
        setSearchParams({ tab: next }, { replace: true });
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    scrollAppMainToTop();
  }, [tab]);

  const loadRingkasanSaldo = useCallback(async () => {
    setRingkasanLoading(true);
    try {
      const display = await listRingkasanSaldoDisplay();
      setRingkasanSaldo(display.rows);
      setTotalSaldoRingkasan(display.totalSaldo);
    } catch (e) {
      setError(String(e));
    } finally {
      setRingkasanLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRingkasanSaldo();
  }, [loadRingkasanSaldo]);

  const akunTransaksional = useMemo(() => akun.filter((a) => !isAkunKelompokRow(a)), [akun]);

  const { okFlashMessage, showOkFlash } = usePageOkFlash();
  const bukuKas = useBukuKas(akun, setError);
  const { loadBukuKas } = bukuKas;
  const refreshSaldo = useCallback(
    () => Promise.all([loadBukuKas(), loadRingkasanSaldo()]),
    [loadBukuKas, loadRingkasanSaldo]
  );

  // Akun + periode yang dipilih di tab Semua Transaksi berlaku juga untuk riwayat
  // di tab Transfer / Pemasukan / Pengeluaran.
  const filterRiwayat = useMemo<KeuanganRiwayatFilter>(() => {
    const dari = bukuKas.dari || undefined;
    const sampai = bukuKas.sampai || undefined;
    if (bukuKas.akunId === AKUN_SEMUA) return { dari, sampai };
    const dipilih = akun.find((a) => a.id === bukuKas.akunId);
    if (!dipilih) return { dari, sampai };
    const akunIds = isAkunKelompokRow(dipilih)
      ? akun.filter((a) => a.parent_akun_id === dipilih.id).map((a) => a.id)
      : [dipilih.id];
    return { akunIds, dari, sampai };
  }, [akun, bukuKas.akunId, bukuKas.dari, bukuKas.sampai]);
  const labelFilterAkun =
    bukuKas.akunId === AKUN_SEMUA
      ? ""
      : (() => {
          const a = akun.find((x) => x.id === bukuKas.akunId);
          return a ? resolveAkunDisplayNama(a, akun) : "";
        })();
  const filterAktif = Boolean(labelFilterAkun || bukuKas.dari || bukuKas.sampai);

  const tabDeps: KeuanganTabDeps = {
    filter: filterRiwayat,
    onSaved: showOkFlash,
    akun,
    akunTransaksional,
    canEdit,
    userId: user?.id,
    setError,
    refreshSaldo,
  };
  const transfer = useTransferTab(tabDeps, [bukuKas.baris, ringkasanSaldo]);
  const pemasukan = usePemasukanTab(tabDeps);
  const pengeluaran = usePengeluaranTab(tabDeps, posBiaya);

  const { loadTransfer } = transfer;
  const { loadPemasukan } = pemasukan;
  const { loadPengeluaran } = pengeluaran;
  useEffect(() => {
    if (tab === "buku-kas") void loadBukuKas();
    else if (tab === "pengeluaran") void loadPengeluaran();
    else if (tab === "pemasukan") void loadPemasukan();
    else if (tab === "transfer") void loadTransfer();
  }, [tab, loadBukuKas, loadPengeluaran, loadPemasukan, loadTransfer]);

  function pilihAkunDariRingkasan(id: string) {
    bukuKas.setAkunId(id);
    setTab("buku-kas");
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-copper-950 flex items-center gap-2">
            <Wallet size={22} className="shrink-0" aria-hidden />
            Keuangan
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Semua transaksi, setoran petugas, transfer, pemasukan, dan pengeluaran.
          </p>
        </div>
        <Link
          to="/laporan/buku-kas"
          className="text-xs text-copper-800 hover:underline shrink-0 self-start sm:self-auto"
        >
          Laporan Buku Kas →
        </Link>
      </div>

      <BukuKasSaldoRingkasan
        rows={ringkasanSaldo}
        totalSaldo={totalSaldoRingkasan}
        selectedAkunId={tab === "buku-kas" ? bukuKas.akunId : undefined}
        onSelectAkun={pilihAkunDariRingkasan}
        loading={ringkasanLoading}
        layout="kelompok-row"
      />

      <div className="flex gap-1 p-0.5 rounded-md bg-copper-100/80 border border-copper-200 w-full sm:w-fit overflow-x-auto app-scroll-x">
        {(
          [
            ["buku-kas", "Semua Transaksi"],
            ["setoran", "Setoran"],
            ["transfer", "Transfer"],
            ["pemasukan", "Pemasukan"],
            ["pengeluaran", "Pengeluaran"],
          ] as const
        ).map(([id, label]) => {
          const styles = TAB_STYLES[id];
          return (
            <button
              key={id}
              type="button"
              className={cn(
                "rounded font-medium transition-colors shrink-0",
                isPhone
                  ? "h-11 min-h-11 px-4 text-sm"
                  : "px-3 py-2 sm:px-3.5 sm:py-1.5 text-xs sm:text-sm min-h-9 sm:min-h-0",
                tab === id ? styles.active : styles.inactive
              )}
              onClick={() => selectTab(id)}
            >
              <span className="inline-flex items-center gap-1.5">
                <TabIcon tab={id} />
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {error && <p className="text-xs text-red-700">{error}</p>}
      {okFlashMessage && <PembayaranSavedBanner message={okFlashMessage} />}

      {filterAktif && (tab === "transfer" || tab === "pemasukan" || tab === "pengeluaran") && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-copper-200 bg-copper-50 px-3 py-2 text-xs text-copper-900">
          <span>
            Riwayat difilter:
            {labelFilterAkun && (
              <>
                {" "}
                akun <strong>{labelFilterAkun}</strong>
              </>
            )}
            {(bukuKas.dari || bukuKas.sampai) && (
              <>
                {" "}
                · periode{" "}
                <strong>
                  {bukuKas.dari ? formatTanggalLahir(bukuKas.dari) : "awal"} –{" "}
                  {bukuKas.sampai ? formatTanggalLahir(bukuKas.sampai) : "sekarang"}
                </strong>
              </>
            )}
          </span>
          <button
            type="button"
            className="font-medium underline hover:no-underline"
            onClick={() => {
              bukuKas.setAkunId(AKUN_SEMUA);
              bukuKas.setDari("");
              bukuKas.setSampai("");
            }}
          >
            Tampilkan semua
          </button>
        </div>
      )}

      {tab === "buku-kas" && (
        <KeuanganBukuKasTab
          model={bukuKas}
          akun={akun}
          isPhone={isPhone}
          onReload={() => void refreshSaldo()}
        />
      )}

      {tab === "setoran" && (
        <SetoranPanel
          canEdit={canEdit}
          userId={user?.id}
          isPhone={isPhone}
          onChanged={() => void refreshSaldo()}
        />
      )}

      {tab === "transfer" && (
        <KeuanganTransferTab model={transfer} akun={akun} canEdit={canEdit} isPhone={isPhone} />
      )}

      {tab === "pemasukan" && (
        <KeuanganPemasukanTab
          model={pemasukan}
          akun={akun}
          akunTransaksional={akunTransaksional}
          posPemasukan={posPemasukan}
          canEdit={canEdit}
          isPhone={isPhone}
        />
      )}

      {tab === "pengeluaran" && (
        <KeuanganPengeluaranTab
          model={pengeluaran}
          akun={akun}
          akunTransaksional={akunTransaksional}
          canEdit={canEdit}
          isPhone={isPhone}
        />
      )}

      <KeuanganPemasukanHapusDialog model={pemasukan} />
      <KeuanganPengeluaranHapusDialog model={pengeluaran} />
      <KeuanganTransferHapusDialog model={transfer} />
    </div>
  );
}
