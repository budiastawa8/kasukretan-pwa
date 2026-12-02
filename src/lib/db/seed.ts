import bcrypt from "bcryptjs";
import type Database from "./database";
import { uuid } from "../utils";

/** Seed minimal database baru/kosong (dipakai `npm run db:init`). */
export async function seedDatabaseAfterWipe(database: Pick<Database, "execute">): Promise<void> {

  const mipilId = uuid();
  const kramaTamiuId = uuid();
  const tamiuId = uuid();

  await database.execute(
    `INSERT INTO klasifikasi_krama (id, kode, nama_tampilan, gelar_kepala, prefix_kartu) VALUES (?, 'MIPIL', 'Krama Mipil', 'Pengarep', 'NPK')`,
    [mipilId]
  );
  await database.execute(
    `INSERT INTO klasifikasi_krama (id, kode, nama_tampilan, gelar_kepala, prefix_kartu) VALUES (?, 'KRAMA_TAMIU', 'Krama Tamiu', 'Pengajeg', 'NPKT')`,
    [kramaTamiuId]
  );
  await database.execute(
    `INSERT INTO klasifikasi_krama (id, kode, nama_tampilan, gelar_kepala, prefix_kartu) VALUES (?, 'TAMIU', 'Tamiu', 'Pengajeg', 'NPT')`,
    [tamiuId]
  );

  const desaId = uuid();
  await database.execute(
    `INSERT INTO desa_adat (id, kode_kabupaten, nama_kabupaten, kode_kecamatan, nama_kecamatan, kode_desa_adat, nama_desa_adat)
     VALUES (?, '', '', '', '', '', '')`,
    [desaId]
  );

  const hash = await bcrypt.hash("admin123", 10);
  await database.execute(
    `INSERT INTO user (id, username, password_hash, peran, nama, must_change_password)
     VALUES (?, 'admin', ?, 'admin', 'Administrator', 1)`,
    [uuid(), hash]
  );
}
