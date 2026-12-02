/**
 * Buka (dekripsi) berkas backup .db.gz.enc menjadi kasukretan.db biasa.
 *
 *   npm run backup:buka -- "baluk-2026-12-03.db.gz.enc"
 *   npm run backup:buka -- "baluk-2026-12-03.db.gz.enc" "D:\restore\baluk.db"
 *
 * Kata sandi diminta di layar (tidak tersimpan di riwayat perintah), atau dari env
 * BACKUP_PASSPHRASE. Hasilnya bisa di-restore lewat aplikasi (Pengaturan → Database →
 * Restore) atau `npm run db:import`.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { decryptBackup } from "./lib/backup-crypto.js";

const [input, outArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!input || !existsSync(input)) {
  console.error('Pemakaian: npm run backup:buka -- "<berkas>.db.gz.enc" ["<tujuan>.db"]');
  process.exit(1);
}
const output = outArg ?? input.replace(/\.db\.gz\.enc$/i, "") + ".db";
if (existsSync(output) && !process.argv.includes("--force")) {
  console.error(`${output} sudah ada. Tambahkan --force untuk menimpa.`);
  process.exit(1);
}

async function askPassphrase(): Promise<string> {
  if (process.env.BACKUP_PASSPHRASE) return process.env.BACKUP_PASSPHRASE;
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  let muted = false;
  out._writeToOutput = (s: string) => {
    if (!muted) out.output.write(s);
  };
  const answer = await new Promise<string>((resolveAnswer) => {
    rl.question("Kata sandi backup desa: ", resolveAnswer);
    muted = true;
  });
  rl.close();
  process.stdout.write("\n");
  return answer;
}

try {
  const plain = decryptBackup(readFileSync(input), await askPassphrase());
  if (plain.subarray(0, 15).toString("latin1") !== "SQLite format 3") {
    throw new Error("Hasil dekripsi bukan database SQLite.");
  }
  writeFileSync(output, plain);
  console.log(`Berhasil: ${output} (${(plain.length / 1024 / 1024).toFixed(1)} MB)`);
} catch (err) {
  console.error(String((err as Error)?.message ?? err));
  process.exit(1);
}
