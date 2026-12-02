import { formatPeriodeDudukanMmYyyy, formatRupiah } from "../../lib/dudukan-hitung";
import { cn } from "../../lib/utils";
import { Modal } from "../ui/Modal";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { HapusPembayaranDialog } from "../pembayaran/HapusPembayaranDialog";
import { PembayaranDialogTabs } from "../pembayaran/pembayaran-dialog-shared";
import { DUDUKAN_BAYAR_DIALOG } from "./dudukan-compact";
import { DudukanBayarTab } from "./DudukanBayarTab";
import { DudukanRiwayatTab } from "./DudukanRiwayatTab";
import {
  useDudukanPembayaran,
  type DudukanPembayaranDialogProps,
} from "./useDudukanPembayaran";

export function DudukanPembayaranDialog(props: DudukanPembayaranDialogProps) {
  const m = useDudukanPembayaran(props);
  const {
    detail,
    riwayat,
    error,
    tab,
    setTab,
    deleteId,
    setDeleteId,
    deleteBusy,
    deleteKeringananId,
    setDeleteKeringananId,
    deleteKeringananBusy,
    isPhone,
    jumlahRiwayat,
    confirmHapusKeringanan,
    confirmHapus,
    open,
    onClose,
  } = m;

  return (
    <>
    <Modal
      open={open}
      title="Pembayaran Dudukan"
      onClose={onClose}
      className={cn(
        "max-w-2xl [&>div:first-child]:py-2 [&_h3]:text-sm [&>div:last-child]:flex [&>div:last-child]:flex-col [&>div:last-child]:overflow-hidden [&>div:last-child]:min-h-0 [&>div:last-child]:p-2",
        isPhone
          ? "[&>div:last-child]:max-h-[min(94vh,900px)]"
          : "[&>div:last-child]:max-h-[min(88vh,720px)]"
      )}
    >
      <div className={cn(DUDUKAN_BAYAR_DIALOG, "flex flex-col min-h-0 flex-1 gap-1 overflow-hidden")}>
        {detail && (
          <div className="rounded border border-copper-200 bg-copper-50/50 px-2 py-1 shrink-0">
            <p className="text-base font-semibold text-copper-950 leading-tight">
              {detail.kepala_nama}
              <span className="font-mono text-xs font-normal text-copper-600 ml-1.5">
                {detail.nomor_kartu}
              </span>
            </p>
            <p className="text-xs text-muted truncate leading-tight">
              {detail.jenis_nama} · {detail.banjar_nama} · {formatRupiah(detail.tarif_bulanan)}/bln
            </p>
          </div>
        )}

        <div className="shrink-0">
          <PembayaranDialogTabs tab={tab} onTabChange={setTab} riwayatCount={jumlahRiwayat} />
        </div>

        {tab === "bayar" && <DudukanBayarTab m={m} />}

        {tab === "riwayat" && <DudukanRiwayatTab m={m} />}

        {error && <p className="text-red-600 text-sm leading-tight shrink-0">{error}</p>}
      </div>
    </Modal>

    <HapusPembayaranDialog
      open={deleteId != null}
      title="Hapus pembayaran dudukan?"
      message={
        deleteId
          ? (() => {
              const p = riwayat.find((x) => x.id === deleteId);
              return p
                ? `Hapus pembayaran ${formatRupiah(Number(p.jumlah))} (${formatPeriodeDudukanMmYyyy(p.bulan, p.tahun)})? Tagihan periode tersebut akan muncul kembali sebagai tunggakan.`
                : "Hapus pembayaran ini? Tagihan periode tersebut akan muncul kembali sebagai tunggakan.";
            })()
          : ""
      }
      confirmLabel="Ya, hapus"
      busy={deleteBusy}
      onConfirm={(alasan) => void confirmHapus(alasan)}
      onCancel={() => {
        if (!deleteBusy) setDeleteId(null);
      }}
    />
    <ConfirmDialog
      open={deleteKeringananId != null}
      title="Hapus keringanan?"
      message="Hapus keringanan ini? Sisa tagihan periode terkait akan muncul kembali sebagai tunggakan."
      confirmLabel="Ya, hapus"
      busy={deleteKeringananBusy}
      onConfirm={() => void confirmHapusKeringanan()}
      onCancel={() => {
        if (!deleteKeringananBusy) setDeleteKeringananId(null);
      }}
    />
    </>
  );
}