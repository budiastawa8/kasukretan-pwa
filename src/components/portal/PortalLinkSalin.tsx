import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "../ui/Button";

/** Alamat lengkap halaman login portal krama pada domain yang sedang dipakai. */
export function portalLoginUrl(): string {
  return `${window.location.origin}/portal/login`;
}

/** Menampilkan link login portal beserta tombol salin. */
export function PortalLinkSalin() {
  const [tersalin, setTersalin] = useState(false);
  const url = portalLoginUrl();

  async function salin() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setTersalin(true);
    setTimeout(() => setTersalin(false), 2000);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-copper-200 bg-copper-50/60 px-3 py-2">
      <code className="text-[11px] break-all flex-1 min-w-0">{url}</code>
      <Button type="button" variant="secondary" size="sm" icon={tersalin ? Check : Copy} onClick={() => void salin()}>
        {tersalin ? "Tersalin" : "Salin link portal"}
      </Button>
    </div>
  );
}
