import { slugify } from "./slug";

/**
 * Converts a guest name (e.g. "Dr. Vikram Kapoor" or "Sharma & Family")
 * into a clean readable URL slug (e.g. "dr-vikram-kapoor" or "sharma-and-family").
 */
export function slugifyGuestName(name: string): string {
  const cleaned = name
    .replace(/&/g, " and ")
    .replace(/\+/g, " and ")
    .trim();
  const base = slugify(cleaned, 50);
  return base || "guest";
}

/**
 * Turns a URL guestSlug back into a clean Title-Cased display name
 * (e.g. "sharma-family" -> "Sharma Family", "ramesh-patel-2" -> "Ramesh Patel").
 */
export function humanizeGuestSlug(guestSlug: string): string {
  const decoded = decodeURIComponent(guestSlug || "").trim();
  const withoutTrailingCounter = decoded.replace(/-\d+$/, "");
  const words = withoutTrailingCounter
    .split("-")
    .map((w) => w.trim())
    .filter(Boolean);

  if (words.length === 0) return "Dear Guest";

  return words
    .map((w) => {
      if (w.toLowerCase() === "and") return "&";
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(" ");
}

/**
 * Picks the cleanest name-based slug that isn't already taken in `existingSlugs`.
 */
export function pickUniqueGuestSlug(name: string, existingSlugs: Set<string>): string {
  const base = slugifyGuestName(name);
  if (!existingSlugs.has(base)) {
    existingSlugs.add(base);
    return base;
  }
  let counter = 2;
  while (existingSlugs.has(`${base}-${counter}`)) {
    counter++;
  }
  const candidate = `${base}-${counter}`;
  existingSlugs.add(candidate);
  return candidate;
}
