import { describe, expect, it } from "vitest";
import { formatStatusIlikitaEfektif, formatStatusMasaBerlakuLabel } from "./status-ilikita";
import { keteranganPemasihPerhatian } from "./pemasih-perhatian";
import { hitungBerlakuSampai, tanggalBerlakuMulaiIso } from "./masa-berlaku";

describe("label status Pemasih", () => {
  it("memakai Berlaku/Habis/Krama nonaktif, terpisah dari status keanggotaan", () => {
    expect(formatStatusMasaBerlakuLabel("aktif")).toBe("Berlaku");
    expect(formatStatusMasaBerlakuLabel("tidak_aktif")).toBe("Habis");
    expect(formatStatusMasaBerlakuLabel("aktif", true)).toBe("Krama nonaktif");
  });

  it("Pipil memakai label yang sama bila punya masa berlaku", () => {
    expect(formatStatusIlikitaEfektif("MIPIL", { status_pipil: "aktif", masa_berlaku_tahun: 5 })).toBe("Berlaku");
    expect(formatStatusIlikitaEfektif("MIPIL", { status_pipil: "tidak_aktif", masa_berlaku_tahun: 5 })).toBe("Habis");
    expect(formatStatusIlikitaEfektif("MIPIL", { status_krama: "nonaktif", masa_berlaku_tahun: 5 })).toBe("Krama nonaktif");
  });

  it("Pipil tanpa masa berlaku tetap Aktif/Tidak Aktif", () => {
    expect(formatStatusIlikitaEfektif("MIPIL", { status_pipil: "aktif" })).toBe("Aktif");
    expect(formatStatusIlikitaEfektif("MIPIL", { status_pipil: "tidak_aktif" })).toBe("Tidak Aktif");
    expect(formatStatusIlikitaEfektif("TAMIU", { status_pemasih: "aktif" })).toBe("Berlaku");
    expect(formatStatusIlikitaEfektif("TAMIU", { status_krama: "nonaktif" })).toBe("Krama nonaktif");
  });

  it("keterangan perhatian membedakan habis dan status belum diperbarui", () => {
    expect(keteranganPemasihPerhatian({ alasan: "akan_habis", hari_tersisa: 12 })).toBe("12 hari lagi");
    expect(keteranganPemasihPerhatian({ alasan: "tidak_aktif", hari_tersisa: -5 })).toMatch(/habis/);
    expect(keteranganPemasihPerhatian({ alasan: "tidak_aktif", hari_tersisa: 280 })).toMatch(/belum diperbarui/);
  });
});

describe("tanggal mulai masa berlaku Pipil setelah perpanjangan", () => {
  const dasar = {
    klasifikasi_kode: "MIPIL" as const,
    masa_berlaku_tahun: 5,
    tanggal_terdaftar: "2020-01-10",
    anggota_aktif: [],
    kepala: { id: "", nama_lengkap: "", jenis_kelamin: "" },
  };

  it("memakai tanggal perpanjangan bila lebih baru dari pencatatan", () => {
    expect(tanggalBerlakuMulaiIso({ ...dasar, tanggal_berlaku_mulai_pemasih: "2025-03-01" })).toBe("2025-03-01");
    expect(hitungBerlakuSampai("2025-03-01", 5)).toBe("2030-02-28");
  });

  it("tanpa perpanjangan memakai tanggal terdaftar", () => {
    expect(tanggalBerlakuMulaiIso({ ...dasar, tanggal_berlaku_mulai_pemasih: null })).toBe("2020-01-10");
  });
});
