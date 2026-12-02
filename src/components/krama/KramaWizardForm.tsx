import { Check, X } from "lucide-react";
import { statusIlikitaEfektif } from "../../lib/status-ilikita";
import { PEMASIH_PERINGATAN_HARI } from "../../lib/pemasih-perhatian";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { PIPIL_ANGGOTA_PENDING_NOTICE, KRAMA_FORM_SHELL } from "./krama-wizard-shared";
import { KramaWizardAnggotaCard } from "./KramaWizardAnggotaCard";
import { KramaWizardDialogs } from "./KramaWizardDialogs";
import { KramaWizardIdentitasFields } from "./KramaWizardIdentitasFields";
import { KramaWizardWilayahFields } from "./KramaWizardWilayahFields";
import { useKramaWizard, type KramaWizardFormProps } from "./useKramaWizard";

export function KramaWizardForm(props: KramaWizardFormProps) {
  const m = useKramaWizard(props);
  const {
    error,
    loading,
    loadingData,
    krama,
    nomorKartu,
    navigate,
    isPhone,
    klasifikasi,
    basePath,
    isEdit,
    isPemasih,
    gelarLabel,
    usesKepalaSelect,
    showPipilAnggotaPendingBanner,
    cardTitle,
    nomorLabel,
    kramaNonaktifEfektif,
    ilikitaPerpanjanganRelevan,
    pemasihAkanHabisPreview,
    pemasihAutoPerpanjangPreview,
    perluPengarepDulu,
    submit,
    title,
  } = m;

  if (loadingData) {
    return <p className="text-muted">Memuat data...</p>;
  }

  const anggotaDulu = !isEdit && usesKepalaSelect;

  return (
    <div className={cn("w-full min-w-0 space-y-2.5 leading-snug", isPhone ? "pb-[4.5rem]" : "pb-0")}>
      <div className="flex flex-col gap-2 border-b border-copper-200/90 pb-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-copper-950 sm:text-lg">{title}</h2>
          <p className="text-xs leading-snug text-muted sm:truncate">{cardTitle}</p>
        </div>
        <div className={cn("shrink-0 gap-1.5", isPhone ? "hidden" : "flex")}>
          <Button
            type="button"
            variant="secondary"
            icon={X}
            className="h-8 px-2.5 text-xs"
            onClick={() => navigate(basePath)}
          >
            Batal
          </Button>
          <Button type="button" icon={Check} className="h-8 px-2.5 text-xs" onClick={submit} disabled={loading}>
            {loading ? "Menyimpan..." : isEdit ? "Simpan perubahan" : "Simpan kartu"}
          </Button>
        </div>
      </div>

      {error && <p className="text-red-600 text-xs">{error}</p>}

      {showPipilAnggotaPendingBanner && (
        <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
          {PIPIL_ANGGOTA_PENDING_NOTICE}
        </p>
      )}

      {anggotaDulu && <KramaWizardAnggotaCard m={m} />}

      <Card
        compact
        className={cn("print:shadow-none", KRAMA_FORM_SHELL, perluPengarepDulu && "opacity-60")}
      >
        <div className="flex flex-col gap-1.5 rounded-md border border-copper-200/80 bg-gradient-to-r from-copper-50/90 to-transparent px-2.5 py-1.5 mb-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-copper-500 shrink-0">
              Kartu
            </span>
            <span className="text-sm font-semibold text-copper-900 truncate">{cardTitle}</span>
          </div>
          <span className="font-mono text-[11px] sm:text-xs text-copper-700 shrink-0">
            {nomorLabel}: {isEdit ? nomorKartu : "(otomatis)"}
          </span>
        </div>

        <fieldset
          disabled={perluPengarepDulu}
          title={perluPengarepDulu ? `Tambahkan ${gelarLabel} terlebih dahulu` : undefined}
          className="m-0 min-w-0 border-0 p-0 grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <KramaWizardIdentitasFields m={m} />

          <KramaWizardWilayahFields m={m} />
        </fieldset>

        {kramaNonaktifEfektif && (
          <p className="text-xs text-copper-800 bg-copper-50 border border-copper-200 rounded px-2.5 py-1 mt-2 leading-snug">
            Status aktif krama <strong>Nonaktif</strong> — Status Pipil dan Status Pemasih ikut{" "}
            <strong>Tidak Aktif</strong> (total). Tidak ada peringatan perpanjangan atau perpanjangan
            otomatis.
          </p>
        )}
        {isPemasih && ilikitaPerpanjanganRelevan && pemasihAkanHabisPreview && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1 mt-2 leading-snug">
            Masa berlaku Pemasih akan habis dalam {PEMASIH_PERINGATAN_HARI} hari.
            {pemasihAutoPerpanjangPreview
              ? " Jenis ini diperpanjang otomatis pada tanggal berlaku akhir."
              : " Perpanjangan tidak otomatis untuk jenis ini — gunakan menu detail setelah masa habis."}
          </p>
        )}
        {isPemasih &&
          isEdit &&
          krama &&
          ilikitaPerpanjanganRelevan &&
          statusIlikitaEfektif(klasifikasi, krama) === "tidak_aktif" && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded px-2.5 py-1 mt-2 leading-snug">
              Status Pemasih tidak aktif. Buka halaman detail kartu untuk melakukan perpanjangan.
            </p>
          )}
      </Card>

      {!anggotaDulu && <KramaWizardAnggotaCard m={m} />}

      <KramaWizardDialogs m={m} />

      {/* Aksi simpan di atas PhoneBottomDock (3.75rem + safe-area) */}
      {isPhone ? (
      <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 border-t border-copper-200 bg-card/95 px-3 py-2.5 shadow-[0_-6px_20px_rgba(61,35,16,0.12)] backdrop-blur">
        <div className="flex w-full gap-2">
          <Button
            type="button"
            variant="secondary"
            icon={X}
            className="h-11 flex-1 text-xs"
            onClick={() => navigate(basePath)}
          >
            Batal
          </Button>
          <Button
            type="button"
            icon={Check}
            className="h-11 flex-[1.4] text-xs"
            onClick={submit}
            disabled={loading}
          >
            {loading ? "Menyimpan..." : isEdit ? "Simpan" : "Simpan kartu"}
          </Button>
        </div>
      </div>
      ) : null}
    </div>
  );
}