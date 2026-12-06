import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { normalizeTanggalIsoForInput } from "../../lib/date-iso";
import { formatRupiah } from "../../lib/dudukan-hitung";
import { resolveAkunDisplayNama } from "../../lib/services/akun-keuangan";
import {
  createTransaksiPemasukan,
  deleteTransaksiPemasukan,
  getTransaksiPemasukan,
  listTransaksiPemasukan,
  updateTransaksiPemasukan,
  type PemasukanPosInput,
} from "../../lib/services/pemasukan";
import type { AkunKeuanganRow, PosPemasukanRow, TransaksiPemasukanRow } from "../../lib/types";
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
import {
  matchesNeedle,
  PHONE_ROW_CARD,
  POS_ROW_JUMLAH_CLASS,
  POS_ROW_POS_CLASS,
  type KeuanganTabDeps,
} from "./keuangan-shared";
import { WARNA_TAB } from "./keuangan-warna";

type PosMasukBaris = PemasukanPosInput & { key: string };

function emptyPosMasukBaris(): PosMasukBaris {
  return { key: crypto.randomUUID(), posPemasukanId: "", jumlah: 0, keterangan: "" };
}

/** State & aksi tab Pemasukan (dipanggil di KeuanganPage agar isian form bertahan antar tab). */
export function usePemasukanTab(deps: KeuanganTabDeps) {
  const { akunTransaksional, canEdit, userId, setError, refreshSaldo, filter, onSaved } = deps;
  const filterKey = `${filter.akunIds?.join(",") ?? "*"}|${filter.dari ?? ""}|${filter.sampai ?? ""}`;
  const [riwayatMasuk, setRiwayatMasuk] = useState<TransaksiPemasukanRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [pmQ, setPmQ] = useState("");
  const [pmTanggal, setPmTanggal] = useState(today());
  const [pmAkunId, setPmAkunId] = useState("");
  const [pmKet, setPmKet] = useState("");
  const [pmBaris, setPmBaris] = useState<PosMasukBaris[]>([emptyPosMasukBaris()]);
  const [pmBusy, setPmBusy] = useState(false);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editPmLoading, setEditPmLoading] = useState(false);
  const [deletePmId, setDeletePmId] = useState<string | null>(null);
  const [deletePmBusy, setDeletePmBusy] = useState(false);

  // Akun bawaan setelah daftar akun dimuat.
  useEffect(() => {
    const first = akunTransaksional[0];
    if (first) setPmAkunId((prev) => prev || first.id);
  }, [akunTransaksional]);

  const loadSeq = useRef(0);
  const loadPemasukan = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const terfilter = Boolean(filter.akunIds || filter.dari || filter.sampai);
      const rows = await listTransaksiPemasukan({
        akunKeuanganIds: filter.akunIds,
        dari: filter.dari,
        sampai: filter.sampai,
        limit: terfilter ? undefined : 50,
      });
      if (seq !== loadSeq.current) return;
      setRiwayatMasuk(rows);
    } catch (e) {
      setError(String(e));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setError, filterKey]);

  const filteredRiwayatMasuk = useMemo(() => {
    const needle = pmQ.trim().toLowerCase();
    if (!needle) return riwayatMasuk;
    return riwayatMasuk.filter(
      (r) =>
        matchesNeedle(r.keterangan, needle) ||
        matchesNeedle(r.pos_keterangan, needle) ||
        matchesNeedle(r.akun_keuangan_nama, needle)
    );
  }, [riwayatMasuk, pmQ]);

  const totalPm = pmBaris.reduce((s, b) => s + (Number(b.jumlah) > 0 ? Math.round(Number(b.jumlah)) : 0), 0);

  function resetFormPemasukan() {
    setEditingPmId(null);
    setPmTanggal(today());
    setPmKet("");
    setPmBaris([emptyPosMasukBaris()]);
    setError("");
    const first = akunTransaksional[0];
    if (first) setPmAkunId(first.id);
  }

  function bukaFormBaru() {
    if (!canEdit) return;
    resetFormPemasukan();
    setFormOpen(true);
  }

  function tutupForm() {
    resetFormPemasukan();
    setFormOpen(false);
  }

  async function mulaiEditPemasukan(id: string) {
    if (!canEdit) return;
    setEditPmLoading(true);
    setError("");
    try {
      const row = await getTransaksiPemasukan(id);
      if (!row) throw new Error("Transaksi tidak ditemukan");
      setEditingPmId(id);
      setFormOpen(true);
      setPmTanggal(normalizeTanggalIsoForInput(row.tanggal));
      setPmAkunId(row.akun_keuangan_id);
      setPmKet(row.keterangan ?? "");
      setPmBaris(
        row.pos?.length
          ? row.pos.map((p) => ({
              key: crypto.randomUUID(),
              posPemasukanId: p.pos_pemasukan_id,
              jumlah: Math.round(Number(p.jumlah) || 0),
              keterangan: p.keterangan ?? "",
            }))
          : [emptyPosMasukBaris()]
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setEditPmLoading(false);
    }
  }

  async function simpanPemasukan(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !userId) return;
    setPmBusy(true);
    setError("");
    const pos = pmBaris.map((b) => ({
      posPemasukanId: b.posPemasukanId,
      jumlah: Number(b.jumlah),
      keterangan: b.keterangan || undefined,
    }));
    try {
      if (editingPmId) {
        await updateTransaksiPemasukan(editingPmId, {
          akunKeuanganId: pmAkunId,
          tanggal: pmTanggal,
          keterangan: pmKet || undefined,
          pos,
        });
      } else {
        await createTransaksiPemasukan({
          akunKeuanganId: pmAkunId,
          tanggal: pmTanggal,
          keterangan: pmKet || undefined,
          createdBy: userId,
          pos,
        });
      }
      const wasEdit = Boolean(editingPmId);
      resetFormPemasukan();
      setFormOpen(false);
      await Promise.all([loadPemasukan(), refreshSaldo()]);
      onSaved(wasEdit ? "Perubahan pemasukan berhasil disimpan." : "Pemasukan berhasil disimpan.");
    } catch (err) {
      setError(String(err));
    } finally {
      setPmBusy(false);
    }
  }

  async function confirmHapusPemasukan() {
    if (!deletePmId) return;
    setDeletePmBusy(true);
    try {
      await deleteTransaksiPemasukan(deletePmId);
      if (editingPmId === deletePmId) resetFormPemasukan();
      setDeletePmId(null);
      await Promise.all([loadPemasukan(), refreshSaldo()]);
    } catch (err) {
      setError(String(err));
    } finally {
      setDeletePmBusy(false);
    }
  }

  return {
    loading,
    formOpen,
    bukaFormBaru,
    tutupForm,
    loadPemasukan,
    pmQ,
    setPmQ,
    pmTanggal,
    setPmTanggal,
    pmAkunId,
    setPmAkunId,
    pmKet,
    setPmKet,
    pmBaris,
    setPmBaris,
    pmBusy,
    editingPmId,
    editPmLoading,
    deletePmId,
    setDeletePmId,
    deletePmBusy,
    filteredRiwayatMasuk,
    totalPm,
    resetFormPemasukan,
    mulaiEditPemasukan,
    simpanPemasukan,
    confirmHapusPemasukan,
  };
}

export type PemasukanTabModel = ReturnType<typeof usePemasukanTab>;

export function KeuanganPemasukanTab({
  model,
  akun,
  akunTransaksional,
  posPemasukan,
  canEdit,
  isPhone,
}: {
  model: PemasukanTabModel;
  akun: AkunKeuanganRow[];
  akunTransaksional: AkunKeuanganRow[];
  posPemasukan: PosPemasukanRow[];
  canEdit: boolean;
  isPhone: boolean;
}) {
  const {
    loading,
    pmQ,
    setPmQ,
    pmTanggal,
    setPmTanggal,
    pmAkunId,
    setPmAkunId,
    pmKet,
    setPmKet,
    pmBaris,
    setPmBaris,
    pmBusy,
    editingPmId,
    editPmLoading,
    setDeletePmId,
    filteredRiwayatMasuk,
    totalPm,
    mulaiEditPemasukan,
    simpanPemasukan,
    formOpen,
    bukaFormBaru,
    tutupForm,
  } = model;

  return (
    <>
      {canEdit ? (
        <>
        <div className="flex justify-end">
          <Button type="button" icon={Plus} onClick={bukaFormBaru} className="h-9 text-xs">
            Catat pemasukan
          </Button>
        </div>
        <Modal
          open={formOpen}
          title={editingPmId ? "Ubah pemasukan" : "Catat pemasukan"}
          onClose={tutupForm}
          canClose={!pmBusy}
          className="max-w-3xl"
        >
          {editingPmId && (
            <p className="text-xs text-copper-800 bg-copper-50 border border-copper-200 rounded px-2 py-1 mb-2">
              Mengubah transaksi {formatTanggalLahir(pmTanggal)} —{" "}
              <button
                type="button"
                className="text-copper-900 underline hover:no-underline"
                onClick={tutupForm}
              >
                Batal ubah
              </button>
            </p>
          )}
          <form onSubmit={simpanPemasukan} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,1.6fr)]">
              <div className="min-w-0">
                <Label className="text-[11px]">Tanggal</Label>
                <DateInput value={pmTanggal} onChange={setPmTanggal} required />
              </div>
              <div className="min-w-0">
                <Label className="text-[11px]">Masuk ke akun</Label>
                <Select value={pmAkunId} onChange={(e) => setPmAkunId(e.target.value)} required>
                  {akunTransaksional.map((a) => (
                    <option key={a.id} value={a.id}>
                      {resolveAkunDisplayNama(a, akun)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="min-w-0">
                <Label className="text-[11px]">Keterangan</Label>
                <Input
                  value={pmKet}
                  onChange={(e) => setPmKet(e.target.value)}
                  placeholder="Mis. Donasi dari lembaga X"
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-copper-900">Pos pemasukan</p>
              {pmBaris.map((b, i) => (
                <div key={b.key} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                  <div className={POS_ROW_POS_CLASS}>
                    <Label className="text-[10px]">Pos</Label>
                    <Select
                      value={b.posPemasukanId}
                      onChange={(e) => {
                        const next = [...pmBaris];
                        next[i] = { ...b, posPemasukanId: e.target.value };
                        setPmBaris(next);
                      }}
                      required
                    >
                      <option value="">Pilih pos</option>
                      {posPemasukan.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className={POS_ROW_JUMLAH_CLASS}>
                    <Label className="text-[10px]">Jumlah</Label>
                    <RupiahInput
                      className="h-8 text-sm"
                      value={b.jumlah || ""}
                      onChange={(v) => {
                        const next = [...pmBaris];
                        next[i] = { ...b, jumlah: v === "" ? 0 : v };
                        setPmBaris(next);
                      }}
                      required
                    />
                  </div>
                  <div className="flex-1 min-w-[8rem]">
                    <Label className="text-[10px]">Ket. baris</Label>
                    <Input
                      value={b.keterangan ?? ""}
                      onChange={(e) => {
                        const next = [...pmBaris];
                        next[i] = { ...b, keterangan: e.target.value };
                        setPmBaris(next);
                      }}
                    />
                  </div>
                  {pmBaris.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      icon={Trash2}
                      className="h-8"
                      onClick={() => setPmBaris(pmBaris.filter((_, j) => j !== i))}
                    />
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="secondary"
                icon={Plus}
                className="h-7 text-xs"
                onClick={() => setPmBaris([...pmBaris, emptyPosMasukBaris()])}
              >
                Tambah pos
              </Button>
            </div>
            <div className="flex items-center justify-between border-t border-copper-100 pt-2 gap-2">
              <span className="text-sm font-semibold">Total: {formatRupiah(totalPm)}</span>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-8 text-xs"
                  onClick={tutupForm}
                  disabled={pmBusy}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={pmBusy || totalPm <= 0} className="h-8 text-xs">
                  {pmBusy ? "Menyimpan…" : editingPmId ? "Simpan perubahan" : "Simpan pemasukan"}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
        </>
      ) : (
        <p className="text-sm text-muted">Hanya admin yang dapat mencatat pemasukan.</p>
      )}

      <p className="text-xs text-muted leading-snug mt-4 mb-2 px-1">
        Transaksi biaya admin IPMA/Pemasih tercatat dengan keterangan{" "}
        <span className="font-mono text-[11px]">IPMA terbit baru — …</span> atau{" "}
        <span className="font-mono text-[11px]">IPMA perpanjangan — …</span>. Menghapus transaksi melepas
        tautan dari arsip surat; arsip tetap ada.
      </p>

      <Card title="Riwayat pemasukan" className={cn(WARNA_TAB["pemasukan"].cardAccent, "mt-2", LIST_CARD, isPhone && LIST_CARD_PHONE, LIST_TABLE)}>
        <div className="mb-3 max-w-sm">
          <Label className="text-[11px]">Cari transaksi</Label>
          <Input
            className="text-sm h-9"
            placeholder="Ket. umum / ket. baris / akun…"
            value={pmQ}
            onChange={(e) => setPmQ(e.target.value)}
          />
        </div>
        {isPhone ? (
          <ul className="space-y-2">
            {filteredRiwayatMasuk.length === 0 ? (
              <li className="py-6 text-center text-xs text-muted">
                {loading
                  ? "Memuat…"
                  : pmQ.trim()
                    ? "Tidak ada pemasukan yang cocok dengan pencarian."
                    : "Belum ada pemasukan tercatat."}
              </li>
            ) : (
              filteredRiwayatMasuk.map((r) => (
                <li key={r.id} className={PHONE_ROW_CARD}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted">{formatTanggalLahir(r.tanggal)}</p>
                      <p className="truncate text-sm font-medium text-copper-950">{r.akun_keuangan_nama}</p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-emerald-800">
                      {formatRupiah(r.total_jumlah ?? 0)}
                    </p>
                  </div>
                  <p className="mt-1 text-[11px] text-muted leading-snug">{r.keterangan ?? "—"}</p>
                  {canEdit && (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-copper-100 pt-2">
                      <Button
                        type="button"
                        variant="secondary"
                        icon={Pencil}
                        className="h-10 justify-center text-xs"
                        disabled={editPmLoading}
                        onClick={() => void mulaiEditPemasukan(r.id)}
                      >
                        Ubah
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        icon={Trash2}
                        className="h-10 justify-center text-xs"
                        onClick={() => setDeletePmId(r.id)}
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
                  <th>Akun</th>
                  <th className="text-right">Total</th>
                  <th className="pr-3">Keterangan</th>
                  {canEdit && <th />}
                </tr>
              </thead>
              <tbody>
                {filteredRiwayatMasuk.length === 0 && (
                  <tr>
                    <td colSpan={canEdit ? 5 : 4} className="py-4 text-center text-muted text-xs">
                      {loading
                        ? "Memuat…"
                        : pmQ.trim()
                          ? "Tidak ada pemasukan yang cocok dengan pencarian."
                          : "Belum ada pemasukan tercatat."}
                    </td>
                  </tr>
                )}
                {filteredRiwayatMasuk.map((r) => (
                  <tr key={r.id} className="border-b border-copper-100">
                    <td className="pr-3 py-1">{formatTanggalLahir(r.tanggal)}</td>
                    <td className="pr-3">{r.akun_keuangan_nama}</td>
                    <td className="pr-3 text-right tabular-nums">{formatRupiah(r.total_jumlah ?? 0)}</td>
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
                            disabled={editPmLoading}
                            onClick={() => void mulaiEditPemasukan(r.id)}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            icon={Trash2}
                            iconOnly
                            title="Hapus"
                            onClick={() => setDeletePmId(r.id)}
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

export function KeuanganPemasukanHapusDialog({ model }: { model: PemasukanTabModel }) {
  const { deletePmId, deletePmBusy, setDeletePmId, confirmHapusPemasukan } = model;
  return (
    <ConfirmDialog
      open={deletePmId != null}
      title="Hapus pemasukan?"
      message="Transaksi pemasukan akan dihapus dari buku kas. Jika terkait arsip IPMA atau riwayat Pemasih, tautan ke transaksi ini dilepas — arsip surat/riwayat tetap ada."
      confirmLabel="Ya, hapus"
      busy={deletePmBusy}
      onConfirm={() => void confirmHapusPemasukan()}
      onCancel={() => {
        if (!deletePmBusy) setDeletePmId(null);
      }}
    />
  );
}
