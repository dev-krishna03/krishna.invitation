export interface SvgCompressionOptions {
  /** Number of decimal places for numeric SVG coordinates/lengths (default: 2) */
  floatPrecision?: number;
  /** Strip comments, <metadata>, <title>, <desc>, and editor namespaces (default: true) */
  stripMetadata?: boolean;
}

export type CompressionSummary = {
  originalBytes: number;
  compressedBytes: number;
  savedBytes: number;
  savedPercent: number;
  applied: boolean;
};

export function calculateSavings(originalBytes: number, compressedBytes: number): CompressionSummary {
  const safeOriginal = Math.max(0, originalBytes);
  const safeCompressed = Math.max(0, compressedBytes);
  const savedBytes = Math.max(0, safeOriginal - safeCompressed);
  const savedPercent = safeOriginal > 0 ? Math.round((savedBytes / safeOriginal) * 100) : 0;
  return {
    originalBytes: safeOriginal,
    compressedBytes: safeCompressed,
    savedBytes,
    savedPercent,
    applied: safeCompressed < safeOriginal,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

/**
 * Pure-TS SVG minifier/compressor that runs identically on Node/Edge servers and in browsers.
 * Strips editor bloat, comments, metadata, unused namespaces, redundant decimals, and whitespace
 * while keeping rendering attributes intact.
 */
function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(value).length;
  }
  return Buffer.byteLength(value, "utf8");
}

export function compressSvgString(
  rawSvg: string,
  options: SvgCompressionOptions = {},
): CompressionSummary & { content: string } {
  const floatPrecision = Math.min(5, Math.max(0, options.floatPrecision ?? 2));
  const stripMetadata = options.stripMetadata ?? true;

  const originalBytes = utf8ByteLength(rawSvg);
  let out = rawSvg;

  if (stripMetadata) {
    out = out
      // Remove XML declaration, DOCTYPE, and editor processing instructions
      .replace(/<\?xml[\s\S]*?\?>/gi, "")
      .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
      // Strip comments
      .replace(/<!--[\s\S]*?-->/g, "")
      // Strip metadata / desc / title / sodipodi:namedview blocks
      .replace(/<metadata[\s\S]*?<\/metadata>/gi, "")
      .replace(/<sodipodi:namedview[\s\S]*?(?:\/>|<\/sodipodi:namedview>)/gi, "")
      .replace(/<(?:inkscape|sodipodi|sketch|illustrator|adobe):[^>\s]+[\s\S]*?(?:\/>|<\/(?:inkscape|sodipodi|sketch|illustrator|adobe):[^>]+>)/gi, "")
      // Strip Adobe/Figma/Inkscape proprietary namespace & data attributes
      .replace(/\s+(?:xmlns:(?:inkscape|sodipodi|sketch|i|x|graph)|inkscape:[a-z0-9-]+|sodipodi:[a-z0-9-]+|sketch:[a-z0-9-]+|data-name)="[^"]*"/gi, "");
  }

  // Normalize whitespace and collapse newlines between tags
  out = out
    .replace(/\r?\n|\t/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    // Remove space before closing bracket in self-closing or normal tags
    .replace(/\s+\/>/g, "/>")
    .replace(/\s+>/g, ">")
    .trim();

  // Remove empty <g></g> or <defs></defs> containers (2 passes for simple nesting)
  for (let i = 0; i < 2; i++) {
    out = out.replace(/<(g|defs)(?:\s+[^>]*)?>\s*<\/\1>/gi, "");
  }

  // Round overly long floating point numbers inside numeric path/transform/geometry attributes
  if (floatPrecision >= 0) {
    const pow = Math.pow(10, floatPrecision);
    out = out.replace(
      /(\b(?:d|points|viewBox|transform|cx|cy|r|rx|ry|x|y|x1|y1|x2|y2|width|height|stroke-width)=")([^"]+)(")/gi,
      (_match, prefix: string, val: string, suffix: string) => {
        const rounded = val.replace(/-?\d*\.\d{3,}/g, (numStr) => {
          const parsed = Number(numStr);
          if (!Number.isFinite(parsed)) return numStr;
          const shortened = Math.round(parsed * pow) / pow;
          return String(shortened);
        });
        return `${prefix}${rounded}${suffix}`;
      },
    );
  }

  const compressedBytes = utf8ByteLength(out);
  if (compressedBytes >= originalBytes || !out.includes("<svg")) {
    return {
      content: rawSvg,
      originalBytes,
      compressedBytes: originalBytes,
      savedBytes: 0,
      savedPercent: 0,
      applied: false,
    };
  }

  return {
    content: out,
    ...calculateSavings(originalBytes, compressedBytes),
  };
}
