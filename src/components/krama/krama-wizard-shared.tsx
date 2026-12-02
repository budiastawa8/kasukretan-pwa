/** Helper & komponen kecil bersama form Krama (KramaWizardForm dan bagian-bagiannya). */
import { type ReactNode } from "react";
import type { AnggotaDraft } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Label } from "../ui/Input";
import { type AnggotaFormValues } from "./AnggotaFormDialog";
import { type AnggotaTableRow } from "./AnggotaKeluargaTable";

export type DeleteAnggotaTarget = {
  key: string;
  nama: string;
  kind: "draft" | "pending" | "persisted";
};

export function draftToKepalaPayload(a: AnggotaDraft): CreateKramaInputKepala {
  return {
    nama_lengkap: a.nama_lengkap,
    jenis_kelamin: a.jenis_kelamin,
    tempat_lahir: a.tempat_lahir,
    tanggal_lahir: a.tanggal_lahir,
    status_kawin: a.status_kawin,
    pekerjaan: a.pekerjaan,
    nama_ibu: a.nama_ibu,
    nama_ayah: a.nama_ayah,
    nik_atau_nika: a.nik_atau_nika,
    agama: a.agama,
    foto_url: a.foto_url,
  };
}

export type CreateKramaInputKepala = {
  nama_lengkap: string;
  jenis_kelamin: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  status_kawin?: string;
  pekerjaan?: string;
  nama_ibu?: string;
  nama_ayah?: string;
  nik_atau_nika?: string;
  agama?: string;
  foto_url?: string;
};

export const PIPIL_ANGGOTA_PENDING_NOTICE =
  "Perubahan anggota belum disimpan ke database. Klik «Simpan kartu» / «Simpan perubahan» di atas untuk menyimpan Pipil secara keseluruhan.";

export function draftToTableRow(a: AnggotaDraft, isKepala?: boolean): AnggotaTableRow {
  return {
    key: a.clientId,
    nama_lengkap: a.nama_lengkap,
    jenis_kelamin: a.jenis_kelamin,
    status_keluarga: a.status_keluarga,
    status_kawin: a.status_kawin,
    tempat_lahir: a.tempat_lahir,
    tanggal_lahir: a.tanggal_lahir,
    pekerjaan: a.pekerjaan,
    nik_atau_nika: a.nik_atau_nika,
    isKepala,
  };
}

export function mergeAnggotaFormIntoRow(row: AnggotaTableRow, values: AnggotaFormValues): AnggotaTableRow {
  return {
    ...row,
    nama_lengkap: values.nama_lengkap,
    jenis_kelamin: values.jenis_kelamin,
    status_keluarga: values.status_keluarga,
    status_kawin: values.status_kawin,
    tempat_lahir: values.tempat_lahir,
    tanggal_lahir: values.tanggal_lahir,
    pekerjaan: values.pekerjaan,
    nik_atau_nika: values.nik_atau_nika,
  };
}

export function FieldReadonly({
  label,
  value,
  className,
}: {
  label: string;
  value?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <Label className="mb-0.5 text-xs">{label}</Label>
      <p
        className="flex min-h-10 items-center rounded-md border border-copper-100 bg-copper-50/60 px-2.5 py-1.5 text-sm leading-snug text-copper-950 break-words md:min-h-8"
        title={value || undefined}
      >
        {value || "—"}
      </p>
    </div>
  );
}

/** Padat di layar lebar; target sentuh lebih besar di HP. */
export const KRAMA_FORM_SHELL =
  "leading-snug [&_label]:mb-0.5 [&_label]:text-xs [&_label]:font-medium [&_input]:min-h-10 [&_input]:py-2 md:[&_input]:min-h-8 md:[&_input]:py-1.5 [&_select]:min-h-10 [&_select]:py-2 md:[&_select]:min-h-8 md:[&_select]:py-1.5 [&_.flatpickr-input]:min-h-10 [&_.flatpickr-input]:py-2 md:[&_.flatpickr-input]:min-h-8 md:[&_.flatpickr-input]:py-1.5";
export function FormSection({ title, first }: { title: string; first?: boolean }) {
  return (
    <div
      className={cn(
        "col-span-full flex items-center gap-2",
        !first && "border-t border-copper-100/90 pt-2 mt-0.5"
      )}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider text-copper-500 shrink-0">
        {title}
      </span>
      <span className="h-px flex-1 bg-copper-100" aria-hidden />
    </div>
  );
}

export function FormHint({ children }: { children: ReactNode }) {
  return <p className="text-[10px] text-copper-600 mt-0.5 leading-tight">{children}</p>;
}
