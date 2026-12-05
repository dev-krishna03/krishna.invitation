import { calculateSavings, compressSvgString, type CompressionSummary } from "./svg-compressor";

export interface ServerUploadOptimizationResult {
  buffer: Buffer;
  compression: CompressionSummary & { source: "server-svg" | "client" | "none" };
}

/**
 * Shared server-side optimizer for uploaded buffers.
 * Automatically minifies SVG XML payloads when smaller, and reconciles client-reported
 * original byte counts when client image/video compression was already performed.
 */
export function optimizeServerUploadBuffer(opts: {
  buffer: Buffer;
  ext: string;
  clientOriginalBytes?: number | null;
  shouldCompress?: boolean;
}): ServerUploadOptimizationResult {
  const { buffer, ext, clientOriginalBytes, shouldCompress = true } = opts;
  const cleanExt = ext.toLowerCase().replace(/^\./, "");

  if (shouldCompress && cleanExt === "svg") {
    const rawText = buffer.toString("utf8");
    const svgResult = compressSvgString(rawText);
    const nextBuffer = svgResult.applied ? Buffer.from(svgResult.content, "utf8") : buffer;
    const baselineOriginal =
      clientOriginalBytes && clientOriginalBytes > nextBuffer.length
        ? clientOriginalBytes
        : svgResult.originalBytes;
    const summary = calculateSavings(baselineOriginal, nextBuffer.length);
    return {
      buffer: nextBuffer,
      compression: {
        ...summary,
        source: svgResult.applied ? "server-svg" : clientOriginalBytes ? "client" : "none",
      },
    };
  }

  if (clientOriginalBytes && clientOriginalBytes > buffer.length) {
    return {
      buffer,
      compression: {
        ...calculateSavings(clientOriginalBytes, buffer.length),
        source: "client",
      },
    };
  }

  return {
    buffer,
    compression: {
      originalBytes: buffer.length,
      compressedBytes: buffer.length,
      savedBytes: 0,
      savedPercent: 0,
      applied: false,
      source: "none",
    },
  };
}
