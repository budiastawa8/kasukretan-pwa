import { formatBulanIndonesia, formatRupiah } from "../../lib/dudukan-hitung";
import { formatTanggalLahir } from "../../lib/utils";
import { Button } from "../ui/Button";
import { DateInput } from "../ui/DateInput";
import {
  Input,
  Label,
  Select,
} from "../ui/Input";
import { RupiahInput } from "../ui/RupiahInput";
import { StatusSetorBadge, ZoneHeading } from "../pembayaran/pembayaran-dialog-shared";
import { DUDUKAN_DIALOG_ZONE_RIWAYAT } from "./dudukan-compact";
import {
  Check,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import type { DudukanPembayaranModel } from "./useDudukanPembayaran";

/** Tab Riwayat dialog Pembayaran Dudukan (ubah/hapus pembayaran & keringanan). */
export function DudukanRiwayatTab({ m }: { m: DudukanPembayaranModel }) {
  const {
    riwayat,
    riwayatKeringanan,
    loading,
    editingId,
    editJumlah,
    setEditJumlah,
    editTanggal,
    setEditTanggal,
    editPetugasId,
    setEditPetugasId,
    editAkunKeuanganId,
    setEditAkunKeuanganId,
    editKeterangan,
    setEditKeterangan,
    editingKeringananId,
    editKerJumlah,
    setEditKerJumlah,
    editKerTanggal,
    setEditKerTanggal,
    editKerPetugasId,
    setEditKerPetugasId,
    editKerKeterangan,
    setEditKerKeterangan,
    canKelola,
    bisaHapus,
    petugasOptions,
    akunOptions,
    mulaiEditKeringanan,
    batalEditKeringanan,
    handleSimpanEditKeringanan,
    requestHapusKeringanan,
    mulaiEdit,
    batalEdit,
    handleSimpanEdit,
    requestHapus,
    canEdit,
    canDeleteFinancial,
  } = m;
  return (
          <section className={DUDUKAN_DIALOG_ZONE_RIWAYAT} aria-label="Riwayat">
            <ZoneHeading
              title="Riwayat"
              hint="Data tercatat — ubah atau hapus di sini, bukan menambah uang masuk baru."
              tone="riwayat"
            />
          <div className="max-h-[min(50vh,280px)] overflow-y-auto space-y-1 pr-0.5">
            <div>
              <p className="text-sm font-semibold text-violet-950 mb-px leading-tight">
                Keringanan ({riwayatKeringanan.length})
              </p>
              {riwayatKeringanan.length === 0 ? (
                <p className="text-muted text-sm leading-tight">Belum ada keringanan.</p>
              ) : (
                <ul className="divide-y divide-copper-100">
                  {riwayatKeringanan.map((k) =>
                    editingKeringananId === k.id ? (
                      <li
                        key={k.id}
                        className="p-1 rounded border border-violet-200 bg-violet-50/60 space-y-1"
                      >
                        <p className="text-xs text-muted leading-tight">
                          {formatBulanIndonesia(k.bulan, k.tahun)}
                        </p>
                        <form
                          onSubmit={(e) => handleSimpanEditKeringanan(e, k)}
                          className="space-y-1"
                        >
                          <div className="grid gap-1 sm:grid-cols-2">
                            <div>
                              <Label>Jumlah</Label>
                              <RupiahInput value={editKerJumlah} onChange={setEditKerJumlah} required />
                            </div>
                            <div>
                              <Label>Tanggal</Label>
                              <DateInput
                                value={editKerTanggal}
                                onChange={setEditKerTanggal}
                                required
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <Label>Petugas</Label>
                              <Select
                                value={editKerPetugasId}
                                onChange={(e) => setEditKerPetugasId(e.target.value)}
                                required
                              >
                                {petugasOptions}
                              </Select>
                            </div>
                          </div>
                          <Input
                            placeholder="Alasan keringanan"
                            value={editKerKeterangan}
                            onChange={(e) => setEditKerKeterangan(e.target.value)}
                            required
                          />
                          <div className="flex gap-1">
                            <Button
                              type="submit"
                              icon={Check}
                              className="h-8 text-sm flex-1"
                              disabled={loading}
                            >
                              Simpan
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              icon={X}
                              className="h-8 text-sm"
                              onClick={batalEditKeringanan}
                              disabled={loading}
                            >
                              Batal
                            </Button>
                          </div>
                        </form>
                      </li>
                    ) : (
                      <li
                        key={k.id}
                        className="flex items-start justify-between gap-1 py-px text-sm leading-tight"
                      >
                        <span className="min-w-0 leading-tight">
                          <span className="text-muted">
                            {formatBulanIndonesia(k.bulan, k.tahun)}
                            <span className="mx-0.5">·</span>
                          </span>
                          <span className="font-medium tabular-nums text-violet-900">
                            {formatRupiah(Number(k.jumlah))}
                          </span>
                          <span className="text-muted mx-0.5">·</span>
                          {formatTanggalLahir(k.tanggal)}
                          {k.keterangan ? (
                            <span className="text-muted block truncate">{k.keterangan}</span>
                          ) : null}
                        </span>
                        {canKelola && (
                          <span className="flex shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              icon={Pencil}
                              iconOnly
                              title="Ubah"
                              className="min-h-8 min-w-8"
                              onClick={() => mulaiEditKeringanan(k)}
                            />
                            {canDeleteFinancial && (
                            <Button
                              type="button"
                              variant="ghost"
                              icon={Trash2}
                              iconOnly
                              title="Hapus"
                              className="min-h-8 min-w-8"
                              onClick={() => requestHapusKeringanan(k.id)}
                            />
                            )}
                          </span>
                        )}
                      </li>
                    )
                  )}
                </ul>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-copper-900 mb-px leading-tight">
                Pembayaran ({riwayat.length})
              </p>
              {riwayat.length === 0 ? (
                <p className="text-muted text-sm leading-tight">Belum ada pembayaran.</p>
              ) : (
                <ul className="divide-y divide-copper-100">
                  {riwayat.map((p) =>
                    editingId === p.id ? (
                      <li
                        key={p.id}
                        className="p-1 rounded border border-copper-200 bg-copper-50/80 space-y-1"
                      >
                        <p className="text-xs text-muted leading-tight">
                          {formatBulanIndonesia(p.bulan, p.tahun)}
                        </p>
                        <form onSubmit={(e) => handleSimpanEdit(e, p)} className="space-y-1">
                          <div className="grid gap-1 sm:grid-cols-2">
                            <div>
                              <Label>Jumlah</Label>
                              <RupiahInput value={editJumlah} onChange={setEditJumlah} required />
                            </div>
                            <div>
                              <Label>Tanggal</Label>
                              <DateInput value={editTanggal} onChange={setEditTanggal} required />
                            </div>
                            <div>
                              <Label>Petugas</Label>
                              <Select
                                value={editPetugasId}
                                onChange={(e) => setEditPetugasId(e.target.value)}
                                required
                              >
                                {petugasOptions}
                              </Select>
                            </div>
                            <div>
                              <Label>Diterima di</Label>
                              <Select
                                value={editAkunKeuanganId}
                                onChange={(e) => setEditAkunKeuanganId(e.target.value)}
                                required
                              >
                                {akunOptions}
                              </Select>
                            </div>
                          </div>
                          <Input
                            placeholder="Keterangan"
                            value={editKeterangan}
                            onChange={(e) => setEditKeterangan(e.target.value)}
                          />
                          <div className="flex gap-1">
                            <Button
                              type="submit"
                              icon={Check}
                              className="h-8 text-sm flex-1"
                              disabled={loading}
                            >
                              Simpan
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              icon={X}
                              className="h-8 text-sm"
                              onClick={batalEdit}
                              disabled={loading}
                            >
                              Batal
                            </Button>
                          </div>
                        </form>
                      </li>
                    ) : (
                      <li
                        key={p.id}
                        className="flex items-start justify-between gap-1 py-px text-sm leading-tight"
                      >
                        <span className="min-w-0 leading-tight">
                          <span className="text-muted">
                            {formatBulanIndonesia(p.bulan, p.tahun)}
                            <span className="mx-0.5">·</span>
                          </span>
                          <span className="font-medium tabular-nums">
                            {formatRupiah(Number(p.jumlah))}
                          </span>
                          <span className="text-muted mx-0.5">·</span>
                          {formatTanggalLahir(p.tanggal)}
                          {p.akun_keuangan_nama ? (
                            <span className="text-muted"> · {p.akun_keuangan_nama}</span>
                          ) : null}
                          <StatusSetorBadge tanggalSetor={p.tanggal_setor} setoranId={p.setoran_id} />
                          {p.keterangan ? (
                            <span className="text-muted block truncate">{p.keterangan}</span>
                          ) : null}
                        </span>
                        {canEdit && !p.setoran_id && (
                          <span className="flex shrink-0">
                            {canKelola && (
                            <Button
                              type="button"
                              variant="ghost"
                              icon={Pencil}
                              iconOnly
                              title="Ubah"
                              className="min-h-8 min-w-8"
                              onClick={() => mulaiEdit(p)}
                            />
                            )}
                            {bisaHapus(p) && (
                            <Button
                              type="button"
                              variant="ghost"
                              icon={Trash2}
                              iconOnly
                              title="Hapus"
                              className="min-h-8 min-w-8"
                              onClick={() => requestHapus(p)}
                            />
                            )}
                          </span>
                        )}
                      </li>
                    )
                  )}
                </ul>
              )}
            </div>
          </div>
          </section>
  );
}
