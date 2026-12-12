import { formatBulanIndonesiaSingkat, formatRupiah } from "../../lib/dudukan-hitung";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { DateInput } from "../ui/DateInput";
import {
  Input,
  Label,
  Select,
} from "../ui/Input";
import { RupiahInput } from "../ui/RupiahInput";
import {
  PetugasLapanganSetorNote,
  CetakStrukField,
  SetorLangsungField,
  StatMini,
} from "../pembayaran/pembayaran-dialog-shared";
import { DudukanStatusBadge } from "./DudukanStatusBadge";
import { Trash2 } from "lucide-react";
import type { DudukanPembayaranModel } from "./useDudukanPembayaran";
import { periodeId } from "./useDudukanPembayaran";

/** Tab Bayar dialog Pembayaran Dudukan (pilih periode, keringanan, simpan). */
export function DudukanBayarTab({ m }: { m: DudukanPembayaranModel }) {
  const {
    cetakStruk,
    setCetakStruk,
    detail,
    bulanList,
    tanggal,
    setTanggal,
    keterangan,
    setKeterangan,
    disetorLangsung,
    setDisetorLangsung,
    loading,
    keringananMode,
    kerTanggal,
    setKerTanggal,
    kerPetugasId,
    setKerPetugasId,
    kerKeterangan,
    setKerKeterangan,
    tampilkanLunas,
    setTampilkanLunas,
    mobileBayarStep,
    setMobileBayarStep,
    showKeterangan,
    setShowKeterangan,
    isPhone,
    petugasLapangan,
    canKelola,
    bulanDenganSisa,
    tunggakanBulan,
    totalSisa,
    totalBayar,
    kebijakan,
    bulanPotong,
    nominalPotong,
    pilihBulanKeringanan12,
    bulanDipilih,
    jumlahDipilih,
    bulanBisaKeringanan,
    bulanKeringananDipilih,
    totalKeringanan,
    bulanLunas,
    bulanTabel,
    petugasOptions,
    akunOptions,
    bukaKeringanan,
    batalKeringanan,
    handleSimpanKeringanan,
    requestHapusKeringanan,
    toggleBulan,
    setJumlahBulan,
    isiSisaBulan,
    isiSemuaSisa,
    kosongkanPilihan,
    pilihNBulanTerlama,
    pilihSemuaKeringanan,
    handleSubmit,
    petugasList,
    akunList,
    petugasId,
    setPetugasId,
    akunKeuanganId,
    setAkunKeuanganId,
    canEdit,
    canDeleteFinancial,
  } = m;
  return (
          <section className="flex flex-col min-h-0 flex-1 gap-1 overflow-hidden" aria-label="Bayar dudukan">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 shrink-0 text-sm">
              <StatMini
                label="Tunggakan"
                value={tunggakanBulan.length > 0 ? `${tunggakanBulan.length} bln` : "—"}
              />
              <StatMini
                label="Sisa"
                value={totalSisa > 0 ? formatRupiah(totalSisa) : "—"}
                className={totalSisa > 0 ? "text-amber-900" : "text-copper-800"}
              />
              {!keringananMode && totalBayar > 0 && (
                <StatMini
                  label="Akan dibayar"
                  value={formatRupiah(totalBayar)}
                  className="text-copper-900"
                />
              )}
              {!keringananMode && bulanPotong > 0 && (
                <StatMini
                  label={`Pot. Keringanan ${bulanPotong} bln`}
                  value={`−${formatRupiah(nominalPotong)}`}
                  className="text-emerald-800"
                />
              )}
              {canKelola && !keringananMode && kebijakan && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-6 text-[11px] font-semibold px-1.5"
                  onClick={pilihBulanKeringanan12}
                  title={`Bayar ${kebijakan.bayar} bulan sekaligus, potong ${kebijakan.potong} bulan`}
                >
                  Pot. Keringanan {kebijakan.bayar} bln (hemat {kebijakan.potong})
                </Button>
              )}
              {keringananMode && totalKeringanan > 0 && (
                <StatMini
                  label="Keringanan"
                  value={formatRupiah(totalKeringanan)}
                  className="text-violet-900"
                />
              )}
            </div>

        {canKelola && keringananMode && (
          <div className="flex flex-col min-h-0 flex-1 overflow-hidden rounded border border-violet-200 bg-violet-50/60">
            <p className="shrink-0 font-medium text-violet-950 text-sm leading-tight px-1.5 pt-1.5 pb-1">
              Keringanan — centang bulan yang diberi keringanan
              <span className="text-muted font-normal ml-1">
                ({bulanKeringananDipilih.length} bulan)
              </span>
            </p>
            <div className="min-h-0 flex-1 overflow-hidden mx-1.5 mb-1 rounded border border-violet-200 bg-white/90 flex flex-col">
              <div className="grid grid-cols-[1.5rem_minmax(7rem,2fr)_minmax(7rem,1.6fr)_minmax(8rem,2fr)_minmax(5rem,1fr)] gap-x-2 items-center shrink-0 border-b border-violet-100 px-1.5 py-1 bg-violet-50/80 text-[11px] font-medium text-muted">
                <span />
                <span className="text-[13px]">Periode</span>
                <span className="text-right text-[13px]">Sisa</span>
                <span className="flex flex-col leading-none items-start">
                  <span className="text-[11px]">Jumlah</span>
                  <button
                    type="button"
                    className="text-[9px] font-normal text-violet-800 hover:underline text-left"
                    onClick={pilihSemuaKeringanan}
                  >
                    pilih semua
                  </button>
                </span>
                <span />
              </div>
              <ul className="min-h-0 flex-1 overflow-y-auto divide-y divide-violet-100">
                {bulanBisaKeringanan.length === 0 ? (
                  <li className="px-1.5 py-2 text-xs text-muted">
                    Tidak ada bulan yang bisa diberi keringanan.
                  </li>
                ) : (
                  bulanBisaKeringanan.map((b) => {
                    const id = periodeId(b.tahun, b.bulan);
                    return (
                      <li
                        key={id}
                        className="grid grid-cols-[1.5rem_minmax(7rem,2fr)_minmax(7rem,1.6fr)_minmax(8rem,2fr)_minmax(5rem,1fr)] gap-x-2 items-center px-1.5 py-0.5"
                      >
                        <input
                          type="checkbox"
                          checked={b.dipilih}
                          onChange={(e) => toggleBulan(id, e.target.checked)}
                          className="h-3.5 w-3.5 shrink-0"
                          aria-label={`Pilih keringanan ${formatBulanIndonesiaSingkat(b.bulan, b.tahun)}`}
                        />
                        <span className="text-[13px] font-medium tabular-nums whitespace-nowrap">
                          {formatBulanIndonesiaSingkat(b.bulan, b.tahun)}
                        </span>
                        <span className="text-[14px] font-semibold text-muted tabular-nums text-right truncate">
                          {formatRupiah(b.sisa)}
                        </span>
                        <RupiahInput
                          value={b.jumlahInput}
                          onChange={(v) => setJumlahBulan(id, v)}
                          disabled={!b.dipilih}
                          showPrefix={false}
                          className="h-7 text-xs w-full min-w-0 px-1 rounded-md"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-7 text-[11px] font-semibold px-1 min-w-0 justify-center"
                          onClick={() => isiSisaBulan(id)}
                          title={`Isi penuh ${formatRupiah(b.sisa)}`}
                        >
                          Penuh
                        </Button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
            <div className="shrink-0 space-y-1 border-t border-violet-200 bg-violet-50 px-1.5 py-1.5">
              <div className="grid gap-1 sm:grid-cols-2">
                <div>
                  <Label>Tanggal keputusan</Label>
                  <DateInput value={kerTanggal} onChange={setKerTanggal} />
                </div>
                <div>
                  <Label>Petugas</Label>
                  <Select
                    value={kerPetugasId}
                    onChange={(e) => setKerPetugasId(e.target.value)}
                    disabled={petugasList.length === 0}
                  >
                    {petugasOptions}
                  </Select>
                </div>
              </div>
              <Input
                placeholder="Alasan keringanan (wajib, berlaku untuk semua bulan tercentang)"
                value={kerKeterangan}
                onChange={(e) => setKerKeterangan(e.target.value)}
              />
              <div className="flex gap-1">
                <Button
                  type="button"
                  disabled={loading || petugasList.length === 0 || totalKeringanan <= 0}
                  className="h-9 text-sm flex-1"
                  onClick={() => void handleSimpanKeringanan()}
                >
                  {loading
                    ? "Menyimpan…"
                    : `Simpan keringanan (${bulanKeringananDipilih.length} bln · ${formatRupiah(totalKeringanan)})`}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-9 text-sm"
                  onClick={batalKeringanan}
                  disabled={loading}
                >
                  Batal
                </Button>
              </div>
            </div>
          </div>
        )}

        {canEdit && !keringananMode && bulanDenganSisa.length > 0 && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-1 min-h-0 flex-1 overflow-hidden">
            {/* Toolbar pilih cepat */}
            {(!isPhone || mobileBayarStep === "pilih") && (
              <div className="shrink-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {tunggakanBulan.length > 0 && (
                    <Button
                      type="button"
                      className={cn("text-xs font-semibold", isPhone ? "h-10 flex-1" : "h-8")}
                      onClick={isiSemuaSisa}
                      title="Hanya tunggakan — bulan di muka tidak ikut"
                    >
                      Bayar semua tunggakan
                      {` (${tunggakanBulan.length} bln · ${formatRupiah(totalSisa)})`}
                    </Button>
                  )}
                  {jumlahDipilih > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      className={cn("text-xs", isPhone ? "h-10" : "h-8")}
                      onClick={kosongkanPilihan}
                    >
                      Kosongkan
                    </Button>
                  )}
                  {canKelola && bulanBisaKeringanan.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      className={cn(
                        "text-xs text-violet-900",
                        isPhone ? "h-10" : "h-8"
                      )}
                      onClick={() => bukaKeringanan()}
                    >
                      Keringanan…
                    </Button>
                  )}
                </div>
                {tunggakanBulan.length > 3 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-muted mr-0.5">Cepat:</span>
                    {[3, 6]
                      .filter((n) => n < tunggakanBulan.length)
                      .map((n) => (
                        <button
                          key={n}
                          type="button"
                          className="rounded-md border border-copper-200 bg-white px-2 py-1 text-[11px] font-medium text-copper-900 active:bg-copper-100"
                          onClick={() => pilihNBulanTerlama(n)}
                        >
                          {n} bln terlama
                        </button>
                      ))}
                    {bulanLunas > 0 && (
                      <button
                        type="button"
                        className="ml-auto text-[11px] text-copper-800 hover:underline"
                        onClick={() => setTampilkanLunas((v) => !v)}
                      >
                        {tampilkanLunas ? "Sembunyikan lunas" : `+${bulanLunas} lunas`}
                      </button>
                    )}
                  </div>
                )}
                {tunggakanBulan.length <= 3 && bulanLunas > 0 && (
                  <button
                    type="button"
                    className="text-[11px] text-copper-800 hover:underline"
                    onClick={() => setTampilkanLunas((v) => !v)}
                  >
                    {tampilkanLunas ? "Sembunyikan lunas" : `Tampilkan ${bulanLunas} lunas`}
                  </button>
                )}
              </div>
            )}

            {/* Daftar periode — mobile list atau desktop grid */}
            {(!isPhone || mobileBayarStep === "pilih") && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded border border-copper-200 bg-white/80">
                {isPhone ? (
                  <ul className="min-h-0 flex-1 overflow-y-auto divide-y divide-copper-100">
                    {bulanTabel.map((b) => {
                      const id = periodeId(b.tahun, b.bulan);
                      const bisaBayar = b.sisa > 0;
                      return (
                        <li
                          key={id}
                          className={cn(
                            "px-2 py-2.5",
                            b.di_muka && bisaBayar && "bg-green-50/60",
                            b.telat && bisaBayar && "bg-amber-50/60",
                            !bisaBayar && "text-muted bg-copper-50/30",
                            b.dipilih && bisaBayar && "bg-copper-100/70"
                          )}
                        >
                          <div
                            role={bisaBayar ? "button" : undefined}
                            tabIndex={bisaBayar ? 0 : undefined}
                            onClick={() => {
                              if (bisaBayar) toggleBulan(id, !b.dipilih);
                            }}
                            onKeyDown={(e) => {
                              if (!bisaBayar) return;
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleBulan(id, !b.dipilih);
                              }
                            }}
                            className={cn(
                              "flex items-center gap-2 min-h-[44px]",
                              bisaBayar && "cursor-pointer"
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={b.dipilih && bisaBayar}
                              disabled={!bisaBayar}
                              onChange={(e) => toggleBulan(id, e.target.checked)}
                              onClick={(e) => e.stopPropagation()}
                              className="h-5 w-5 shrink-0"
                              aria-label={`Pilih ${formatBulanIndonesiaSingkat(b.bulan, b.tahun)}`}
                            />
                            <div className="min-w-0 shrink-0 leading-tight">
                              <span className="text-sm font-semibold tabular-nums text-copper-950">
                                {formatBulanIndonesiaSingkat(b.bulan, b.tahun)}
                              </span>
                              {b.di_muka && bisaBayar && (
                                <span className="ml-1 text-[10px] text-green-800">muka</span>
                              )}
                              {b.telat && bisaBayar && (
                                <span className="ml-1 text-[10px] text-amber-900">telat</span>
                              )}
                              {!bisaBayar && (
                                <div className="mt-0.5">
                                  <DudukanStatusBadge
                                    tagihan={b.tagihan}
                                    dibayar={b.dibayar}
                                    keringanan={b.keringanan}
                                  />
                                </div>
                              )}
                            </div>
                            {bisaBayar && !b.dipilih && (
                              <span className="ml-auto shrink-0 text-sm font-semibold text-amber-900 tabular-nums">
                                {formatRupiah(b.sisa)}
                              </span>
                            )}
                            {bisaBayar && b.dipilih && (
                              <div
                                className="ml-auto flex items-center gap-1.5 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="w-[4.75rem] shrink-0">
                                  <RupiahInput
                                    value={b.jumlahInput}
                                    onChange={(v) => setJumlahBulan(id, v)}
                                    showPrefix={false}
                                    className="h-9 min-h-9 text-sm px-1.5 rounded-md"
                                  />
                                </div>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  className="h-9 text-xs font-semibold shrink-0 px-2"
                                  onClick={() => isiSisaBulan(id)}
                                >
                                  Penuh
                                </Button>
                                {canKelola && !b.di_muka && b.keringanan <= 0 && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-9 text-xs font-semibold shrink-0 text-violet-900 px-1.5"
                                    onClick={() => bukaKeringanan(b)}
                                  >
                                    Ker.
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                          {bisaBayar && b.keringanan > 0 && (
                            <p className="mt-1 pl-8 text-[11px] text-violet-900 tabular-nums">
                              Keringanan {formatRupiah(b.keringanan)}
                              {canDeleteFinancial && b.keringanan_id && (
                                <button
                                  type="button"
                                  className="ml-2 underline"
                                  onClick={() => requestHapusKeringanan(b.keringanan_id!)}
                                >
                                  hapus
                                </button>
                              )}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <>
                    <div className="grid grid-cols-[1.5rem_minmax(7rem,2.2fr)_minmax(7rem,1.8fr)_minmax(8rem,2fr)_minmax(5rem,1.1fr)_minmax(6rem,1.1fr)] gap-x-2 items-center shrink-0 border-b border-copper-100 px-1.5 py-1 bg-copper-50/80 text-[11px] font-medium text-muted">
                      <span />
                      <span className="text-[13px]">Periode</span>
                      <span className="text-right text-[13px]">Sisa</span>
                      <span className="text-[11px]">Bayar</span>
                      <span />
                      <span className="text-right text-[13px]">Keringanan</span>
                    </div>
                    <ul className="min-h-0 flex-1 overflow-y-auto divide-y divide-copper-100">
                      {bulanTabel.map((b) => {
                        const id = periodeId(b.tahun, b.bulan);
                        const bisaBayar = b.sisa > 0;
                        return (
                          <li
                            key={id}
                            className={cn(
                              "grid grid-cols-[1.5rem_minmax(7rem,2.2fr)_minmax(7rem,1.8fr)_minmax(8rem,2fr)_minmax(5rem,1.1fr)_minmax(6rem,1.1fr)] gap-x-2 items-center px-1.5 py-1",
                              b.di_muka && bisaBayar && "bg-green-50/60",
                              b.telat && bisaBayar && "bg-amber-50/60",
                              !bisaBayar && "text-muted bg-copper-50/30"
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={b.dipilih && bisaBayar}
                              disabled={!bisaBayar}
                              onChange={(e) => toggleBulan(id, e.target.checked)}
                              className="h-4 w-4 shrink-0"
                              aria-label={`Pilih ${formatBulanIndonesiaSingkat(b.bulan, b.tahun)}`}
                            />
                            <div className="leading-tight min-w-0">
                              <span className="text-[13px] font-medium tabular-nums whitespace-nowrap">
                                {formatBulanIndonesiaSingkat(b.bulan, b.tahun)}
                              </span>
                              {b.di_muka && bisaBayar && (
                                <span className="ml-0.5 text-[9px] text-green-800">muka</span>
                              )}
                              {b.telat && bisaBayar && (
                                <span className="ml-0.5 text-[9px] text-amber-900">telat</span>
                              )}
                            </div>
                            {bisaBayar ? (
                              <>
                                <span
                                  className="text-[14px] font-semibold text-muted tabular-nums text-right truncate"
                                  title="Sisa tagihan"
                                >
                                  {formatRupiah(b.sisa)}
                                </span>
                                <RupiahInput
                                  value={b.jumlahInput}
                                  onChange={(v) => setJumlahBulan(id, v)}
                                  disabled={!b.dipilih}
                                  showPrefix={false}
                                  className="h-7 text-xs w-full min-w-0 px-1 rounded-md"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  className="h-7 text-[11px] font-semibold px-1 min-w-0 justify-center"
                                  onClick={() => isiSisaBulan(id)}
                                  title={`Isi penuh ${formatRupiah(b.sisa)}`}
                                >
                                  Penuh
                                </Button>
                                {b.keringanan > 0 ? (
                                  <span className="inline-flex items-center justify-end gap-0">
                                    <span className="text-[12px] text-violet-900 tabular-nums truncate">
                                      {formatRupiah(b.keringanan)}
                                    </span>
                                    {canDeleteFinancial && b.keringanan_id && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        icon={Trash2}
                                        iconOnly
                                        title="Hapus keringanan"
                                        className="min-h-6 min-w-6"
                                        onClick={() => requestHapusKeringanan(b.keringanan_id!)}
                                      />
                                    )}
                                  </span>
                                ) : canKelola && !b.di_muka ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-7 text-[13px] font-semibold px-1 min-w-0 justify-end text-violet-900"
                                    onClick={() => bukaKeringanan(b)}
                                    title={`Keringanan sisa ${formatRupiah(b.sisa)}`}
                                  >
                                    Keringanan
                                  </Button>
                                ) : (
                                  <span />
                                )}
                              </>
                            ) : (
                              <>
                                <span />
                                <div className="col-span-3 flex justify-end min-w-0">
                                  <DudukanStatusBadge
                                    tagihan={b.tagihan}
                                    dibayar={b.dibayar}
                                    keringanan={b.keringanan}
                                  />
                                  {b.keringanan > 0 && canDeleteFinancial && b.keringanan_id && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      icon={Trash2}
                                      iconOnly
                                      title="Hapus keringanan"
                                      className="min-h-6 min-w-6 shrink-0"
                                      onClick={() => requestHapusKeringanan(b.keringanan_id!)}
                                    />
                                  )}
                                </div>
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            )}

            {/* Mobile: lanjut ke meta */}
            {isPhone && mobileBayarStep === "pilih" && jumlahDipilih > 0 && (
              <div className="shrink-0 pt-1">
                <Button
                  type="button"
                  className="h-11 text-sm w-full font-semibold"
                  onClick={() => setMobileBayarStep("meta")}
                >
                  Lanjut · {formatRupiah(totalBayar)} ({jumlahDipilih} bln)
                </Button>
              </div>
            )}

            {/* Meta + simpan — selalu di desktop; di phone hanya step meta */}
            {(!isPhone || mobileBayarStep === "meta") && (
              <div
                className={cn(
                  "space-y-1.5 border-t border-copper-200 pt-1.5 bg-card",
                  isPhone && mobileBayarStep === "meta"
                    ? "flex-1 flex flex-col justify-end min-h-0"
                    : "shrink-0"
                )}
              >
                {isPhone && (
                  <div className="flex items-start justify-between gap-2 pb-0.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-copper-950 leading-tight">
                        {jumlahDipilih} bulan · {formatRupiah(totalBayar)}
                      </p>
                      <p className="text-[11px] text-muted truncate leading-tight">
                        {bulanDipilih
                          .slice(0, 4)
                          .map((b) => formatBulanIndonesiaSingkat(b.bulan, b.tahun))
                          .join(", ")}
                        {jumlahDipilih > 4 ? ` +${jumlahDipilih - 4}` : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-9 text-xs shrink-0"
                      onClick={() => setMobileBayarStep("pilih")}
                    >
                      Ubah periode
                    </Button>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <div>
                    <Label>Tanggal</Label>
                    <DateInput value={tanggal} onChange={setTanggal} required />
                  </div>
                  <div>
                    <Label>Petugas</Label>
                    <Select
                      value={petugasId}
                      onChange={(e) => setPetugasId(e.target.value)}
                      required
                      disabled={petugasList.length === 0 || petugasLapangan}
                    >
                      {petugasOptions}
                    </Select>
                  </div>
                  <div>
                    <Label>Diterima di</Label>
                    <Select
                      value={akunKeuanganId}
                      onChange={(e) => setAkunKeuanganId(e.target.value)}
                      required
                      disabled={akunList.length === 0}
                    >
                      {akunOptions}
                    </Select>
                  </div>
                </div>
                {petugasList.length === 0 && detail && (
                  <p className="text-[11px] text-amber-800 leading-tight">
                    Belum ada petugas di banjar {detail.banjar_nama}.
                  </p>
                )}
                {akunList.length === 0 && (
                  <p className="text-[11px] text-amber-800 leading-tight">
                    Belum ada akun keuangan.
                  </p>
                )}
                <button
                  type="button"
                  className="text-[11px] text-copper-700 hover:text-copper-950 underline-offset-2 hover:underline"
                  onClick={() => setShowKeterangan((v) => !v)}
                >
                  {showKeterangan ? "Sembunyikan catatan" : "Catatan (opsional)"}
                </button>
                {showKeterangan && (
                  <Input
                    placeholder="Keterangan pembayaran"
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                  />
                )}
                {petugasLapangan ? (
                  <PetugasLapanganSetorNote />
                ) : (
                  <>
                    <SetorLangsungField checked={disetorLangsung} onChange={setDisetorLangsung} />
                    <CetakStrukField checked={cetakStruk} onChange={setCetakStruk} />
                  </>
                )}
                <Button
                  type="submit"
                  disabled={
                    loading || petugasList.length === 0 || akunList.length === 0 || totalBayar <= 0
                  }
                  className={cn("text-sm w-full font-semibold", isPhone ? "h-11" : "h-9")}
                >
                  {loading ? "Menyimpan…" : `Simpan (${formatRupiah(totalBayar)})`}
                </Button>
              </div>
            )}
          </form>
        )}

        {canEdit && !keringananMode && bulanDenganSisa.length === 0 && (
          <p
            className={cn(
              "text-sm leading-tight",
              bulanList.some((b) => b.lunas_keringanan)
                ? "text-violet-900"
                : "text-green-800"
            )}
          >
            {bulanList.some((b) => b.lunas_keringanan)
              ? "Semua kewajiban sudah lunas (sebagian via keringanan)."
              : "Semua kewajiban dudukan sudah lunas."}
          </p>
        )}
          </section>
  );
}
