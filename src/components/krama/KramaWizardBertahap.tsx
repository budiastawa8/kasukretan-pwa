import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  ScanLine,
  UserPlus,
  X,
} from "lucide-react";
import { formatStatusKawin } from "../../lib/status-kawin";
import { formatStatusKeluarga } from "../../lib/status-keluarga";
import { hasMasaBerlakuTahun } from "../../lib/masa-berlaku";
import { cn, formatTanggalLahir } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { appAlert } from "../ui/AppDialogHost";
import { Label, Select } from "../ui/Input";
import { FieldReadonly, KRAMA_FORM_SHELL, PIPIL_ANGGOTA_PENDING_NOTICE } from "./krama-wizard-shared";
import { KramaWizardAnggotaCard } from "./KramaWizardAnggotaCard";
import { KramaWizardDataCard } from "./KramaWizardDataCard";
import { KramaWizardDialogs } from "./KramaWizardDialogs";
import type { KramaWizardModel } from "./useKramaWizard";

type Langkah = { judul: string; singkat: string; keterangan: string };

function daftarLangkah(gelar: string): Langkah[] {
  return [
    {
      judul: gelar,
      singkat: gelar,
      keterangan: `Isi data ${gelar} (kepala keluarga) lebih dulu.`,
    },
    {
      judul: "Anggota keluarga",
      singkat: "Anggota",
      keterangan: "Tambahkan istri/suami, anak, dan anggota lain yang tinggal bersama.",
    },
    {
      judul: "Wilayah & kontak",
      singkat: "Wilayah",
      keterangan: "Banjar, tempek, jenis, alamat, nomor kontak, dan tanggal pencatatan.",
    },
    {
      judul: "Tinjau & simpan",
      singkat: "Simpan",
      keterangan: "Periksa kembali semua data, lalu tekan «Simpan kartu».",
    },
  ];
}

/** Daftar isian yang belum lengkap pada satu langkah (kosong = boleh lanjut). */
function kekuranganLangkah(m: KramaWizardModel, langkah: number): string[] {
  const kurang: string[] = [];
  if (langkah === 0 || langkah === 1) {
    if (!m.kepalaAnggotaKey || !m.kepalaFromDraft) {
      kurang.push(`Data ${m.gelarLabel} belum diisi`);
    } else if (!m.pemasihKlasifikasiConfirmed) {
      kurang.push(
        `Agama ${m.gelarLabel} belum diisi (menentukan Krama Tamiu atau Tamiu) — klik «Ubah data ${m.gelarLabel}»`
      );
    }
    return kurang;
  }
  if (langkah === 2) {
    if (m.usesTanggalPencatatan && !m.tanggalPencatatan) kurang.push("Tanggal pencatatan");
    if (!m.banjarId) kurang.push("Banjar");
    if (!m.tempekId) kurang.push("Tempek");
    if (m.isPipil && !m.jenisMipilId) kurang.push("Jenis Krama Mipil");
    if (m.isKramaTamiu && !m.jenisKramaTamiuId) kurang.push("Jenis Krama Tamiu");
    if (m.isTamiu && !m.jenisTamiuId) kurang.push("Jenis Tamiu");
    if (m.isPemasih && !m.rtBtn.trim()) kurang.push("RT/BTN");
    if (!m.alamat.trim()) kurang.push("Alamat");
    if (m.isPemasih) {
      if (!m.asalDesa.trim()) kurang.push("Desa asal");
      if (!m.asalKec.trim()) kurang.push("Kecamatan asal");
      if (!m.asalKab.trim()) kurang.push("Kabupaten asal");
      if (m.isTamiu && !m.asalProv.trim()) kurang.push("Provinsi asal");
    }
  }
  return kurang;
}

/**
 * Form Pipil / Pemasih baru yang diisi bertahap:
 * (1) Pengarep/Pengajeg, (2) anggota keluarga, (3) wilayah & kontak, (4) tinjau lalu simpan.
 * Hanya tampilan & urutan — state, validasi simpan, dan penomoran tetap di useKramaWizard.
 */
export function KramaWizardBertahap({ m }: { m: KramaWizardModel }) {
  const { error, loading, navigate, isPhone, basePath, gelarLabel, cardTitle, submit, title } = m;
  const [langkah, setLangkah] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const pertamaRef = useRef(true);
  const langkahList = daftarLangkah(gelarLabel);
  const terakhir = langkahList.length - 1;

  useEffect(() => {
    if (pertamaRef.current) {
      pertamaRef.current = false;
      return;
    }
    rootRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [langkah]);

  /** Langkah pertama (sebelum `sampai`) yang belum lengkap, atau null. */
  function cekSampai(sampai: number): { langkah: number; kurang: string[] } | null {
    for (let i = 0; i < sampai; i++) {
      const kurang = kekuranganLangkah(m, i);
      if (kurang.length) return { langkah: i, kurang };
    }
    return null;
  }

  async function tampilkanKekurangan(hasil: { langkah: number; kurang: string[] }) {
    setLangkah(hasil.langkah);
    const judul = langkahList[hasil.langkah].judul;
    const pesan =
      hasil.langkah === 2
        ? `Lengkapi dulu isian berikut:\n• ${hasil.kurang.join("\n• ")}`
        : hasil.kurang.join("\n");
    await appAlert(pesan, `Langkah ${hasil.langkah + 1}: ${judul}`);
  }

  async function pindahKe(tujuan: number) {
    if (tujuan <= langkah) {
      setLangkah(tujuan);
      return;
    }
    const hasil = cekSampai(tujuan);
    if (hasil) {
      await tampilkanKekurangan(hasil);
      return;
    }
    setLangkah(tujuan);
  }

  async function simpan() {
    const hasil = cekSampai(terakhir);
    if (hasil) {
      await tampilkanKekurangan(hasil);
      return;
    }
    await submit();
  }

  const tombolKiri =
    langkah === 0 ? (
      <Button
        type="button"
        variant="secondary"
        icon={X}
        className={cn("text-sm", isPhone ? "h-11 flex-1" : "h-9 px-3")}
        onClick={() => navigate(basePath)}
      >
        Batal
      </Button>
    ) : (
      <Button
        type="button"
        variant="secondary"
        icon={ChevronLeft}
        className={cn("text-sm", isPhone ? "h-11 flex-1" : "h-9 px-3")}
        onClick={() => setLangkah(langkah - 1)}
      >
        Kembali
      </Button>
    );

  const tombolKanan =
    langkah < terakhir ? (
      <Button
        type="button"
        iconRight={ChevronRight}
        className={cn("text-sm", isPhone ? "h-11 flex-[1.4]" : "h-9 px-4")}
        onClick={() => void pindahKe(langkah + 1)}
      >
        Lanjut
      </Button>
    ) : (
      <Button
        type="button"
        icon={Check}
        className={cn("text-sm", isPhone ? "h-11 flex-[1.4]" : "h-9 px-4")}
        onClick={() => void simpan()}
        disabled={loading}
      >
        {loading ? "Menyimpan..." : "Simpan kartu"}
      </Button>
    );

  return (
    <div
      ref={rootRef}
      className={cn(
        "w-full min-w-0 scroll-mt-2 space-y-2.5 leading-snug",
        isPhone ? "pb-[4.5rem]" : "pb-0"
      )}
    >
      <div className="flex flex-col gap-2 border-b border-copper-200/90 pb-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-copper-950 sm:text-lg">{title}</h2>
          <p className="text-xs leading-snug text-muted sm:truncate">{cardTitle}</p>
        </div>
        {!isPhone && (
          <Button
            type="button"
            variant="secondary"
            icon={X}
            className="h-8 shrink-0 px-2.5 text-xs"
            onClick={() => navigate(basePath)}
          >
            Batal
          </Button>
        )}
      </div>

      <IndikatorLangkah
        langkahList={langkahList}
        aktif={langkah}
        isPhone={isPhone}
        onPilih={(i) => void pindahKe(i)}
      />

      <div className="rounded-md border border-copper-200 bg-copper-50/70 px-3 py-2">
        <p className="text-sm font-semibold text-copper-950">
          Langkah {langkah + 1} dari {langkahList.length}: {langkahList[langkah].judul}
        </p>
        <p className="text-xs leading-snug text-copper-800">{langkahList[langkah].keterangan}</p>
      </div>

      {error && <p className="text-red-600 text-xs">{error}</p>}

      {langkah === 0 && <LangkahPengarep m={m} />}
      {langkah === 1 && <LangkahAnggota m={m} />}
      {langkah === 2 && <KramaWizardDataCard m={m} />}
      {langkah === 3 && <LangkahTinjau m={m} onUbah={setLangkah} />}

      {!isPhone && (
        <div className="flex items-center justify-between gap-2 border-t border-copper-200/90 pt-2.5">
          {tombolKiri}
          {tombolKanan}
        </div>
      )}

      <KramaWizardDialogs m={m} />

      {/* Navigasi langkah di atas PhoneBottomDock (3.75rem + safe-area) */}
      {isPhone ? (
        <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 border-t border-copper-200 bg-card/95 px-3 py-2.5 shadow-[0_-6px_20px_rgba(61,35,16,0.12)] backdrop-blur">
          <div className="flex w-full gap-2">
            {tombolKiri}
            {tombolKanan}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function IndikatorLangkah({
  langkahList,
  aktif,
  isPhone,
  onPilih,
}: {
  langkahList: Langkah[];
  aktif: number;
  isPhone: boolean;
  onPilih: (i: number) => void;
}) {
  return (
    <ol className="flex items-start" aria-label="Langkah pengisian">
      {langkahList.map((l, i) => {
        const selesai = i < aktif;
        const sekarang = i === aktif;
        return (
          <li key={l.judul} className="relative flex min-w-0 flex-1 flex-col items-center">
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute right-1/2 left-0 top-4 h-0.5 -translate-y-1/2",
                  i <= aktif ? "bg-copper-600" : "bg-copper-200"
                )}
              />
            )}
            {i < langkahList.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-1/2 right-0 top-4 h-0.5 -translate-y-1/2",
                  i < aktif ? "bg-copper-600" : "bg-copper-200"
                )}
              />
            )}
            <button
              type="button"
              onClick={() => onPilih(i)}
              aria-current={sekarang ? "step" : undefined}
              aria-label={`Langkah ${i + 1}: ${l.judul}`}
              className={cn(
                "relative z-10 flex size-8 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors",
                selesai && "border-copper-600 bg-copper-600 text-white hover:bg-copper-700",
                sekarang && "border-copper-700 bg-copper-700 text-white ring-4 ring-copper-200",
                !selesai && !sekarang && "border-copper-300 bg-card text-copper-600 hover:border-copper-500"
              )}
            >
              {selesai ? <Check size={16} strokeWidth={3} aria-hidden /> : i + 1}
            </button>
            <span
              className={cn(
                "mt-1 max-w-full truncate px-0.5 text-center leading-tight",
                isPhone ? "text-[11px]" : "text-xs",
                sekarang ? "font-semibold text-copper-950" : "text-copper-700"
              )}
            >
              {isPhone ? l.singkat : l.judul}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function LangkahPengarep({ m }: { m: KramaWizardModel }) {
  const {
    gelarLabel,
    kepalaFromDraft,
    kepalaAnggotaKey,
    tableRows,
    isPemasih,
    anggotaNotice,
    anggotaNoticeWarning,
    setAnggotaNotice,
    setAnggotaNoticeWarning,
    setScanKkOpen,
    openAddAnggota,
    openEditAnggota,
    handleKepalaAnggotaChange,
  } = m;

  const bukaScanKk = () => {
    setAnggotaNotice("");
    setAnggotaNoticeWarning(false);
    setScanKkOpen(true);
  };

  if (!kepalaFromDraft) {
    return (
      <Card compact className={KRAMA_FORM_SHELL}>
        <div className="space-y-3 p-1">
          <p className="text-sm leading-relaxed text-copper-900">
            <strong>{gelarLabel}</strong> adalah kepala keluarga yang namanya tercantum di kartu.
            Isi datanya dulu di sini; anggota keluarga lain ditambahkan pada langkah berikutnya.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <Button type="button" icon={UserPlus} className="h-11 px-4 text-sm" onClick={openAddAnggota}>
              Isi data {gelarLabel}
            </Button>
            <Button
              type="button"
              variant="secondary"
              icon={ScanLine}
              className="h-11 px-4 text-sm"
              onClick={bukaScanKk}
            >
              Scan KK
            </Button>
          </div>
          <p className="text-xs leading-snug text-copper-700">
            Punya Kartu Keluarga? «Scan KK» mengisi semua anggota sekaligus; baris pertama KK
            dijadikan {gelarLabel} dan bisa diganti sesudahnya.
          </p>
        </div>
      </Card>
    );
  }

  const lainnya = tableRows.length - 1;
  const tempatTgl = [
    kepalaFromDraft.tempat_lahir,
    kepalaFromDraft.tanggal_lahir ? formatTanggalLahir(kepalaFromDraft.tanggal_lahir) : "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Card compact className={KRAMA_FORM_SHELL}>
      {anggotaNotice && anggotaNotice !== PIPIL_ANGGOTA_PENDING_NOTICE && (
        <p
          className={cn(
            "text-[11px] rounded px-2 py-1 mb-2 border leading-snug",
            anggotaNoticeWarning
              ? "text-amber-900 bg-amber-50 border-amber-200"
              : "text-green-800 bg-green-50 border-green-100"
          )}
        >
          {anggotaNotice}
        </p>
      )}
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <FieldReadonly label={`Nama ${gelarLabel}`} value={kepalaFromDraft.nama_lengkap} />
        <FieldReadonly label="Jenis kelamin" value={kepalaFromDraft.jenis_kelamin} />
        <FieldReadonly label="Tempat, tanggal lahir" value={tempatTgl} />
        <FieldReadonly label="NIK / NIKA" value={kepalaFromDraft.nik_atau_nika} />
        <FieldReadonly label="Status kawin" value={formatStatusKawin(kepalaFromDraft.status_kawin)} />
        {isPemasih && <FieldReadonly label="Agama" value={kepalaFromDraft.agama} />}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <Button
          type="button"
          variant="secondary"
          icon={Pencil}
          className="h-10 px-3 text-sm"
          onClick={() => openEditAnggota(kepalaAnggotaKey)}
        >
          Ubah data {gelarLabel}
        </Button>
        {lainnya > 0 && (
          <div className="min-w-0 sm:w-72">
            <Label>Ganti {gelarLabel} dengan anggota lain</Label>
            <Select
              value={kepalaAnggotaKey}
              onChange={(e) => void handleKepalaAnggotaChange(e.target.value)}
            >
              {tableRows.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.nama_lengkap}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs leading-snug text-copper-700">
        {lainnya > 0
          ? `Sudah ada ${lainnya} anggota keluarga lain — periksa di langkah berikutnya.`
          : "Data sudah terisi. Tekan «Lanjut» untuk menambah anggota keluarga."}
      </p>
    </Card>
  );
}

function LangkahAnggota({ m }: { m: KramaWizardModel }) {
  const { gelarLabel, tableRows, anggotaNotice } = m;
  /** Notice «belum disimpan… klik Simpan kartu di atas» dari form satu halaman tidak cocok di sini. */
  const mWizard: KramaWizardModel =
    anggotaNotice === PIPIL_ANGGOTA_PENDING_NOTICE ? { ...m, anggotaNotice: "" } : m;
  return (
    <div className="space-y-2">
      <p className="text-xs leading-snug text-copper-800">
        {gelarLabel} sudah tercantum di daftar. Tekan «Anggota» untuk menambah satu per satu, atau
        «Scan KK». Bila tinggal sendiri, langsung tekan «Lanjut».
        {tableRows.length > 0 && ` Jumlah sekarang: ${tableRows.length} orang.`}
      </p>
      <KramaWizardAnggotaCard m={mWizard} />
    </div>
  );
}

function BagianTinjau({
  judul,
  onUbah,
  children,
}: {
  judul: string;
  onUbah: () => void;
  children: ReactNode;
}) {
  return (
    <Card compact className={KRAMA_FORM_SHELL}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-copper-950">{judul}</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={Pencil}
          className="h-8 text-xs"
          onClick={onUbah}
        >
          Ubah
        </Button>
      </div>
      {children}
    </Card>
  );
}

function LangkahTinjau({ m, onUbah }: { m: KramaWizardModel; onUbah: (langkah: number) => void }) {
  const {
    gelarLabel,
    klasifikasi,
    kepalaFromDraft,
    kepalaAnggotaKey,
    tableRows,
    banjar,
    tempek,
    arahan,
    banjarId,
    tempekId,
    arahanId,
    jenisNama,
    paturunan,
    alamat,
    keterangan,
    rtBtn,
    asalDesa,
    asalKec,
    asalKab,
    asalProv,
    nomorKontak,
    tanggalPencatatan,
    usesTanggalPencatatan,
    statusIlikitaLabel,
    ilikitaPerpanjanganRelevan,
    masaBerlakuTahunPreview,
    berlakuSdPreview,
    isPipil,
    isPemasih,
    isTamiu,
    nomorLabel,
    kramaNonaktifEfektif,
  } = m;

  const banjarRow = banjar.find((b) => b.id === banjarId);
  const anggotaLain = tableRows.filter((r) => r.key !== kepalaAnggotaKey);
  const asal = [asalDesa, asalKec, asalKab, isTamiu ? asalProv : ""].filter((s) => s.trim()).join(", ");

  return (
    <div className="space-y-2.5">
      <BagianTinjau judul={`1. ${gelarLabel}`} onUbah={() => onUbah(0)}>
        <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
          <FieldReadonly label="Nama" value={kepalaFromDraft?.nama_lengkap} />
          <FieldReadonly label="Jenis kelamin" value={kepalaFromDraft?.jenis_kelamin} />
          <FieldReadonly
            label="Tanggal lahir"
            value={kepalaFromDraft?.tanggal_lahir ? formatTanggalLahir(kepalaFromDraft.tanggal_lahir) : ""}
          />
          <FieldReadonly label="NIK / NIKA" value={kepalaFromDraft?.nik_atau_nika} />
        </div>
      </BagianTinjau>

      <BagianTinjau judul={`2. Anggota keluarga (${anggotaLain.length})`} onUbah={() => onUbah(1)}>
        {anggotaLain.length ? (
          <ul className="divide-y divide-copper-100 text-sm">
            {anggotaLain.map((r) => (
              <li key={r.key} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1">
                <span className="font-medium text-copper-950">{r.nama_lengkap}</span>
                <span className="text-xs text-copper-700">
                  {formatStatusKeluarga(r.status_keluarga, klasifikasi)}
                  {r.tanggal_lahir ? ` · lahir ${formatTanggalLahir(r.tanggal_lahir)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-copper-700">Tidak ada anggota lain selain {gelarLabel}.</p>
        )}
      </BagianTinjau>

      <BagianTinjau judul="3. Wilayah & kontak" onUbah={() => onUbah(2)}>
        <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
          <FieldReadonly
            label="Banjar"
            value={banjarRow ? `${banjarRow.kode} — ${banjarRow.nama}` : ""}
          />
          <FieldReadonly label="Tempek" value={tempek.find((t) => t.id === tempekId)?.nama} />
          {isPipil && (
            <FieldReadonly label="Arahan" value={arahan.find((a) => a.id === arahanId)?.nama} />
          )}
          <FieldReadonly
            label="Jenis"
            value={jenisNama ? `${jenisNama}${isPipil && paturunan != null ? ` (${paturunan}%)` : ""}` : ""}
          />
          {isPemasih && <FieldReadonly label="RT/BTN" value={rtBtn} />}
          <FieldReadonly label="Alamat" value={alamat} className="sm:col-span-2" />
          {isPipil && keterangan.trim() && <FieldReadonly label="Keterangan" value={keterangan} />}
          {isPemasih && <FieldReadonly label="Asal" value={asal} className="sm:col-span-2" />}
          <FieldReadonly label="Nomor kontak" value={nomorKontak} />
          {usesTanggalPencatatan && (
            <FieldReadonly label="Tanggal pencatatan" value={formatTanggalLahir(tanggalPencatatan)} />
          )}
          <FieldReadonly label={isPipil ? "Status Pipil" : "Status Pemasih"} value={statusIlikitaLabel} />
          {usesTanggalPencatatan &&
            ilikitaPerpanjanganRelevan &&
            hasMasaBerlakuTahun(masaBerlakuTahunPreview) && (
              <FieldReadonly label="Berlaku S/D" value={berlakuSdPreview} />
            )}
        </div>
        {kramaNonaktifEfektif && (
          <p className="mt-2 text-xs text-copper-800">
            Status aktif krama <strong>Nonaktif</strong>.
          </p>
        )}
      </BagianTinjau>

      <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs leading-snug text-amber-900">
        Data belum tersimpan. Tekan <strong>«Simpan kartu»</strong> untuk menyimpan; {nomorLabel}{" "}
        dan nomor anggota dibuat otomatis.
      </p>
    </div>
  );
}
