import { useCallback, useEffect, useMemo, useState } from "react";
import { clearPagePersistedState, usePersistedScalar } from "../../lib/page-filter-state";
import { downloadExcel } from "../../lib/excel-export";
import { useLaporanPdfPreview } from "../../hooks/useLaporanPdfPreview";
import { LaporanExportButtons } from "../../components/laporan/LaporanExportButtons";
import {
  buildRekapPembayaranDudukanExcelRows,
  buildRekapPembayaranDudukanPdfInput,
  rekapPembayaranDudukanSlug,
  REKAP_PEMBAYARAN_DUDUKAN_HEADERS,
} from "../../lib/laporan-rekap-pembayaran-dudukan-pdf";
import { formatRupiah } from "../../lib/dudukan-hitung";
import {
  getRekapPembayaranDudukan,
  type RekapPembayaranDudukan,
} from "../../lib/services/laporan-rekap-pembayaran-dudukan";
import { formatBanjarLaporanNama } from "../../lib/services/laporan-rekap-penerimaan-dudukan";
import { listRtBtnPemasih } from "../../lib/services/krama";
import { listBanjar, listTempek } from "../../lib/services/master";
import { clampPage, LIST_PAGE_SIZE, paginateSlice } from "../../lib/pagination";
import { cn, formatTanggalLahir } from "../../lib/utils";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { DateInput } from "../../components/ui/DateInput";
import { Label, Select } from "../../components/ui/Input";
import { IconLink } from "../../components/ui/IconLink";
import { ListPagination } from "../../components/ui/ListPagination";
import {
  LAPORAN_BODY_ROW,
  LAPORAN_CARD,
  LAPORAN_CARD_PHONE,
  LAPORAN_HEAD_ROW,
  LAPORAN_PAGE,
  LAPORAN_TABLE,
  LAPORAN_TABLE_ELEMENT,
} from "../../components/laporan/laporan-compact";
import { useIsPhoneClient } from "../../hooks/useClientFormFactor";
import { ArrowLeft, Filter, HandCoins, RotateCcw } from "lucide-react";

const PAGE_ID = "laporan/rekap-pembayaran-dudukan";
const COLS = 8;

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-copper-200 bg-copper-50/80 px-2 py-0.5 text-xs text-copper-900">
      <span className="text-muted">{label}:</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function fmtRp(n: number): string {
  return n > 0 ? formatRupiah(n) : "—";
}

export function LaporanRekapPembayaranDudukanPage() {
  const isPhone = useIsPhoneClient();
  const openPdfPreview = useLaporanPdfPreview("Kembali ke Rincian Pembayaran Dudukan");
  const [dari, setDari] = usePersistedScalar(PAGE_ID, "dari", "");
  const [sampai, setSampai] = usePersistedScalar(PAGE_ID, "sampai", "");
  const [banjarId, setBanjarId] = usePersistedScalar(PAGE_ID, "banjarId", "");
  const [tempekId, setTempekId] = usePersistedScalar(PAGE_ID, "tempekId", "");
  const [rtBtn, setRtBtn] = usePersistedScalar(PAGE_ID, "rtBtn", "");
  const [banjar, setBanjar] = useState<Awaited<ReturnType<typeof listBanjar>>>([]);
  const [tempek, setTempek] = useState<Awaited<ReturnType<typeof listTempek>>>([]);
  const [rtBtnOptions, setRtBtnOptions] = useState<string[]>([]);
  const [rekap, setRekap] = useState<RekapPembayaranDudukan | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(LIST_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    listBanjar().then(setBanjar);
  }, []);

  useEffect(() => {
    if (!banjarId) {
      setTempek([]);
      return;
    }
    listTempek(banjarId).then(setTempek);
  }, [banjarId]);

  useEffect(() => {
    listRtBtnPemasih({ banjarId: banjarId || undefined, statusKrama: "aktif" }).then(
      setRtBtnOptions
    );
  }, [banjarId]);

  const load = useCallback(async () => {
    setPage(1);
    setLoading(true);
    setError("");
    try {
      setRekap(
        await getRekapPembayaranDudukan({
          dari: dari || undefined,
          sampai: sampai || undefined,
          banjarId: banjarId || undefined,
          tempekId: tempekId || undefined,
          rtBtn: rtBtn || undefined,
        })
      );
    } catch (e) {
      setError(String(e));
      setRekap(null);
    } finally {
      setLoading(false);
    }
  }, [dari, sampai, banjarId, tempekId, rtBtn]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasData = (rekap?.rows.length ?? 0) > 0;
  const safePage = clampPage(page, rekap?.rows.length ?? 0, pageSize);
  const pagedRows = useMemo(
    () => paginateSlice(rekap?.rows ?? [], safePage, pageSize),
    [rekap, safePage, pageSize]
  );
  const nomorOffset = (safePage - 1) * pageSize;

  const wilayahLabel = useMemo(() => {
    const parts: string[] = [];
    const b = banjar.find((x) => x.id === banjarId);
    if (b) parts.push(formatBanjarLaporanNama(b.nama));
    const t = tempek.find((x) => x.id === tempekId);
    if (t) parts.push(`Tempek ${t.nama}`);
    if (rtBtn) parts.push(`RT/BTN ${rtBtn}`);
    return parts.join(" · ");
  }, [banjar, tempek, banjarId, tempekId, rtBtn]);

  function resetFilter() {
    clearPagePersistedState(PAGE_ID);
    setDari("");
    setSampai("");
    setBanjarId("");
    setTempekId("");
    setRtBtn("");
  }

  async function exportExcel() {
    if (!rekap) return;
    await downloadExcel(`rekap-pembayaran-dudukan-${rekapPembayaranDudukanSlug(dari, sampai)}`, {
      name: "Rekap Pembayaran",
      headers: [...REKAP_PEMBAYARAN_DUDUKAN_HEADERS],
      rows: buildRekapPembayaranDudukanExcelRows(rekap),
    });
  }

  function exportPdf() {
    if (!rekap || !hasData) return;
    openPdfPreview(buildRekapPembayaranDudukanPdfInput({ rekap, dari, sampai, wilayahLabel }));
  }

  return (
    <div className={LAPORAN_PAGE}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <IconLink to="/laporan" icon={ArrowLeft} variant="secondary">
            Laporan
          </IconLink>
          <h2 className="text-xl font-bold flex items-center gap-1.5 mt-1">
            <HandCoins className="text-copper-700 shrink-0" size={22} />
            Rincian Pembayaran Dudukan per Pemasih
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Pembayaran dudukan per pemasih pada rentang tanggal bayar, dapat difilter banjar, tempek,
            dan RT/BTN.
          </p>
        </div>
        <LaporanExportButtons
          onExcel={() => void exportExcel()}
          onPdf={exportPdf}
          excelDisabled={!hasData}
          pdfDisabled={!hasData}
        />
      </div>

      <Card className={cn(LAPORAN_CARD, isPhone && LAPORAN_CARD_PHONE)} title="Filter">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <Label className="text-[11px]">Dari tanggal</Label>
            <DateInput value={dari} onChange={setDari} />
          </div>
          <div>
            <Label className="text-[11px]">Sampai tanggal</Label>
            <DateInput value={sampai} onChange={setSampai} />
          </div>
          <div>
            <Label className="text-[11px]">Banjar</Label>
            <Select
              className="h-9 text-xs"
              value={banjarId}
              onChange={(e) => {
                setBanjarId(e.target.value);
                setTempekId("");
                setRtBtn("");
              }}
            >
              <option value="">Semua</option>
              {banjar.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nama}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label className="text-[11px]">Tempek</Label>
            <Select
              className="h-9 text-xs"
              value={tempekId}
              disabled={!banjarId}
              onChange={(e) => setTempekId(e.target.value)}
            >
              <option value="">{banjarId ? "Semua" : "Pilih banjar dulu"}</option>
              {tempek.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label className="text-[11px]">RT/BTN</Label>
            <Select className="h-9 text-xs" value={rtBtn} onChange={(e) => setRtBtn(e.target.value)}>
              <option value="">Semua</option>
              {rtBtnOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </div>
          <Button
            type="button"
            variant="primary"
            icon={Filter}
            className={cn("text-xs", isPhone ? "h-11" : "h-8")}
            onClick={() => void load()}
          >
            Terapkan
          </Button>
          <Button
            type="button"
            variant="ghost"
            icon={RotateCcw}
            className={cn("text-xs", isPhone ? "h-11" : "h-8")}
            onClick={resetFilter}
          >
            Reset
          </Button>
        </div>
      </Card>

      {error && <p className="text-xs text-red-700">{error}</p>}

      <Card
        className={cn(LAPORAN_CARD, isPhone && LAPORAN_CARD_PHONE, LAPORAN_TABLE)}
        title="Rekap Pembayaran"
      >
        {rekap && (
          <div className={cn("flex flex-wrap gap-2 mb-3", isPhone && "gap-1.5")}>
            <StatChip label="Pemasih" value={String(rekap.rows.length)} />
            <StatChip label="Total bayar" value={formatRupiah(rekap.grandTotal)} />
            {dari && <StatChip label="Dari" value={formatTanggalLahir(dari)} />}
            {sampai && <StatChip label="Sampai" value={formatTanggalLahir(sampai)} />}
            {wilayahLabel && <StatChip label="Wilayah" value={wilayahLabel} />}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className={LAPORAN_TABLE_ELEMENT}>
            <thead>
              <tr className={LAPORAN_HEAD_ROW}>
                <th className="pr-3 text-right">No</th>
                <th className="pr-3">No. Pemasih</th>
                <th className="pr-3 min-w-[10rem]">Nama</th>
                <th className="pr-3">Jenis Krama</th>
                <th className="pr-3 text-right">Tarif</th>
                <th className="pr-3 whitespace-nowrap">Periode Bayar</th>
                <th className="pr-3 text-right">Total Bayar</th>
                <th>Petugas</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={COLS} className="py-4 text-center text-muted text-sm">
                    Memuat…
                  </td>
                </tr>
              ) : !rekap || !hasData ? (
                <tr>
                  <td colSpan={COLS} className="py-4 text-center text-muted text-sm">
                    Belum ada pembayaran dudukan pada filter ini.
                  </td>
                </tr>
              ) : (
                <>
                  {pagedRows.map((r, i) => (
                    <tr key={r.krama_id} className={LAPORAN_BODY_ROW}>
                      <td className="pr-3 py-1 text-right tabular-nums">{nomorOffset + i + 1}</td>
                      <td className="pr-3 py-1">{r.nomor_kartu}</td>
                      <td className="pr-3 py-1">{r.nama}</td>
                      <td className="pr-3 py-1">{r.jenis_nama}</td>
                      <td className="pr-3 py-1 text-right tabular-nums">{fmtRp(r.tarif)}</td>
                      <td className="pr-3 py-1 whitespace-nowrap">{r.periode}</td>
                      <td className="pr-3 py-1 text-right tabular-nums">{formatRupiah(r.total)}</td>
                      <td className="py-1">{r.petugas}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-copper-300 bg-copper-100/70 font-semibold">
                    <td className="pr-3 py-1" colSpan={6}>
                      JUMLAH KESELURUHAN
                    </td>
                    <td className="pr-3 py-1 text-right tabular-nums">
                      {formatRupiah(rekap.grandTotal)}
                    </td>
                    <td />
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        <ListPagination
          page={safePage}
          totalItems={rekap?.rows.length ?? 0}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          compact
        />
      </Card>
    </div>
  );
}
