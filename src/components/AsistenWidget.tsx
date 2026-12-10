import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { bacaWidgetConfig, widgetAktifDiPath } from "../lib/asisten-widget";

const SCRIPT_ID = "jawabin-widget-script";

const config = bacaWidgetConfig(
  import.meta.env.VITE_JAWABIN_URL as string | undefined,
  import.meta.env.VITE_JAWABIN_KEY as string | undefined,
);

/** Memuat widget asisten Jawabin hanya di halaman publik/portal; dicabut saat pindah ke area staf. */
export function AsistenWidget() {
  const { pathname } = useLocation();
  const aktif = config !== null && widgetAktifDiPath(pathname);

  useEffect(() => {
    if (!aktif || !config) return;
    if (!document.getElementById(SCRIPT_ID)) {
      const s = document.createElement("script");
      s.id = SCRIPT_ID;
      s.src = `${config.url}/widget.js`;
      s.async = true;
      s.setAttribute("data-key", config.key);
      document.body.appendChild(s);
    }
  }, [aktif]);

  useEffect(() => {
    if (aktif) return;
    // Widget menambah host div ke body (shadow root, z-index tinggi) — cabut saat tidak aktif.
    document.getElementById(SCRIPT_ID)?.remove();
    document.querySelectorAll("body > div").forEach((el) => {
      if ((el as HTMLElement).style.zIndex === "2147483000") el.remove();
    });
  }, [aktif]);

  return null;
}
