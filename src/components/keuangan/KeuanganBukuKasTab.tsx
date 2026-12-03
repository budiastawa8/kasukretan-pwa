import { useCallback, useEffect, useMemo, useState } from "react";
import { formatRupiah } from "../../lib/dudukan-hitung";
import { clampPage, LIST_PAGE_SIZE, paginateSlice } from "../../lib/pagination";
import { resolveAkunDisplayNama } from "../../lib/services/akun-keuangan";
import { loadBukuKasForAkun } from "../../lib/services/buku-kas";
import type { AkunKeuanganRow, BukuKasBaris } from "../../lib/types";
import { cn, formatTanggalLahir } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { DateInput } from "../ui/DateInput";
import { Input, Label, Select } from "../ui/Input";
import { ListPagination } from "../ui/ListPagination";
import {
  LIST_CARD,
  LIST_CARD_PHONE,
  LIST_HEAD_ROW,
  LIST_TABLE,
  LIST_TABLE_ELEMENT,
} from "../ui/list-compact";
import { matchesNeedle, PHONE_ROW_CARD } from "./keuangan-shared";
import { WARNA_TAB, warnaBarisBukuKas } from "./keuangan-warna";
import type { BukuKasJenisTransaksi } from "../../lib/types";

function JenisBadge({ jenis, className }: { jenis: BukuKasJenisTransaksi; className?: string }) {
  const w = warnaBarisBukuKas(jenis);
  return (
    <span
      className={cn(
        "inline-block rounded border px-1.5 py-px align-middle text-[10px] font-semibold leading-tight",
        w.badge,
        className
      )}
    >
      {w.label}
    </span>
  );
}

/** State & pemuatan Buku Kas. Akun terpilih juga dipakai ringkasan saldo di KeuanganPage. */
export function useBukuKas(akun: AkunKeuanganRow[], setError: (message: string) => void) {
  const [akunId, setAkunId] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [bukuKasQ, setBukuKasQ] = useState("");
  const [saldoAwal, setSaldoAwal] = useState(0);
  const [saldoAkhir, setSaldoAkhir] = useState(0);
  const [baris, setBaris] = useState<BukuKasBaris[]>([]);
  const [bukuKasPage, setBukuKasPage] = useState(1);
  const [bukuKasPageSize, setBukuKasPageSize] = useState(LIST_PAGE_SIZE);
  const [loading, setLoading] = useState(false);

  // Akun bawaan setelah daftar akun dimuat.
  useEffect(() => {
    const first = akun[0];
    if (first) setAkunId((prev) => prev || first.id);
  }, [akun]);

  const loadBukuKas = useCallback(async () => {
    if (!akunId) return;
    setLoading(true);
    setError("");
    try {
      const r = await loadBukuKasForAkun({
        akunKeuanganId: akunId,
        dari: dari || undefined,
        sampai: sampai || undefined,
      });
      setSaldoAwal(r.saldo_awal);
      setSaldoAkhir(r.saldo_akhir);
      setBaris(r.baris);
      setBukuKasPage(1);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [akunId, dari, sampai, setError]);

  const filteredBaris = useMemo(() => {
    const needle = bukuKasQ.trim().toLowerCase();
    if (!needle) return baris;
    return baris.filter((b) => matchesNeedle(b.uraian, needle));
  }, [baris, bukuKasQ]);

  const bukuKasSafePage = useMemo(
    () => clampPage(bukuKasPage, filteredBaris.length, bukuKasPageSize),
    [bukuKasPage, filteredBaris.length, bukuKasPageSize]
  );
  const pagedBaris = useMemo(
    () => paginateSlice(filteredBaris, bukuKasSafePage, bukuKasPageSize),
    [filteredBaris, bukuKasSafePage, bukuKasPageSize]
  );

  useEffect(() => {
    setBukuKasPage(1);
  }, [bukuKasQ]);

  useEffect(() => {
    if (bukuKasPage !== bukuKasSafePage) setBukuKasPage(bukuKasSafePage);
  }, [bukuKasPage, bukuKasSafePage]);

  return {
    akunId,
    setAkunId,
    dari,
    setDari,
    sampai,
    setSampai,
    bukuKasQ,
    setBukuKasQ,
    saldoAwal,
    saldoAkhir,
    baris,
    filteredBaris,
    pagedBaris,
    bukuKasSafePage,
    setBukuKasPage,
    bukuKasPageSize,
    setBukuKasPageSize,
    loading,
    loadBukuKas,
  };
}

export type BukuKasModel = ReturnType<typeof useBukuKas>;

export function KeuanganBukuKasTab({
  model,
  akun,
  isPhone,
  onReload,
}: {
  model: BukuKasModel;
  akun: AkunKeuanganRow[];
  isPhone: boolean;
  /** Muat ulang buku kas + ringkasan saldo. */
  onReload: () => void;
}) {
  const {
    akunId,
    setAkunId,
    dari,
    setDari,
    sampai,
    setSampai,
    bukuKasQ,
    setBukuKasQ,
    saldoAwal,
    saldoAkhir,
    baris,
    filteredBaris,
    pagedBaris,
    bukuKasSafePage,
    setBukuKasPage,
    bukuKasPageSize,
    setBukuKasPageSize,
    loading,
  } = model;

  return (
    <Card title="Buku Kas" className={cn(WARNA_TAB["buku-kas"].cardAccent, LIST_CARD, isPhone && LIST_CARD_PHONE, LIST_TABLE)}>
      <div className="flex flex-col gap-2 mb-3 sm:flex-row sm:flex-wrap sm:gap-3 sm:items-end">
        <div className="w-full sm:min-w-[12rem] sm:w-auto">
          <Label className="text-[11px]">Akun</Label>
          <Select value={akunId} onChange={(e) => setAkunId(e.target.value)}>
            {akun.map((a) => (
              <option key={a.id} value={a.id}>
                {a.parent_akun_id ? `  ${resolveAkunDisplayNama(a, akun)}` : resolveAkunDisplayNama(a, akun)}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:contents">
          <div>
            <Label className="text-[11px]">Dari</Label>
            <DateInput value={dari} onChange={setDari} />
          </div>
          <div>
            <Label className="text-[11px]">Sampai</Label>
            <DateInput value={sampai} onChange={setSampai} />
          </div>
        </div>
        <div className="w-full sm:flex-1 sm:min-w-[160px]">
          <Label className="text-[11px]">Cari transaksi</Label>
          <Input
            className="text-sm h-9"
            placeholder="Ket. umum / ket. baris / uraian…"
            value={bukuKasQ}
            onChange={(e) => setBukuKasQ(e.target.value)}
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          className={cn("text-xs w-full sm:w-auto", isPhone ? "h-11" : "h-9 sm:h-8")}
          onClick={onReload}
        >
          Muat ulang
        </Button>
      </div>
      <div className="flex flex-wrap gap-4 text-sm mb-3">
        <span>
          Saldo awal periode: <strong>{formatRupiah(saldoAwal)}</strong>
        </span>
        <span>
          Saldo akhir: <strong>{formatRupiah(saldoAkhir)}</strong>
        </span>
        {bukuKasQ.trim() && (
          <span className="text-muted">
            Hasil cari: <strong>{filteredBaris.length}</strong> / {baris.length}
          </span>
        )}
      </div>
      {isPhone ? (
        <ul className="space-y-2">
          {filteredBaris.length === 0 ? (
            <li className="py-6 text-center text-xs text-muted">
              {loading
                ? "Memuat…"
                : bukuKasQ.trim()
                  ? "Tidak ada transaksi yang cocok dengan pencarian."
                  : "Belum ada transaksi."}
            </li>
          ) : (
            pagedBaris.map((b) => (
              <li
                key={b.id}
                className={cn(PHONE_ROW_CARD, warnaBarisBukuKas(b.jenis).row)}
              >
                <p className="flex items-center gap-1.5 text-[11px] text-muted">
                  <JenisBadge jenis={b.jenis} />
                  {formatTanggalLahir(b.tanggal)}
                </p>
                <p className="mt-0.5 text-sm font-medium text-copper-950 leading-snug">{b.uraian}</p>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <dt className="text-muted">Masuk</dt>
                    <dd className="tabular-nums font-medium text-emerald-800">
                      {b.masuk > 0 ? formatRupiah(b.masuk) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Keluar</dt>
                    <dd className="tabular-nums font-medium text-red-800">
                      {b.keluar > 0 ? formatRupiah(b.keluar) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Saldo</dt>
                    <dd className="tabular-nums font-semibold text-copper-950">
                      {formatRupiah(b.saldo_berjalan ?? 0)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))
          )}
        </ul>
      ) : (
        <div className="overflow-x-auto app-scroll-x">
          <table className={cn(LIST_TABLE_ELEMENT, "[&_td]:!py-1.5")}>
            <thead>
              <tr className={LIST_HEAD_ROW}>
                <th>Tanggal</th>
                <th>Uraian</th>
                <th className="text-right">Masuk</th>
                <th className="text-right">Keluar</th>
                <th className="text-right">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {filteredBaris.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-muted text-xs">
                    {loading
                      ? "Memuat…"
                      : bukuKasQ.trim()
                        ? "Tidak ada transaksi yang cocok dengan pencarian."
                        : "Belum ada transaksi."}
                  </td>
                </tr>
              )}
              {pagedBaris.map((b) => (
                <tr
                  key={b.id}
                  className={cn("border-b border-copper-100", warnaBarisBukuKas(b.jenis).row)}
                >
                  <td className="pr-3 py-1 whitespace-nowrap">{formatTanggalLahir(b.tanggal)}</td>
                  <td className="pr-3 max-w-md truncate" title={b.uraian}>
                    <JenisBadge jenis={b.jenis} className="mr-1.5" />
                    {b.uraian}
                  </td>
                  <td className="pr-3 text-right tabular-nums text-emerald-800">
                    {b.masuk > 0 ? formatRupiah(b.masuk) : "—"}
                  </td>
                  <td className="pr-3 text-right tabular-nums text-red-800">
                    {b.keluar > 0 ? formatRupiah(b.keluar) : "—"}
                  </td>
                  <td className="text-right tabular-nums font-medium">{formatRupiah(b.saldo_berjalan ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ListPagination
        page={bukuKasSafePage}
        totalItems={filteredBaris.length}
        pageSize={bukuKasPageSize}
        onPageChange={setBukuKasPage}
        onPageSizeChange={setBukuKasPageSize}
        compact
      />
    </Card>
  );
}
