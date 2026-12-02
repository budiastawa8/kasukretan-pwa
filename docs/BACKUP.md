# Backup otomatis database desa

Setiap hari pukul **00:00 WITA**, GitHub Actions (`.github/workflows/backup.yml`) menyalin database Turso setiap desa, mengompresnya, mengenkripsinya dengan **kata sandi khusus desa itu** (AES-256-GCM), lalu menyimpannya di **Cloudflare R2**.

```
GitHub Actions (terjadwal) ──baca──> Turso desa A, B, C, …
          │  kompres + enkripsi per desa
          └──unggah──> Cloudflare R2 ─ harian/   (disimpan 7 hari)
                                     ─ mingguan/ (Minggu, disimpan 35 hari)
                                     ─ bulanan/  (tanggal 1, disimpan 1 tahun)
```

- Satu desa gagal tidak menghentikan desa lain. Workflow ditandai **merah** dan GitHub mengirim email bila ada desa yang gagal.
- Berkas di R2 tidak bisa dibaca tanpa kata sandi desa. Kata sandi desa A tidak membuka backup desa B.
- Perkiraan ruang untuk 50 desa (±10 MB terkompres per desa, ±23 salinan per desa): ±11 GB.

## Setup (sekali)

### 1. Bucket Cloudflare R2

1. Masuk ke <https://dash.cloudflare.com> → **R2 Object Storage** → **Create bucket**, nama mis. `kasukretan-backup`. Biarkan akses publik **mati**.
2. Bucket → **Settings → Object lifecycle rules**, tambahkan tiga aturan *Delete objects*:

   | Prefix | Hapus setelah |
   |---|---|
   | `harian/` | 7 hari |
   | `mingguan/` | 35 hari |
   | `bulanan/` | 366 hari |

3. **R2 → Manage R2 API Tokens → Create API token**: izin **Object Read & Write**, batasi ke bucket ini saja. Catat **Access Key ID**, **Secret Access Key**, dan **Account ID**.

### 2. Token Turso khusus backup (per desa)

Buat token **read-only** agar kebocoran token backup tidak bisa mengubah data:

```powershell
turso db tokens create <nama-database-desa> --read-only
```

### 3. Kata sandi backup per desa

Buat kata sandi acak minimal 16 karakter untuk setiap desa, mis.:

```powershell
npm run jwt:secret
```

**Simpan juga di pengelola kata sandi Anda.** Tanpa kata sandi ini, backup tidak bisa dibuka.

### 4. GitHub Secrets

Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Isi |
|---|---|
| `R2_ACCOUNT_ID` | Account ID Cloudflare |
| `R2_BUCKET` | nama bucket, mis. `kasukretan-backup` |
| `R2_ACCESS_KEY_ID` | Access Key ID token R2 |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key token R2 |
| `BACKUP_DESA_JSON` | daftar desa (format di bawah) |
| `BACKUP_PASSPHRASE` | *(opsional)* kata sandi cadangan untuk desa yang tidak punya `passphrase` sendiri |

Format `BACKUP_DESA_JSON` (satu secret untuk semua desa):

```json
[
  { "desa": "baluk",   "url": "libsql://baluk-xxx.turso.io",   "token": "eyJ...", "passphrase": "..." },
  { "desa": "bbagung", "url": "libsql://bbagung-xxx.turso.io", "token": "eyJ...", "passphrase": "..." }
]
```

Menambah desa baru: tambahkan satu baris ke secret ini.

### 5. Uji sekali

Repo → **Actions → Backup database desa → Run workflow**. Pastikan hijau dan berkas muncul di bucket R2.

## Memulihkan (restore)

1. Unduh berkas dari bucket R2 (dashboard Cloudflare → bucket → folder desa → unduh), mis. `baluk-2026-12-03.db.gz.enc`.
2. Buka di komputer (kata sandi diminta di layar):

   ```powershell
   npm run backup:buka -- "baluk-2026-12-03.db.gz.enc"
   ```

   Hasilnya `baluk-2026-12-03.db`, database SQLite biasa.
3. Restore lewat aplikasi (**Pengaturan → Database → Restore database**), atau dari komputer:

   ```powershell
   npm run db:import -- "baluk-2026-12-03.db" --env=.env.baluk --force
   ```

## Backup lokal (tanpa R2)

Buat `scripts/backup-desa.local.json` (format sama dengan `BACKUP_DESA_JSON`, sudah diabaikan git), lalu:

```powershell
npm run backup -- --config=scripts/backup-desa.local.json
```

Berkas terenkripsi tersimpan di `backup/terenkripsi/`.
