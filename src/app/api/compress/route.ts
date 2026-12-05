import { NextResponse } from "next/server";
import path from "node:path";
import { requireUser } from "@/lib/auth-guard";
import { compressSvgString, formatBytes } from "@/lib/svg-compressor";

/**
 * Server compression utility endpoint (`POST /api/compress`).
 * Compresses uploaded SVG elements directly on the server and returns savings metrics + compressed data URL.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const precisionRaw = formData.get("precision") as string | null;
      const floatPrecision = precisionRaw ? Number(precisionRaw) : 2;

      if (!file) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }

      const ext = path.extname(file.name || "").toLowerCase().replace(/^\./, "");
      const rawBuffer = Buffer.from(await file.arrayBuffer());

      if (ext === "svg" || file.type === "image/svg+xml") {
        const result = compressSvgString(rawBuffer.toString("utf8"), { floatPrecision });
        const compressedBase64 = Buffer.from(result.content, "utf8").toString("base64");
        return NextResponse.json({
          ok: true,
          format: "SVG",
          mimeType: "image/svg+xml",
          ...result,
          originalLabel: formatBytes(result.originalBytes),
          compressedLabel: formatBytes(result.compressedBytes),
          compressedSvg: result.content,
          dataUrl: `data:image/svg+xml;base64,${compressedBase64}`,
        });
      }

      return NextResponse.json({
        ok: true,
        format: ext.toUpperCase() || "FILE",
        mimeType: file.type || "application/octet-stream",
        originalBytes: rawBuffer.length,
        compressedBytes: rawBuffer.length,
        savedBytes: 0,
        savedPercent: 0,
        applied: false,
        originalLabel: formatBytes(rawBuffer.length),
        compressedLabel: formatBytes(rawBuffer.length),
        note: "Raster images and videos are compressed in-browser via Canvas/MediaRecorder before upload to minimize server storage.",
      });
    }

    const body = (await req.json().catch(() => ({}))) as { svg?: string; precision?: number };
    if (!body.svg || typeof body.svg !== "string") {
      return NextResponse.json({ error: "Provide an SVG string or multipart file" }, { status: 400 });
    }

    const result = compressSvgString(body.svg, {
      floatPrecision: typeof body.precision === "number" ? body.precision : 2,
    });
    const compressedBase64 = Buffer.from(result.content, "utf8").toString("base64");

    return NextResponse.json({
      ok: true,
      format: "SVG",
      mimeType: "image/svg+xml",
      ...result,
      originalLabel: formatBytes(result.originalBytes),
      compressedLabel: formatBytes(result.compressedBytes),
      compressedSvg: result.content,
      dataUrl: `data:image/svg+xml;base64,${compressedBase64}`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Compression failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
