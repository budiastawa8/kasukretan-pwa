import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Info, X } from "lucide-react";
import { Button } from "./Button";
import { Modal } from "./Modal";

/**
 * Pengganti window.alert / window.confirm bawaan browser dengan dialog bertema.
 * Dipanggil dari mana saja (bukan hook), karena banyak pemanggil adalah handler
 * async biasa. `<AppDialogHost />` dipasang sekali di App.
 *
 *   await appAlert("Pesan");                       // tunggu ditutup (opsional)
 *   if (!(await appConfirm("Lanjutkan?"))) return; // true = setuju
 */

type DialogRequest = {
  kind: "alert" | "confirm";
  message: string;
  title: string;
  confirmLabel: string;
  danger: boolean;
  resolve: (ok: boolean) => void;
};

type ConfirmOptions = { title?: string; confirmLabel?: string; danger?: boolean };

const queue: DialogRequest[] = [];
let notify: (() => void) | null = null;

function enqueue(req: Omit<DialogRequest, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    queue.push({ ...req, resolve });
    if (notify) notify();
    else {
      // Host belum terpasang (mis. saat test / sebelum App mount): jangan diam-diam hilang.
      const fallback = queue.shift();
      if (fallback?.kind === "confirm") fallback.resolve(window.confirm(fallback.message));
      else if (fallback) {
        window.alert(fallback.message);
        fallback.resolve(true);
      }
    }
  });
}

/** Pemberitahuan dengan satu tombol OK. Resolve setelah ditutup. */
export function appAlert(message: unknown, title = "Pemberitahuan"): Promise<void> {
  const text = message instanceof Error ? message.message : String(message);
  return enqueue({ kind: "alert", message: text, title, confirmLabel: "OK", danger: false }).then(
    () => undefined
  );
}

/** Pertanyaan ya/tidak. Resolve `true` bila pengguna menekan tombol konfirmasi. */
export function appConfirm(message: string, opts: ConfirmOptions = {}): Promise<boolean> {
  return enqueue({
    kind: "confirm",
    message,
    title: opts.title ?? "Konfirmasi",
    confirmLabel: opts.confirmLabel ?? "Ya, lanjutkan",
    danger: opts.danger ?? false,
  });
}

export function AppDialogHost() {
  const [current, setCurrent] = useState<DialogRequest | null>(null);
  // Antrean diambil di luar updater setState: React boleh memanggil updater dua
  // kali (StrictMode), dan queue.shift() di dalamnya akan membuang satu dialog.
  const currentRef = useRef<DialogRequest | null>(null);

  const pull = useCallback(() => {
    if (currentRef.current) return;
    const next = queue.shift() ?? null;
    currentRef.current = next;
    setCurrent(next);
  }, []);

  useEffect(() => {
    notify = pull;
    pull();
    return () => {
      if (notify === pull) notify = null;
    };
  }, [pull]);

  function close(ok: boolean) {
    const req = currentRef.current;
    if (!req) return;
    currentRef.current = null;
    req.resolve(ok);
    pull();
  }

  const isConfirm = current?.kind === "confirm";
  const Icon = current?.danger ? AlertTriangle : Info;

  return (
    <Modal
      open={Boolean(current)}
      title={current?.title ?? ""}
      onClose={() => close(false)}
      onEnter={() => close(true)}
      dismissOnBackdrop={!isConfirm}
      elevated
    >
      <div className="space-y-4">
        <div className="flex gap-3">
          <Icon
            size={20}
            strokeWidth={2}
            aria-hidden
            className={current?.danger ? "mt-0.5 shrink-0 text-red-700" : "mt-0.5 shrink-0 text-copper-600"}
          />
          <p className="whitespace-pre-line text-sm leading-relaxed text-copper-800">
            {current?.message}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-copper-100 pt-3">
          <Button
            type="button"
            variant={current?.danger ? "danger" : "primary"}
            icon={Check}
            onClick={() => close(true)}
          >
            {current?.confirmLabel}
          </Button>
          {isConfirm ? (
            <Button type="button" variant="ghost" icon={X} onClick={() => close(false)}>
              Batal
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
