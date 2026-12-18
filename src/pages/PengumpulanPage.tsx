import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Ban,
  ClipboardList,
  HandCoins,
  Printer,
  ScanLine,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { KartuQrScanner } from "../components/KartuQrScanner";
import { PaturunanPembayaranDialog } from "../components/paturunan/PaturunanPembayaranDialog";
import { DudukanPembayaranDialog } from "../components/dudukan/DudukanPembayaranDialog";
import { PenerimaanDanaLainDialog } from "../components/dana-lain/PenerimaanDanaLainDialog";
import { DataLapanganCard } from "../components/pengumpulan/DataLapanganCard";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { HapusPembayaranDialog } from "../components/pembayaran/HapusPembayaranDialog";
import { Input } from "../components/ui/Input";
import { parseKartuQrPayload } from "../lib/kartu-qr";
import { formatRupiah } from "../lib/dudukan-hitung";
import {
  PETUGAS_STRUK_PREVIEW_PATH,
  stashPetugasStrukPreview,
  type PetugasStrukPreviewState,
} from "../lib/petugas-struk-preview";
import {
  bolehModePengumpulan,
  bolehPengumpulanKrama,
  buildStrukDanaLainPengumpulan,
  buildStrukDudukanPengumpulan,
  buildStrukPaturunanPengumpulan,
  cariKramaPengumpulan,
  findKramaByNomorKartu,
  getPetugasLapanganSaya,
  getRingkasanPengumpulan,
  getStrukCetakUlang,
  isKramaMipil,
  isKramaPemasih,
  isModePengumpulanDanaLain,
  isModePengumpulanKrama,
  modePengumpulanDiizinkan,
  modeUntukKrama,
  type KramaPengumpulan,
  type ModePengumpulan,
  type PetugasLapangan,
  type RingkasanPaturunanPengumpulan,
  type RingkasanPengumpulan,
} from "../lib/services/pengumpulan";
import {
  flushPetugasPaymentOutbox,
  isBrowserOnline,
  listPetugasPaymentOutbox,
  PETUGAS_OUTBOX_CHANGED_EVENT,
  type PetugasOutboxItem,
} from "../lib/petugas-payment-outbox";
import {
  deletePembayaranBelumDisetor,
  listPembayaranBelumDisetor,
  type PembayaranSetoranItem,
} from "../lib/services/setoran";
import { hariSejakTanggal, isSetoranTelat } from "../lib/setoran-telat";
import { cn, formatTanggalLahir } from "../lib/utils";
import type { PenerimaanDanaLainJenis } from "../lib/types";
import "../styles/pengumpulan-module.css";

const MODE_STORAGE_KEY = "kasukretan.pengumpulan_mode.v1";
const MODE_STORAGE_KEY_LEGACY = "kasukretan.pungut_mode.v1";

const MODE_LABEL: Record<ModePengumpulan, string> = {
  paturunan: "Paturunan",
  dudukan: "Dudukan",
  punia_kasukretan: "Punia Kasukretan",
  dana_kerjasama: "Dana Kerjasama",
};

const MODE_ALL: ModePengumpulan[] = [
  "paturunan",
  "dudukan",
  "punia_kasukretan",
  "dana_kerjasama",
];

function readMode(): ModePengumpulan | null {
  try {
    const v =
      localStorage.getItem(MODE_STORAGE_KEY) ?? localStorage.getItem(MODE_STORAGE_KEY_LEGACY);
    return MODE_ALL.includes(v as ModePengumpulan) ? (v as ModePengumpulan) : null;
  } catch {
    return null;
  }
}

function peganganCocokMode(p: PembayaranSetoranItem, mode: ModePengumpulan): boolean {
  if (mode === "paturunan" || mode === "dudukan") return p.sumber === mode;
  return p.sumber === "dana_lain" && p.jenis_dana === mode;
}

function useModePengumpulan() {
  const [mode, setModeState] = useState<ModePengumpulan | null>(readMode);
  const setMode = useCallback((m: ModePengumpulan | null) => {
    setModeState(m);
    try {
      if (m) localStorage.setItem(MODE_STORAGE_KEY, m);
      else localStorage.removeItem(MODE_STORAGE_KEY);
    } catch {
      /* mode tetap berlaku selama halaman terbuka */
    }
  }, []);
  return [mode, setMode] as const;
}

function PilihMode({
  onPilih,
  allowed,
}: {
  onPilih: (m: ModePengumpulan) => void;
  allowed: ModePengumpulan[];
}) {
  const items = (
    [
      { mode: "paturunan", sub: "Krama mipil" },
      { mode: "dudukan", sub: "Krama pemasih" },
      { mode: "punia_kasukretan", sub: "Sukarela / insidental" },
      { mode: "dana_kerjasama", sub: "Patroli / perjanjian" },
    ] as const satisfies readonly { mode: ModePengumpulan; sub: string }[]
  ).filter((i) => allowed.includes(i.mode));
  return (
    <div className="mt-3 space-y-2">
      <p className="text-sm text-copper-950 font-medium">Mau mengumpulkan apa?</p>
      <div className={cn("grid gap-2", items.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
        {items.map((i) => (
          <Button
            key={i.mode}
            type="button"
            className="h-20 flex-col text-base"
            onClick={() => onPilih(i.mode)}
          >
            {MODE_LABEL[i.mode]}
            <span className="block text-[11px] font-normal opacity-90">{i.sub}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

export function PengumpulanPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useModePengumpulan();
  const [petugas, setPetugas] = useState<PetugasLapangan | null>(null);
  const [petugasLoaded, setPetugasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");

  const [scanOpen, setScanOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hasilCari, setHasilCari] = useState<KramaPengumpulan[]>([]);
  const [cariBusy, setCariBusy] = useState(false);

  const [krama, setKrama] = useState<KramaPengumpulan | null>(null);
  const [ringkasan, setRingkasan] = useState<RingkasanPengumpulan | null>(null);
  const [ringkasanLoading, setRingkasanLoading] = useState(false);

  const [bayarIuran, setBayarIuran] = useState<RingkasanPaturunanPengumpulan | null>(null);
  const [bayarDudukan, setBayarDudukan] = useState(false);
  const [bayarDanaLain, setBayarDanaLain] = useState<PenerimaanDanaLainJenis | null>(null);

  const [pegangan, setPegangan] = useState<PembayaranSetoranItem[]>([]);
  const [strukBaru, setStrukBaru] = useState<PetugasStrukPreviewState | null>(null);
  const [strukUlangBusy, setStrukUlangBusy] = useState<string | null>(null);
  const [hapusItem, setHapusItem] = useState<PembayaranSetoranItem | null>(null);
  const [hapusBusy, setHapusBusy] = useState(false);
  const [outboxItems, setOutboxItems] = useState<PetugasOutboxItem[]>([]);
  const [outboxOnline, setOutboxOnline] = useState(() => isBrowserOnline());
  const [outboxFlushBusy, setOutboxFlushBusy] = useState(false);

  const refreshOutbox = useCallback(() => {
    void listPetugasPaymentOutbox()
      .then(setOutboxItems)
      .catch(() => setOutboxItems([]));
  }, []);

  useEffect(() => {
    if (!user) return;
    void getPetugasLapanganSaya(user.id)
      .then(setPetugas)
      .catch((e) => setError(String(e)))
      .finally(() => setPetugasLoaded(true));
  }, [user]);

  useEffect(() => {
    if (!petugas) return;
    if (mode && !bolehModePengumpulan(petugas, mode)) setMode(null);
  }, [petugas, mode, setMode]);

  const loadPegangan = useCallback(async () => {
    if (!petugas) return;
    try {
      setPegangan(await listPembayaranBelumDisetor(petugas.id));
    } catch (e) {
      setError(String(e));
    }
  }, [petugas]);

  useEffect(() => {
    void loadPegangan();
  }, [loadPegangan]);

  useEffect(() => {
    refreshOutbox();
    const onChanged = () => refreshOutbox();
    const onOnline = () => {
      setOutboxOnline(true);
      refreshOutbox();
      void flushPetugasPaymentOutbox().then(() => {
        refreshOutbox();
        void loadPegangan();
      });
    };
    const onOffline = () => setOutboxOnline(false);
    window.addEventListener(PETUGAS_OUTBOX_CHANGED_EVENT, onChanged);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener(PETUGAS_OUTBOX_CHANGED_EVENT, onChanged);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshOutbox, loadPegangan]);

  const loadRingkasan = useCallback(async (k: KramaPengumpulan) => {
    setRingkasanLoading(true);
    try {
      setRingkasan(await getRingkasanPengumpulan(k));
    } catch (e) {
      setError(String(e));
    } finally {
      setRingkasanLoading(false);
    }
  }, []);

  const pilihKrama = useCallback(
    (k: KramaPengumpulan) => {
      setKrama(k);
      setRingkasan(null);
      setHasilCari([]);
      setError("");
      setFlash("");
      setStrukBaru(null);
      if (
        petugas &&
        bolehPengumpulanKrama(petugas, k) &&
        k.status_krama === "aktif" &&
        modeUntukKrama(k) === mode
      ) {
        void loadRingkasan(k);
      }
    },
    [petugas, mode, loadRingkasan]
  );

  function gantiMode(m: ModePengumpulan | null) {
    if (m && petugas && !bolehModePengumpulan(petugas, m)) return;
    setMode(m);
    setHasilCari([]);
    setError("");
    setFlash("");
    setStrukBaru(null);
    setRingkasan(null);
    if (m && krama && modeUntukKrama(krama) === m) {
      if (petugas && bolehPengumpulanKrama(petugas, krama) && krama.status_krama === "aktif") {
        void loadRingkasan(krama);
      }
    } else {
      setKrama(null);
    }
  }

  const handleScan = useCallback(
    async (raw: string) => {
      setScanOpen(false);
      setError("");
      const nomor = parseKartuQrPayload(raw);
      if (!nomor) {
        setError("QR tidak dikenali sebagai kartu Kasukretan.");
        return;
      }
      try {
        const k = await findKramaByNomorKartu(nomor);
        if (!k) {
          setKrama(null);
          setError(`Kartu ${nomor} tidak ditemukan.`);
          return;
        }
        pilihKrama(k);
      } catch (e) {
        setError(String(e));
      }
    },
    [pilihKrama]
  );

  const onScan = useCallback((raw: string) => void handleScan(raw), [handleScan]);
  const closeScan = useCallback(() => setScanOpen(false), []);

  async function cari(e: React.FormEvent) {
    e.preventDefault();
    if (!petugas || !mode || !isModePengumpulanKrama(mode)) return;
    setCariBusy(true);
    setError("");
    try {
      const rows = await cariKramaPengumpulan(petugas, q, mode);
      setHasilCari(rows);
      if (rows.length === 0) {
        setError(
          `Tidak ada krama ${mode === "paturunan" ? "mipil" : "pemasih"} yang cocok di wilayah Anda.`
        );
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setCariBusy(false);
    }
  }

  function setelahBayar(message: string) {
    setFlash(message);
    if (krama) void loadRingkasan(krama);
    void loadPegangan();
    refreshOutbox();
  }

  async function kirimOutboxSekarang() {
    setOutboxFlushBusy(true);
    setError("");
    try {
      const result = await flushPetugasPaymentOutbox();
      refreshOutbox();
      void loadPegangan();
      if (result.synced > 0) {
        setFlash(
          result.remaining > 0
            ? `${result.synced} transaksi terkirim; ${result.remaining} masih menunggu.`
            : `${result.synced} transaksi menunggu berhasil dikirim.`
        );
      } else if (!isBrowserOnline()) {
        setFlash("Masih offline — transaksi tetap di perangkat.");
      } else if (result.failed > 0) {
        setError("Sebagian transaksi gagal dikirim. Cek detail di banner.");
      } else if (result.remaining === 0) {
        setFlash("Tidak ada transaksi menunggu.");
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setOutboxFlushBusy(false);
    }
  }

  function bukaStruk(state: PetugasStrukPreviewState) {
    try {
      stashPetugasStrukPreview(state);
      navigate(PETUGAS_STRUK_PREVIEW_PATH);
    } catch (e) {
      setError(String(e));
    }
  }

  async function cetakUlang(item: PembayaranSetoranItem) {
    if (!petugas) return;
    const key = `${item.sumber}:${item.id}`;
    setStrukUlangBusy(key);
    setError("");
    try {
      const state = await getStrukCetakUlang(petugas, item);
      if (!state) {
        setError("Data pembayaran untuk struk tidak ditemukan.");
        return;
      }
      bukaStruk(state);
    } catch (e) {
      setError(String(e));
    } finally {
      setStrukUlangBusy(null);
    }
  }

  if (!petugasLoaded) {
    return <p className="pengumpulan-module text-sm text-muted">Memuat…</p>;
  }

  if (!petugas) {
    return (
      <div className="pengumpulan-module w-full min-w-0">
        <Card title="Pengumpulan Dana Partisipasi">
          <p className="text-sm text-amber-900">
            Akun Anda belum dihubungkan ke nama di Tim Kasukretan. Minta admin membuka Pengaturan →
            Pengguna, lalu memilih nama petugas untuk akun ini.
          </p>
          {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
        </Card>
      </div>
    );
  }

  const pendingOutbox = outboxItems.filter(
    (r) => r.status === "pending" || r.status === "failed" || r.status === "syncing"
  );
  const failedOutbox = outboxItems.filter((r) => r.status === "failed");
  const totalSemuaPegangan = pegangan.reduce((s, p) => s + p.jumlah, 0);
  const peganganMode = mode ? pegangan.filter((p) => peganganCocokMode(p, mode)) : pegangan;
  const modeDanaLain = mode != null && isModePengumpulanDanaLain(mode);
  const totalPegangan = peganganMode.reduce((s, p) => s + p.jumlah, 0);
  const tanggalTertuaPegangan =
    pegangan.length > 0
      ? pegangan.reduce((min, p) => (p.tanggal < min ? p.tanggal : min), pegangan[0]!.tanggal)
      : null;
  const peganganTelat = tanggalTertuaPegangan != null && isSetoranTelat(tanggalTertuaPegangan);
  const hariPeganganTelat = tanggalTertuaPegangan
    ? hariSejakTanggal(tanggalTertuaPegangan)
    : null;
  const modeKrama = krama ? modeUntukKrama(krama) : null;
  const beda = krama != null && mode != null && modeKrama !== mode;
  const diLuarWilayah = krama != null && !bolehPengumpulanKrama(petugas, krama);
  const tidakAktif = krama != null && krama.status_krama !== "aktif";

  return (
    <div className="pengumpulan-module grid w-full min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-2">
      <Card title="Pengumpulan Dana Partisipasi">
        <p className="text-sm text-copper-950 font-medium">
          {petugas.nama}{" "}
          <span className="text-muted font-normal">
            · {petugas.jabatan}
            {petugas.is_tim_bantuan ? " · Tim Bantuan" : ""}
          </span>
        </p>
        <p className="text-xs text-muted">
          Wilayah: {petugas.semua_banjar ? "semua banjar" : `Banjar ${petugas.banjar_nama}`}
          {petugas.is_tim_bantuan ? " · tanpa Paturunan" : ""}
        </p>
        {(!outboxOnline || pendingOutbox.length > 0) && (
          <div
            className={cn(
              "mt-3 rounded-lg border px-3 py-2 text-sm",
              !outboxOnline
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-sky-300 bg-sky-50 text-sky-950"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                {!outboxOnline ? "Offline" : "Online"}
                {pendingOutbox.length > 0
                  ? ` · ${pendingOutbox.length} transaksi menunggu kirim`
                  : " · tidak ada antrian"}
              </p>
              {pendingOutbox.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={outboxFlushBusy || !outboxOnline}
                  onClick={() => void kirimOutboxSekarang()}
                >
                  {outboxFlushBusy ? "Mengirim…" : "Kirim sekarang"}
                </Button>
              )}
            </div>
            {failedOutbox.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-red-800">
                {failedOutbox.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    {item.label}: {item.error || "gagal sync"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {user && <DataLapanganCard userId={user.id} online={outboxOnline} />}
        {!mode ? (
          <PilihMode onPilih={gantiMode} allowed={modePengumpulanDiizinkan(petugas)} />
        ) : (
          <>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-copper-200 bg-copper-50/70 px-3 py-2">
              <p className="text-sm">
                Mengumpulkan:{" "}
                <strong className="text-copper-950">{MODE_LABEL[mode]}</strong>
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={ArrowLeftRight}
                onClick={() => gantiMode(null)}
              >
                Ganti
              </Button>
            </div>
            {modeDanaLain ? (
              <Button
                type="button"
                icon={HandCoins}
                className="mt-2 h-12 w-full text-base"
                onClick={() => setBayarDanaLain(mode)}
              >
                Catat {MODE_LABEL[mode]}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  icon={ScanLine}
                  className="mt-2 h-12 w-full text-base"
                  onClick={() => {
                    setError("");
                    setScanOpen(true);
                  }}
                >
                  Scan QR kartu {mode === "paturunan" ? "mipil" : "pemasih"}
                </Button>
                <form onSubmit={cari} className="mt-2 flex gap-1.5">
                  <Input
                    className="h-10 text-sm border-copper-400 shadow-sm"
                    placeholder="Atau cari nama / nomor kartu"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    icon={Search}
                    className="h-10 shrink-0"
                    disabled={cariBusy || q.trim().length < 2}
                  >
                    Cari
                  </Button>
                </form>
              </>
            )}
          </>
        )}
        {hasilCari.length > 0 && (
          <ul className="mt-2 divide-y divide-copper-100 border border-copper-100 rounded-md">
            {hasilCari.map((k) => (
              <li key={k.id}>
                <button
                  type="button"
                  className="w-full text-left px-2 py-2 hover:bg-copper-50/60"
                  onClick={() => pilihKrama(k)}
                >
                  <span className="block text-sm font-medium text-copper-950">{k.kepala_nama}</span>
                  <span className="block text-[11px] text-muted">
                    {k.nomor_kartu} · Banjar {k.banjar_nama}
                    {k.tempek_nama ? ` · ${k.tempek_nama}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
        {flash && (
          <div className="mt-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded px-2 py-1.5">
            <p>{flash}</p>
            {strukBaru && (
              <Button
                type="button"
                icon={Printer}
                className="mt-1.5 h-11 w-full text-base"
                onClick={() => bukaStruk(strukBaru)}
              >
                Cetak struk
              </Button>
            )}
          </div>
        )}
      </Card>

      {krama && !modeDanaLain && (
        <Card title="Krama">
          <p className="font-mono text-[11px] text-copper-700">{krama.nomor_kartu}</p>
          <p className="text-base font-semibold text-copper-950 leading-snug">{krama.kepala_nama}</p>
          <p className="text-xs text-muted">
            Banjar {krama.banjar_nama}
            {krama.tempek_nama ? ` · Tempek ${krama.tempek_nama}` : ""}
            {krama.arahan_nama ? ` · ${krama.arahan_nama}` : ""}
          </p>

          {beda ? (
            <div className="mt-3 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-2">
              {modeKrama ? (
                <>
                  <p>
                    Ini kartu krama {modeKrama === "paturunan" ? "mipil" : "pemasih"} — iurannya{" "}
                    <strong>{MODE_LABEL[modeKrama]}</strong>, bukan {mode && MODE_LABEL[mode]}.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    icon={ArrowLeftRight}
                    className="mt-2 h-10 w-full"
                    onClick={() => gantiMode(modeKrama)}
                  >
                    Pindah ke {MODE_LABEL[modeKrama]}
                  </Button>
                </>
              ) : (
                <p>Krama ini tidak memiliki iuran yang bisa dikumpulkan.</p>
              )}
            </div>
          ) : diLuarWilayah ? (
            <p className="mt-3 flex items-start gap-1.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded px-2 py-2">
              <Ban size={16} className="shrink-0 mt-0.5" aria-hidden />
              Krama ini dari Banjar {krama.banjar_nama} — di luar wilayah pengumpulan Anda.
            </p>
          ) : tidakAktif ? (
            <p className="mt-3 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-2">
              Krama berstatus tidak aktif — pembayaran tidak bisa dicatat.
            </p>
          ) : ringkasanLoading || !ringkasan ? (
            <p className="mt-3 text-xs text-muted">Memuat tagihan…</p>
          ) : (
            <div className="mt-3 space-y-2">
              {isKramaMipil(krama) &&
                (ringkasan.paturunan.length === 0 ? (
                  <p className="text-xs text-muted">Tidak ada iuran paturunan aktif.</p>
                ) : (
                  ringkasan.paturunan.map((r) => (
                    <div
                      key={r.iuran.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-copper-200 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-copper-950 truncate">
                          Paturunan {r.iuran.nama}
                        </p>
                        <p className="text-[11px] text-muted">
                          {r.tagihan > 0
                            ? r.sisa > 0
                              ? `Sisa ${formatRupiah(r.sisa)} dari ${formatRupiah(r.tagihan)}`
                              : "Lunas — pembayaran baru dicatat sebagai punia"
                            : "Tanpa tagihan wajib (punia)"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        icon={HandCoins}
                        className="h-10 shrink-0"
                        onClick={() => setBayarIuran(r)}
                      >
                        Bayar
                      </Button>
                    </div>
                  ))
                ))}
              {isKramaPemasih(krama) && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-copper-200 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-copper-950">Dudukan</p>
                    <p
                      className={cn(
                        "text-[11px]",
                        ringkasan.tunggakanDudukan > 0 ? "text-amber-900" : "text-muted"
                      )}
                    >
                      {ringkasan.tunggakanDudukan > 0
                        ? `Tunggakan ${formatRupiah(ringkasan.tunggakanDudukan)} (${ringkasan.bulanTunggakanDudukan} bulan)`
                        : "Tidak ada tunggakan"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    icon={HandCoins}
                    className="h-10 shrink-0"
                    onClick={() => setBayarDudukan(true)}
                  >
                    Bayar
                  </Button>
                </div>
              )}
              {!isKramaMipil(krama) && !isKramaPemasih(krama) && (
                <p className="text-xs text-muted">Krama ini tidak memiliki iuran yang bisa dikumpulkan.</p>
              )}
            </div>
          )}
        </Card>
      )}

      <Card title="Uang di Tangan Saya" className="lg:col-span-2">
        <p className="flex items-center gap-1.5 text-sm">
          <Wallet size={16} className="text-amber-800" aria-hidden />
          Belum disetor{mode ? ` (${MODE_LABEL[mode]})` : ""}:{" "}
          <strong className="tabular-nums">{formatRupiah(totalPegangan)}</strong>
          <span className="text-muted text-xs">({peganganMode.length} transaksi)</span>
        </p>
        {mode && totalSemuaPegangan !== totalPegangan && (
          <p className="mt-0.5 text-xs text-copper-800">
            Total semua jenis:{" "}
            <strong className="tabular-nums">{formatRupiah(totalSemuaPegangan)}</strong>
          </p>
        )}
        <p className="mt-1 text-[11px] text-muted leading-snug">
          Serahkan uang ini ke bendahara. Setelah bendahara menerima setoran, pembayarannya pindah ke
          Riwayat Setoran Saya dan tidak bisa dihapus lagi dari HP.
        </p>
        {peganganTelat && tanggalTertuaPegangan ? (
          <p className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-950 leading-snug">
            Ada uang yang sudah dipegang lebih dari sehari (sejak{" "}
            {formatTanggalLahir(tanggalTertuaPegangan)}
            {hariPeganganTelat != null ? ` · ${hariPeganganTelat} hari` : ""}
            ). Segera setorkan ke bendahara.
          </p>
        ) : null}
        {peganganMode.length > 0 && (
          <ul className="mt-2 divide-y divide-copper-100 border border-copper-100 rounded-md max-h-72 overflow-y-auto">
            {peganganMode.map((p) => (
              <li key={`${p.sumber}:${p.id}`} className="flex items-start justify-between gap-2 px-2 py-1.5 text-xs">
                <span className="min-w-0">
                  <span className="text-muted">{formatTanggalLahir(p.tanggal)}</span>
                  {" · "}
                  <span className="font-medium text-copper-950">{p.kepala_nama}</span>
                  <span className="block text-muted truncate">{p.uraian}</span>
                </span>
                <span className="shrink-0 flex items-center gap-1">
                  <span className="tabular-nums font-medium">{formatRupiah(p.jumlah)}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    icon={Printer}
                    className="h-8 px-2 text-xs"
                    title="Cetak ulang struk"
                    disabled={strukUlangBusy != null || hapusBusy}
                    onClick={() => void cetakUlang(p)}
                  >
                    {strukUlangBusy === `${p.sumber}:${p.id}` ? "…" : "Struk"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    icon={Trash2}
                    iconOnly
                    className="h-8 w-8 text-red-800"
                    title="Hapus (belum disetor)"
                    disabled={hapusBusy}
                    onClick={() => setHapusItem(p)}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link
          to="/pengumpulan/rekap"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-copper-800 hover:underline"
        >
          <ClipboardList size={14} />
          Rekap &amp; Riwayat Saya
        </Link>
      </Card>

      {scanOpen && <KartuQrScanner onScan={onScan} onClose={closeScan} />}

      {krama && bayarIuran && (
        <PaturunanPembayaranDialog
          open
          onClose={() => setBayarIuran(null)}
          onSuccess={() => {
            void loadRingkasan(krama);
            void loadPegangan();
          }}
          onSaved={setelahBayar}
          onPembayaranBaru={({ wajib, punia, tanggal }) =>
            setStrukBaru({
              kind: "paturunan",
              payload: buildStrukPaturunanPengumpulan({
                krama,
                iuranNama: bayarIuran.iuran.nama,
                petugasNama: petugas.nama,
                wajib,
                punia,
                tanggal,
              }),
              backTo: "/pengumpulan",
              backLabel: "Pengumpulan",
            })
          }
          canEdit
          kramaId={krama.id}
          iuranId={bayarIuran.iuran.id}
          nomorKartu={krama.nomor_kartu}
          kepalaNama={krama.kepala_nama}
          banjarId={krama.banjar_id}
          banjarNama={krama.banjar_nama}
          tempekNama={krama.tempek_nama}
          arahanNama={krama.arahan_nama}
          tagihan={bayarIuran.tagihan}
          lockedPetugasId={petugas.id}
        />
      )}

      {krama && bayarDudukan && (
        <DudukanPembayaranDialog
          open
          onClose={() => setBayarDudukan(false)}
          onSuccess={() => {
            void loadRingkasan(krama);
            void loadPegangan();
          }}
          onSaved={setelahBayar}
          onPembayaranBaru={({ items, tanggal }) =>
            setStrukBaru({
              kind: "dudukan",
              payload: buildStrukDudukanPengumpulan({
                krama,
                petugasNama: petugas.nama,
                items,
                tanggal,
              }),
              backTo: "/pengumpulan",
              backLabel: "Pengumpulan",
            })
          }
          canEdit
          kramaId={krama.id}
          lockedPetugasId={petugas.id}
        />
      )}

      {bayarDanaLain && (
        <PenerimaanDanaLainDialog
          open
          onClose={() => setBayarDanaLain(null)}
          jenis={bayarDanaLain}
          petugasLapangan={petugas}
          createdBy={user?.id}
          onSaved={(info) => {
            setFlash(
              info.mode === "queued"
                ? `Disimpan di perangkat (${formatRupiah(info.jumlah)}) — akan dikirim saat sinyal kembali.`
                : `Tercatat ${formatRupiah(info.jumlah)} dari ${info.sumberNama} — masuk uang di tangan Anda.`
            );
            void loadPegangan();
            refreshOutbox();
            setStrukBaru({
              kind: "dana_lain",
              payload: buildStrukDanaLainPengumpulan({
                jenis: bayarDanaLain,
                sumberNama: info.sumberNama,
                sumberTipeLabel: info.sumberTipeLabel,
                nomorKartu: info.nomorKartu,
                kegiatan: info.kegiatan,
                mitraJenis: info.mitraJenis,
                jumlah: info.jumlah,
                tanggal: info.tanggal,
                petugasNama: petugas.nama,
                keterangan: info.keterangan,
              }),
              backTo: "/pengumpulan",
              backLabel: "Pengumpulan",
            });
          }}
        />
      )}

      <HapusPembayaranDialog
        open={hapusItem != null}
        title="Hapus dari uang di tangan?"
        message={
          hapusItem
            ? `${hapusItem.kepala_nama} · ${hapusItem.uraian} · ${formatRupiah(hapusItem.jumlah)}. Transaksi dihapus dan tidak masuk buku kas.`
            : ""
        }
        confirmLabel="Ya, hapus"
        busy={hapusBusy}
        onConfirm={(alasan) => {
          if (!hapusItem) return;
          setHapusBusy(true);
          void deletePembayaranBelumDisetor(hapusItem.sumber, hapusItem.id, {
            ...alasan,
            dihapusOlehPetugasId: petugas?.id ?? hapusItem.petugas_id,
            dihapusOlehUserId: user?.id,
          })
            .then(async () => {
              setFlash(`Dihapus: ${hapusItem.kepala_nama} · ${formatRupiah(hapusItem.jumlah)}`);
              setHapusItem(null);
              setStrukBaru(null);
              await loadPegangan();
            })
            .catch((e) => setError(e instanceof Error ? e.message : String(e)))
            .finally(() => setHapusBusy(false));
        }}
        onCancel={() => {
          if (!hapusBusy) setHapusItem(null);
        }}
      />
    </div>
  );
}
