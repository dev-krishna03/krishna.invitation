"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import {
  ALL_SUPPORTED_LOCALES,
  LOCALE_META,
  type SupportedLocale,
} from "@/lib/i18n";

export function LanguageSwitcher({
  locale,
  enabledLocales = ALL_SUPPORTED_LOCALES,
  variant = "navbar",
  label,
}: {
  locale: SupportedLocale;
  enabledLocales?: SupportedLocale[];
  variant?: "navbar" | "sidebar" | "pills";
  label?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const list = enabledLocales.length > 0 ? enabledLocales : ALL_SUPPORTED_LOCALES;
  if (list.length <= 1 && variant === "navbar") return null;

  async function selectLocale(next: SupportedLocale) {
    if (next === locale || busy) return;
    setBusy(true);
    try {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (variant === "pills") {
    return (
      <div className="inline-flex items-center gap-1 rounded-full bg-white/10 p-0.5 backdrop-blur-xs">
        {list.map((code) => (
          <button
            key={code}
            type="button"
            disabled={busy}
            onClick={() => selectLocale(code)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
              locale === code
                ? "bg-white text-[#12042F] shadow-2xs"
                : "text-white/85 hover:text-white"
            }`}
          >
            {LOCALE_META[code].nativeLabel}
          </button>
        ))}
      </div>
    );
  }

  if (variant === "sidebar") {
    return (
      <div className="space-y-1.5">
        {label ? (
          <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            {label}
          </p>
        ) : null}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1">
          {list.map((code) => (
            <button
              key={code}
              type="button"
              disabled={busy}
              onClick={() => selectLocale(code)}
              className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                locale === code
                  ? "bg-white text-[#6520EE] shadow-2xs font-bold"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {LOCALE_META[code].nativeLabel}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D9FC] bg-[#F5F1FE]/70 px-2.5 py-1 text-xs">
      <Languages className="h-3.5 w-3.5 text-[#6520EE]" />
      <select
        aria-label="Language"
        disabled={busy}
        value={locale}
        onChange={(e) => selectLocale(e.target.value as SupportedLocale)}
        className="bg-transparent text-xs font-semibold text-[#12042F] focus:outline-none cursor-pointer"
      >
        {list.map((code) => (
          <option key={code} value={code}>
            {LOCALE_META[code].nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
