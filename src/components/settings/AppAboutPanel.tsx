import type { ReactNode } from "react";
import { ExternalLink, Info } from "lucide-react";
import {
  APP_CREDITS,
  appCopyrightLine,
  appCopyrightNoticeParagraphs,
  appVersionLabel,
} from "../../lib/app-credits";
import { CollapsibleSettingsSection } from "./CollapsibleSettingsSection";
import { AppLogo } from "../ui/AppLogo";

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[7.5rem_1fr] gap-0.5 sm:gap-2 text-sm">
      <dt className="text-muted shrink-0">{label}</dt>
      <dd className="text-copper-950 min-w-0">{value}</dd>
    </div>
  );
}

export function AppAboutPanel() {
  return (
    <CollapsibleSettingsSection
      title="Tentang Aplikasi"
      subtitle="Versi, hak cipta, kontak"
      icon={Info}
    >
      <div className="flex flex-col sm:flex-row gap-4 sm:items-start">
        <AppLogo size={72} className="shrink-0" alt="" />
        <div className="space-y-3 min-w-0 flex-1">
          <div>
            <p className="text-base font-semibold text-copper-950">{APP_CREDITS.productName}</p>
            <p className="text-sm text-muted">{APP_CREDITS.tagline}</p>
            <p className="text-sm text-copper-900 leading-relaxed mt-2">{APP_CREDITS.description}</p>
          </div>

          <dl className="space-y-2">
            <InfoRow label="Versi" value={appVersionLabel()} />
            <InfoRow label="Pemilik" value={APP_CREDITS.legalName || APP_CREDITS.owner} />
            <InfoRow label="Hak cipta" value={appCopyrightLine()} />
            <InfoRow
              label="Lingkungan"
              value="Aplikasi web (PWA) — data tersimpan di server cloud desa."
            />
            <InfoRow
              label="Kontak"
              value={
                <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                  <a
                    href={APP_CREDITS.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-copper-800 underline underline-offset-2 hover:text-copper-950"
                  >
                    {APP_CREDITS.website.replace(/^https?:\/\//, "")}
                    <ExternalLink size={12} aria-hidden />
                  </a>
                  {APP_CREDITS.supportEmail && (
                    <a
                      href={`mailto:${APP_CREDITS.supportEmail}`}
                      className="text-copper-800 underline underline-offset-2 hover:text-copper-950"
                    >
                      {APP_CREDITS.supportEmail}
                    </a>
                  )}
                </span>
              }
            />
          </dl>

          <div
            className="rounded-md border border-copper-200 bg-copper-50/60 px-3 py-2.5 space-y-2"
            aria-label="Pernyataan hak cipta dan lisensi"
          >
            <p className="text-xs font-semibold text-copper-950">Pernyataan hak cipta &amp; lisensi</p>
            {appCopyrightNoticeParagraphs().map((paragraph) => (
              <p key={paragraph.slice(0, 48)} className="text-xs text-copper-900 leading-relaxed">
                {paragraph}
              </p>
            ))}
          </div>

          <p className="text-xs text-muted leading-relaxed">
            Surat, kartu, dan dokumen resmi yang dicetak dari aplikasi merupakan identitas desa adat
            masing-masing, bukan materi promosi vendor. Salinan lengkap kontrak lisensi dapat
            diminta melalui kontak di atas.
          </p>
        </div>
      </div>
    </CollapsibleSettingsSection>
  );
}
