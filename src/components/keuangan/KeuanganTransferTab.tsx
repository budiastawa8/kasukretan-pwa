import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Pencil, Plus, Trash2 } from "lucide-react";
import { normalizeTanggalIsoForInput } from "../../lib/date-iso";
import { formatRupiah } from "../../lib/dudukan-hitung";
import { isAkunKelompokRow, resolveAkunDisplayNama } from "../../lib/services/akun-keuangan";
import { getSaldoAkun } from "../../lib/services/buku-kas";
import {
  createTransaksiTransfer,
  deleteTransaksiTransfer,
  getTransaksiTransfer,
  listTransaksiTransfer,
  updateTransaksiTransfer,
} from "../../lib/services/transfer-akun";
import type { AkunKeuanganRow, TransaksiTransferRow } from "../../lib/types";
import { cn, formatTanggalLahir, today } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { DateInput } from "../ui/DateInput";
import { Input, Label, Select } from "../ui/Input";
import { RupiahInput } from "../ui/RupiahInput";
import {
  LIST_CARD,
  LIST_CARD_PHONE,
  LIST_HEAD_ROW,
  LIST_TABLE,
  LIST_TABLE_ELEMENT,
} from "../ui/list-compact";
import { matchesNeedle, PHONE_ROW_CARD, type KeuanganTabDeps } from "./keuangan-shared";
import { WARNA_TAB } from "./keuangan-warna";

/**
 * State & aksi tab Transfer. Dipanggil di KeuanganPage (bukan di dalam tab) agar isian
 * form tetap ada saat pengguna berpindah tab.
 * `saldoDeps`: nilai yang bila berubah memicu muat ulang saldo akun asal.
 */
export function useTransferTab(deps: KeuanganTabDeps, saldoDeps: readonly [unknown, unknown]) {
  const { akun, akunTransaksional, canEdit, userId, setError, refreshSaldo, filter, onSaved } = deps;
  const filterKey = `${filter.akunIds?.join(",") ?? "*"}|${filter.dari ?? ""}|${filter.sampai ?? ""}`;
  const [riwayatTransfer, setRiwayatTransfer] = useState<TransaksiTransferRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [trfQ, setTrfQ] = useState("");
  const [trfTanggal, setTrfTanggal] = useState(today());
  const [trfAsalId, setTrfAsalId] = useState("");
  const [trfTujuanId, setTrfTujuanId] = useState("");
  const [trfJumlah, setTrfJumlah] = useState<number | "">("");
  const [trfKet, setTrfKet] = useState("");
  const [trfSaldoAsal, setTrfSaldoAsal] = useState<number | null>(null);
  const [trfBusy, setTrfBusy] = useState(false);
  const [editingTransferId, setEditingTransferId] = useState<string | null>(null);
  const [editTransferLoading, setEditTransferLoading] = useState(false);
  const [deleteTransferId, setDeleteTransferId] = useState<string | null>(null);
  const [deleteTransferBusy, setDeleteTransferBusy] = useState(false);

  // Akun asal/tujuan bawaan setelah daftar akun dimuat.
  useEffect(() => {
    const first = akunTransaksional[0];
    if (!first) return;
    const second = akunTransaksional.find((x) => x.id !== first.id);
    setTrfAsalId((prev) => prev || first.id);
    setTrfTujuanId((prev) => prev || (second ?? first).id);
  }, [akunTransaksional]);

  const loadSeq = useRef(0);
  const loadTransfer = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const terfilter = Boolean(filter.akunIds || filter.dari || filter.sampai);
      const rows = await listTransaksiTransfer({
        akunKeuanganIds: filter.akunIds,
        dari: filter.dari,
        sampai: filter.sampai,
        limit: terfilter ? undefined : 50,
      });
      if (seq !== loadSeq.current) return;
      setRiwayatTransfer(rows);
    } catch (e) {
      setError(String(e));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setError, filterKey]);

  const [saldoDep1, saldoDep2] = saldoDeps;
  useEffect(() => {
    if (!trfAsalId) {
      setTrfSaldoAsal(null);
      return;
    }
    void getSaldoAkun(trfAsalId)
      .then(setTrfSaldoAsal)
      .catch(() => setTrfSaldoAsal(null));
  }, [trfAsalId, riwayatTransfer, saldoDep1, saldoDep2]);

  const transferGroups = useMemo(() => {
    const kelompok = akun.filter((a) => isAkunKelompokRow(a));
    const groups: { label: string; items: typeof akunTransaksional }[] = [];
    for (const k of kelompok) {
      const items = akunTransaksional.filter((s) => s.parent_akun_id === k.id);
      if (items.length > 0) groups.push({ label: k.nama, items });
    }
    const standalone = akunTransaksional.filter((s) => !s.parent_akun_id);
    if (standalone.length > 0) groups.push({ label: "Akun mandiri", items: standalone });
    return groups;
  }, [akun, akunTransaksional]);

  const kelompokDenganMutasi = useMemo(
    () =>
      akun.filter(
        (a) =>
          isAkunKelompokRow(a) &&
          (a.jenis === "kas_dudukan" || a.jenis === "kas_paturunan") &&
          akunTransaksional.filter((s) => s.parent_akun_id === a.id).length >= 2
      ),
    [akun, akunTransaksional]
  );

  function mulaiMutasiKelompok(kelompok: AkunKeuanganRow) {
    const subs = akunTransaksional.filter((s) => s.parent_akun_id === kelompok.id);
    const tunai = subs.find((s) => s.jenis === kelompok.jenis) ?? subs[0];
    const tujuan = subs.find((s) => s.id !== tunai?.id);
    if (!tunai || !tujuan) return;
    setTrfAsalId(tunai.id);
    setTrfTujuanId(tujuan.id);
    setTrfKet(`Mutasi internal ${kelompok.nama}`);
    setEditingTransferId(null);
  }

  const filteredRiwayatTransfer = useMemo(() => {
    const needle = trfQ.trim().toLowerCase();
    if (!needle) return riwayatTransfer;
    return riwayatTransfer.filter(
      (r) =>
        matchesNeedle(r.keterangan, needle) ||
        matchesNeedle(r.akun_asal_nama, needle) ||
        matchesNeedle(r.akun_tujuan_nama, needle)
    );
  }, [riwayatTransfer, trfQ]);

  function resetFormTransfer() {
    setEditingTransferId(null);
    setTrfTanggal(today());
    setTrfKet("");
    setTrfJumlah("");
    setError("");
    const trans = akun.filter((x) => !isAkunKelompokRow(x));
    if (trans[0]) setTrfAsalId(trans[0].id);
    if (trans[1]) setTrfTujuanId(trans[1].id);
    else if (trans[0]) setTrfTujuanId(trans[0].id);
  }

  function bukaFormBaru() {
    if (!canEdit) return;
    resetFormTransfer();
    setFormOpen(true);
  }

  function tutupForm() {
    resetFormTransfer();
    setFormOpen(false);
  }

  async function mulaiEditTransfer(id: string) {
    if (!canEdit) return;
    setEditTransferLoading(true);
    setError("");
    try {
      const row = await getTransaksiTransfer(id);
      if (!row) throw new Error("Transaksi tidak ditemukan");
      setEditingTransferId(id);
      setFormOpen(true);
      setTrfTanggal(normalizeTanggalIsoForInput(row.tanggal));
      setTrfAsalId(row.akun_asal_id);
      setTrfTujuanId(row.akun_tujuan_id);
      setTrfJumlah(row.jumlah);
      setTrfKet(row.keterangan ?? "");
    } catch (err) {
      setError(String(err));
    } finally {
      setEditTransferLoading(false);
    }
  }

  async function simpanTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !userId) return;
    setTrfBusy(true);
    setError("");
    try {
      const payload = {
        akunAsalId: trfAsalId,
        akunTujuanId: trfTujuanId,
        tanggal: trfTanggal,
        jumlah: Number(trfJumlah),
        keterangan: trfKet || undefined,
      };
      if (editingTransferId) {
        await updateTransaksiTransfer(editingTransferId, payload);
      } else {
        await createTransaksiTransfer({ ...payload, createdBy: userId });
      }
      const wasEdit = Boolean(editingTransferId);
      resetFormTransfer();
      setFormOpen(false);
      await Promise.all([loadTransfer(), refreshSaldo()]);
      onSaved(wasEdit ? "Perubahan transfer berhasil disimpan." : "Transfer berhasil disimpan.");
    } catch (err) {
      setError(String(err));
    } finally {
      setTrfBusy(false);
    }
  }

  async function confirmHapusTransfer() {
    if (!deleteTransferId) return;
    setDeleteTransferBusy(true);
    try {
      await deleteTransaksiTransfer(deleteTransferId);
      if (editingTransferId === deleteTransferId) resetFormTransfer();
      setDeleteTransferId(null);
      await Promise.all([loadTransfer(), refreshSaldo()]);
    } catch (err) {
      setError(String(err));
    } finally {
      setDeleteTransferBusy(false);
    }
  }

  return {
    loading,
    formOpen,
    bukaFormBaru,
    tutupForm,
    loadTransfer,
    trfQ,
    setTrfQ,
    trfTanggal,
    setTrfTanggal,
    trfAsalId,
    setTrfAsalId,
    trfTujuanId,
    setTrfTujuanId,
    trfJumlah,
    setTrfJumlah,
    trfKet,
    setTrfKet,
    trfSaldoAsal,
    trfBusy,
    editingTransferId,
    editTransferLoading,
    deleteTransferId,
    setDeleteTransferId,
    deleteTransferBusy,
    transferGroups,
    kelompokDenganMutasi,
    mulaiMutasiKelompok,
    filteredRiwayatTransfer,
    resetFormTransfer,
    mulaiEditTransfer,
    simpanTransfer,
    confirmHapusTransfer,
  };
}

export type TransferTabModel = ReturnType<typeof useTransferTab>;

export function KeuanganTransferTab({
  model,
  akun,
  canEdit,
  isPhone,
}: {
  model: TransferTabModel;
  akun: AkunKeuanganRow[];
  canEdit: boolean;
  isPhone: boolean;
}) {
  const {
    loading,
    trfQ,
    setTrfQ,
    trfTanggal,
    setTrfTanggal,
    trfAsalId,
    setTrfAsalId,
    trfTujuanId,
    setTrfTujuanId,
    trfJumlah,
    setTrfJumlah,
    trfKet,
    setTrfKet,
    trfSaldoAsal,
    trfBusy,
    editingTransferId,
    editTransferLoading,
    setDeleteTransferId,
    transferGroups,
    kelompokDenganMutasi,
    mulaiMutasiKelompok,
    filteredRiwayatTransfer,
    mulaiEditTransfer,
    simpanTransfer,
    formOpen,
    bukaFormBaru,
    tutupForm,
  } = model;

  function renderTransferOptions(excludeId?: string) {
    return transferGroups.map((g) => (
      <optgroup key={g.label} label={g.label}>
        {g.items.map((a) => (
          <option key={a.id} value={a.id} disabled={excludeId != null && a.id === excludeId}>
            {resolveAkunDisplayNama(a, akun)}
          </option>
        ))}
      </optgroup>
    ));
  }

  return (
    <>
      {canEdit ? (
        <>
        <div className="flex justify-end">
          <Button type="button" icon={Plus} onClick={bukaFormBaru} className="h-9 text-xs">
            Buat transfer
          </Button>
        </div>
        <Modal
          open={formOpen}
          title={editingTransferId ? "Ubah transfer" : "Transfer antar akun"}
          onClose={tutupForm}
          canClose={!trfBusy}
          className="max-w-3xl"
        >
          {editingTransferId && (
            <p className="text-xs text-copper-800 bg-copper-50 border border-copper-200 rounded px-2 py-1 mb-2">
              Mengubah transfer {formatTanggalLahir(trfTanggal)} —{" "}
              <button
                type="button"
                className="text-copper-900 underline hover:no-underline"
                onClick={tutupForm}
              >
                Batal ubah
              </button>
            </p>
          )}
          <form onSubmit={simpanTransfer} className="space-y-3">
            {kelompokDenganMutasi.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <span className="text-[11px] text-muted self-center">Mutasi internal:</span>
                {kelompokDenganMutasi.map((k) => (
                  <Button
                    key={k.id}
                    type="button"
                    variant="secondary"
                    className="h-7 text-[11px]"
                    icon={ArrowLeftRight}
                    onClick={() => mulaiMutasiKelompok(k)}
                  >
                    {k.nama}
                  </Button>
                ))}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label className="text-[11px]">Tanggal</Label>
                <DateInput value={trfTanggal} onChange={setTrfTanggal} required />
              </div>
              <div>
                <Label className="text-[11px]">Dari akun (asal)</Label>
                <Select value={trfAsalId} onChange={(e) => setTrfAsalId(e.target.value)} required>
                  {renderTransferOptions()}
                </Select>
                {trfSaldoAsal != null && (
                  <p className="text-[10px] text-muted mt-1">
                    Saldo tersedia: <strong>{formatRupiah(trfSaldoAsal)}</strong>
                  </p>
                )}
              </div>
              <div>
                <Label className="text-[11px]">Ke akun (tujuan)</Label>
                <Select value={trfTujuanId} onChange={(e) => setTrfTujuanId(e.target.value)} required>
                  {renderTransferOptions(trfAsalId)}
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Jumlah</Label>
                <RupiahInput value={trfJumlah} onChange={setTrfJumlah} required />
              </div>
            </div>
            <div>
              <Label className="text-[11px]">Keterangan</Label>
              <Input
                value={trfKet}
                onChange={(e) => setTrfKet(e.target.value)}
                placeholder="Opsional — mis. setor ke bank"
              />
            </div>
            <div className="flex items-center justify-between border-t border-copper-100 pt-2 gap-2">
              <span className="text-xs text-muted inline-flex items-center gap-1">
                <ArrowLeftRight size={14} />
                Dana dipindahkan antar akun tanpa mengubah total keuangan desa.
              </span>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-8 text-xs"
                  onClick={tutupForm}
                  disabled={trfBusy}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={trfBusy || !trfJumlah || Number(trfJumlah) <= 0 || trfAsalId === trfTujuanId}
                  className="h-8 text-xs"
                >
                  {trfBusy ? "Menyimpan…" : editingTransferId ? "Simpan perubahan" : "Simpan transfer"}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
        </>
      ) : (
        <p className="text-sm text-muted">Hanya admin yang dapat mencatat transfer antar akun.</p>
      )}

      <Card title="Riwayat transfer" className={cn(WARNA_TAB["transfer"].cardAccent, "mt-4", LIST_CARD, isPhone && LIST_CARD_PHONE, LIST_TABLE)}>
        <div className="mb-3 max-w-sm">
          <Label className="text-[11px]">Cari transaksi</Label>
          <Input
            className="text-sm h-9"
            placeholder="Keterangan / akun…"
            value={trfQ}
            onChange={(e) => setTrfQ(e.target.value)}
          />
        </div>
        {isPhone ? (
          <ul className="space-y-2">
            {filteredRiwayatTransfer.length === 0 ? (
              <li className="py-6 text-center text-xs text-muted">
                {loading
                  ? "Memuat…"
                  : trfQ.trim()
                    ? "Tidak ada transfer yang cocok dengan pencarian."
                    : "Belum ada transfer."}
              </li>
            ) : (
              filteredRiwayatTransfer.map((r) => (
                <li key={r.id} className={PHONE_ROW_CARD}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] text-muted">{formatTanggalLahir(r.tanggal)}</p>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-copper-950">
                      {formatRupiah(r.jumlah)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-copper-900">
                    <span className="font-medium">{r.akun_asal_nama}</span>
                    <span className="text-muted"> → </span>
                    <span className="font-medium">{r.akun_tujuan_nama}</span>
                  </p>
                  {r.keterangan && <p className="mt-1 text-[11px] text-muted leading-snug">{r.keterangan}</p>}
                  {canEdit && (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-copper-100 pt-2">
                      <Button
                        type="button"
                        variant="secondary"
                        icon={Pencil}
                        className="h-10 justify-center text-xs"
                        disabled={editTransferLoading}
                        onClick={() => void mulaiEditTransfer(r.id)}
                      >
                        Ubah
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        icon={Trash2}
                        className="h-10 justify-center text-xs"
                        onClick={() => setDeleteTransferId(r.id)}
                      >
                        Hapus
                      </Button>
                    </div>
                  )}
                </li>
              ))
            )}
          </ul>
        ) : (
          <div className="overflow-x-auto app-scroll-x">
            <table className={LIST_TABLE_ELEMENT}>
              <thead>
                <tr className={LIST_HEAD_ROW}>
                  <th>Tanggal</th>
                  <th>Dari</th>
                  <th>Ke</th>
                  <th className="pr-3 text-right">Jumlah</th>
                  <th className="pr-3">Keterangan</th>
                  {canEdit && <th />}
                </tr>
              </thead>
              <tbody>
                {filteredRiwayatTransfer.length === 0 && (
                  <tr>
                    <td colSpan={canEdit ? 6 : 5} className="py-4 text-center text-muted text-xs">
                      {loading
                        ? "Memuat…"
                        : trfQ.trim()
                          ? "Tidak ada transfer yang cocok dengan pencarian."
                          : "Belum ada transfer."}
                    </td>
                  </tr>
                )}
                {filteredRiwayatTransfer.map((r) => (
                  <tr key={r.id} className="border-b border-copper-100">
                    <td className="pr-3 py-1 whitespace-nowrap">{formatTanggalLahir(r.tanggal)}</td>
                    <td className="pr-3">{r.akun_asal_nama}</td>
                    <td className="pr-3">{r.akun_tujuan_nama}</td>
                    <td className="pr-3 text-right tabular-nums font-medium">{formatRupiah(r.jumlah)}</td>
                    <td className="pr-3 text-muted text-xs truncate max-w-xs">{r.keterangan ?? "—"}</td>
                    {canEdit && (
                      <td>
                        <span className="inline-flex">
                          <Button
                            type="button"
                            variant="ghost"
                            icon={Pencil}
                            iconOnly
                            title="Ubah"
                            disabled={editTransferLoading}
                            onClick={() => void mulaiEditTransfer(r.id)}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            icon={Trash2}
                            iconOnly
                            title="Hapus"
                            onClick={() => setDeleteTransferId(r.id)}
                          />
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

/** Dialog konfirmasi hapus transfer (dirender di luar tab, seperti sebelumnya). */
export function KeuanganTransferHapusDialog({ model }: { model: TransferTabModel }) {
  const { deleteTransferId, deleteTransferBusy, setDeleteTransferId, confirmHapusTransfer } = model;
  return (
    <ConfirmDialog
      open={deleteTransferId != null}
      title="Hapus transfer?"
      message="Transfer akan dihapus dan saldo kedua akun dikembalikan seperti semula."
      confirmLabel="Ya, hapus"
      busy={deleteTransferBusy}
      onConfirm={() => void confirmHapusTransfer()}
      onCancel={() => {
        if (!deleteTransferBusy) setDeleteTransferId(null);
      }}
    />
  );
}
