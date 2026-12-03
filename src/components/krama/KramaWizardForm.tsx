import { Check, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { PIPIL_ANGGOTA_PENDING_NOTICE } from "./krama-wizard-shared";
import { KramaWizardAnggotaCard } from "./KramaWizardAnggotaCard";
import { KramaWizardBertahap } from "./KramaWizardBertahap";
import { KramaWizardDataCard } from "./KramaWizardDataCard";
import { KramaWizardDialogs } from "./KramaWizardDialogs";
import { useKramaWizard, type KramaWizardFormProps, type KramaWizardModel } from "./useKramaWizard";

/**
 * Form Krama Mipil / Pemasih. Data baru diisi bertahap (Pengarep → anggota → wilayah →
 * tinjau); mode edit tetap satu halaman karena semua data sudah ada.
 */
export function KramaWizardForm(props: KramaWizardFormProps) {
  const m = useKramaWizard(props);

  if (m.loadingData) {
    return <p className="text-muted">Memuat data...</p>;
  }

  if (!m.isEdit && m.usesKepalaSelect) {
    return <KramaWizardBertahap m={m} />;
  }

  return <KramaFormSatuHalaman m={m} />;
}

function KramaFormSatuHalaman({ m }: { m: KramaWizardModel }) {
  const {
    error,
    loading,
    navigate,
    isPhone,
    basePath,
    isEdit,
    showPipilAnggotaPendingBanner,
    cardTitle,
    submit,
    title,
  } = m;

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

      <KramaWizardDataCard m={m} />

      <KramaWizardAnggotaCard m={m} />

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
