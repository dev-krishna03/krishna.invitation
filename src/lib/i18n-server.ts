import { cookies } from "next/headers";
import { LOCALE_COOKIE, normalizeLocale, type SupportedLocale } from "./i18n";

export async function getActiveRequestLocale(
  fallbackLocale: SupportedLocale = "en",
): Promise<SupportedLocale> {
  try {
    const jar = await cookies();
    const raw = jar.get(LOCALE_COOKIE)?.value;
    if (raw) {
      return normalizeLocale(raw, fallbackLocale);
    }
  } catch {
    // cookies() unavailable in static contexts
  }
  return fallbackLocale;
}
