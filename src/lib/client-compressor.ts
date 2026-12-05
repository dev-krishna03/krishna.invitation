"use client";

import { calculateSavings, compressSvgString, type CompressionSummary } from "./svg-compressor";

export type CompressionPresetId = "compact" | "balanced" | "high";

export interface CompressionPresetConfig {
  id: CompressionPresetId;
  label: string;
  description: string;
  imageMaxDimension: number;
  imageQuality: number;
  videoMaxHeight: number;
  videoBitrateKbps: number;
  svgPrecision: number;
}

export const COMPRESSION_PRESETS: Record<CompressionPresetId, CompressionPresetConfig> = {
  compact: {
    id: "compact",
    label: "Max Savings",
    description: "Small footprint (≤ 960px · 62% quality · 480p video)",
    imageMaxDimension: 960,
    imageQuality: 0.62,
    videoMaxHeight: 480,
    videoBitrateKbps: 550,
    svgPrecision: 1,
  },
  balanced: {
    id: "balanced",
    label: "Balanced (Recommended)",
    description: "Sharp cards with 65–85% smaller storage (≤ 1400px · 78%)",
    imageMaxDimension: 1400,
    imageQuality: 0.78,
    videoMaxHeight: 720,
    videoBitrateKbps: 900,
    svgPrecision: 2,
  },
  high: {
    id: "high",
    label: "High Quality",
    description: "Retina detail with lossless vector trim (≤ 1920px · 88%)",
    imageMaxDimension: 1920,
    imageQuality: 0.88,
    videoMaxHeight: 720,
    videoBitrateKbps: 1500,
    svgPrecision: 3,
  },
};

export interface CompressedAssetResult extends CompressionSummary {
  file: File;
  kind: "image" | "video" | "svg" | "audio" | "other";
  format: string;
  width?: number;
  height?: number;
  note?: string;
}

export interface CompressAssetOptions {
  preset?: CompressionPresetId;
  maxDimension?: number;
  quality?: number;
  imageFormat?: "auto" | "webp" | "jpeg" | "png";
  videoMaxHeight?: number;
  videoBitrateKbps?: number;
  svgPrecision?: number;
  forceVideoReencode?: boolean;
  onProgress?: (percent: number, stage: string) => void;
}

function replaceFileExt(filename: string, newExt: string): string {
  const cleanExt = newExt.replace(/^\./, "");
  const dot = filename.lastIndexOf(".");
  const base = dot > 0 ? filename.slice(0, dot) : filename;
  return `${base}.${cleanExt}`;
}

function getExtFromMime(mime: string): string {
  switch (mime) {
    case "image/webp":
      return "webp";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "video/webm":
      return "webm";
    default:
      return "bin";
  }
}

async function decodeImageSource(file: Blob): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image"));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function compressImageFile(
  file: File,
  options: CompressAssetOptions = {},
): Promise<CompressedAssetResult> {
  const preset = COMPRESSION_PRESETS[options.preset || "balanced"];
  const maxDim = options.maxDimension ?? preset.imageMaxDimension;
  const quality = options.quality ?? preset.imageQuality;
  const imageFormat = options.imageFormat ?? "auto";
  const ext = (file.name.split(".").pop() || "").toLowerCase();

  // Preserve animated GIFs when auto mode is selected unless user asks to convert
  if (ext === "gif" && imageFormat === "auto") {
    return {
      file,
      kind: "image",
      format: "GIF",
      ...calculateSavings(file.size, file.size),
      note: "GIF animation frames preserved",
    };
  }

  options.onProgress?.(15, "Decoding image…");
  const { source, width, height, cleanup } = await decodeImageSource(file);

  try {
    const scale = width > maxDim || height > maxDim ? Math.min(maxDim / width, maxDim / height) : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, targetW, targetH);

    options.onProgress?.(65, "Encoding compressed image…");

    const targetMime =
      imageFormat === "webp"
        ? "image/webp"
        : imageFormat === "jpeg"
          ? "image/jpeg"
          : imageFormat === "png"
            ? "image/png"
            : ext === "jpg" || ext === "jpeg"
              ? "image/jpeg"
              : "image/webp";

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, targetMime === "image/png" ? undefined : quality),
    );

    if (!blob) {
      return {
        file,
        kind: "image",
        format: ext.toUpperCase() || "IMAGE",
        width,
        height,
        ...calculateSavings(file.size, file.size),
        note: "Kept original file",
      };
    }

    // Never keep a larger file unless format/resize was explicitly requested
    const forceChanged = imageFormat !== "auto" || scale < 1;
    if (blob.size >= file.size && !forceChanged) {
      return {
        file,
        kind: "image",
        format: ext.toUpperCase() || "IMAGE",
        width,
        height,
        ...calculateSavings(file.size, file.size),
        note: "Already well compressed — kept original",
      };
    }

    const finalExt = getExtFromMime(blob.type || targetMime);
    const compressedFile = new File([blob], replaceFileExt(file.name, finalExt), {
      type: blob.type || targetMime,
      lastModified: Date.now(),
    });

    options.onProgress?.(100, "Done");
    return {
      file: compressedFile,
      kind: "image",
      format: finalExt.toUpperCase(),
      width: targetW,
      height: targetH,
      ...calculateSavings(file.size, compressedFile.size),
    };
  } finally {
    cleanup();
  }
}

export async function compressSvgElementFile(
  file: File,
  precision = 2,
): Promise<CompressedAssetResult> {
  const raw = await file.text();
  const res = compressSvgString(raw, { floatPrecision: precision, stripMetadata: true });
  if (!res.applied) {
    return {
      file,
      kind: "svg",
      format: "SVG",
      ...calculateSavings(file.size, file.size),
      note: "SVG already compact",
    };
  }

  const nextFile = new File([res.content], replaceFileExt(file.name, "svg"), {
    type: "image/svg+xml",
    lastModified: Date.now(),
  });

  return {
    file: nextFile,
    kind: "svg",
    format: "SVG",
    ...calculateSavings(file.size, nextFile.size),
  };
}

export async function compressVideoFile(
  file: File,
  options: CompressAssetOptions = {},
): Promise<CompressedAssetResult> {
  const preset = COMPRESSION_PRESETS[options.preset || "balanced"];
  const maxHeight = options.videoMaxHeight ?? preset.videoMaxHeight;
  const bitrateBps = (options.videoBitrateKbps ?? preset.videoBitrateKbps) * 1000;
  const ext = (file.name.split(".").pop() || "mp4").toUpperCase();

  // Tiny videos (< 350 KB) rarely benefit from real-time browser re-encoding unless forced
  if (file.size < 350 * 1024 && !options.forceVideoReencode) {
    return {
      file,
      kind: "video",
      format: ext,
      ...calculateSavings(file.size, file.size),
      note: "Clip already under 350 KB — preserved original stream",
    };
  }

  if (typeof MediaRecorder === "undefined" || typeof document === "undefined") {
    return {
      file,
      kind: "video",
      format: ext,
      ...calculateSavings(file.size, file.size),
      note: "Video re-encoder unavailable in this environment",
    };
  }

  const mimeCandidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  if (!supportedMime) {
    return {
      file,
      kind: "video",
      format: ext,
      ...calculateSavings(file.size, file.size),
      note: "Browser lacks WebM encoder support — preserved original",
    };
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = objectUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  try {
    options.onProgress?.(5, "Loading video metadata…");
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not read video stream"));
    });

    const srcW = video.videoWidth || 1280;
    const srcH = video.videoHeight || 720;
    const scale = srcH > maxHeight ? maxHeight / srcH : 1;
    const targetW = Math.max(2, Math.round((srcW * scale) / 2) * 2);
    const targetH = Math.max(2, Math.round((srcH * scale) / 2) * 2);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    const canvasStream = canvas.captureStream(24);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Preserve audio track if supported by captureStream on the source video
    const videoWithCapture = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const mediaStreamFn = videoWithCapture.captureStream || videoWithCapture.mozCaptureStream;
    if (typeof mediaStreamFn === "function") {
      try {
        const audioStream = mediaStreamFn.call(video);
        for (const audioTrack of audioStream.getAudioTracks()) {
          tracks.push(audioTrack);
        }
      } catch {
        // Ignore muted/restricted audio tracks
      }
    }

    const combinedStream = new MediaStream(tracks);
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType: supportedMime,
      videoBitsPerSecond: bitrateBps,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
    const maxCapMs = Math.min(45_000, Math.round(duration * 1000) + 3000);

    const blobPromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    });

    let rafId = 0;
    const drawFrame = () => {
      if (video.paused || video.ended) return;
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const pct = Math.min(95, Math.max(10, Math.round((video.currentTime / duration) * 90) + 5));
      options.onProgress?.(pct, `Compressing video (${targetW}×${targetH})…`);
      rafId = requestAnimationFrame(drawFrame);
    };

    recorder.start(250);
    await video.play();
    rafId = requestAnimationFrame(drawFrame);

    await Promise.race([
      new Promise<void>((resolve) => {
        video.onended = () => resolve();
      }),
      new Promise<void>((resolve) => setTimeout(resolve, maxCapMs)),
    ]);

    cancelAnimationFrame(rafId);
    video.pause();
    if (recorder.state !== "inactive") recorder.stop();
    const outBlob = await blobPromise;
    tracks.forEach((t) => t.stop());

    if (outBlob.size === 0 || (outBlob.size >= file.size && scale >= 1)) {
      return {
        file,
        kind: "video",
        format: ext,
        width: srcW,
        height: srcH,
        ...calculateSavings(file.size, file.size),
        note: "Original video is already smaller — preserved original",
      };
    }

    const compressedFile = new File([outBlob], replaceFileExt(file.name, "webm"), {
      type: "video/webm",
      lastModified: Date.now(),
    });

    options.onProgress?.(100, "Done");
    return {
      file: compressedFile,
      kind: "video",
      format: "WEBM",
      width: targetW,
      height: targetH,
      ...calculateSavings(file.size, compressedFile.size),
    };
  } catch {
    return {
      file,
      kind: "video",
      format: ext,
      ...calculateSavings(file.size, file.size),
      note: "Preserved original video stream",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressUploadAsset(
  file: File,
  options: CompressAssetOptions = {},
): Promise<CompressedAssetResult> {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const preset = COMPRESSION_PRESETS[options.preset || "balanced"];

  if (ext === "svg" || file.type === "image/svg+xml") {
    options.onProgress?.(40, "Optimizing SVG element…");
    const res = await compressSvgElementFile(file, options.svgPrecision ?? preset.svgPrecision);
    options.onProgress?.(100, "Done");
    return res;
  }

  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext) || file.type.startsWith("image/")) {
    return compressImageFile(file, options);
  }

  if (["mp4", "mov", "webm"].includes(ext) || file.type.startsWith("video/")) {
    return compressVideoFile(file, options);
  }

  if (["mp3", "m4a", "wav"].includes(ext) || file.type.startsWith("audio/")) {
    return {
      file,
      kind: "audio",
      format: ext.toUpperCase(),
      ...calculateSavings(file.size, file.size),
      note: "Audio file already encoded — preserved quality",
    };
  }

  return {
    file,
    kind: "other",
    format: ext.toUpperCase() || "FILE",
    ...calculateSavings(file.size, file.size),
  };
}

/**
 * Compresses an existing base64 data URL (SVG or raster image) stored inside a template canvas element.
 */
export async function compressDataUrlAsset(
  dataUrl: string,
  preset: CompressionPresetId = "balanced",
): Promise<{ dataUrl: string; originalBytes: number; compressedBytes: number; savedBytes: number }> {
  if (!dataUrl.startsWith("data:")) {
    return { dataUrl, originalBytes: 0, compressedBytes: 0, savedBytes: 0 };
  }

  const originalBytes = dataUrl.length;

  if (dataUrl.startsWith("data:image/svg+xml")) {
    const [, payload = ""] = dataUrl.split(",", 2);
    const isBase64 = dataUrl.includes(";base64,");
    const rawSvg = isBase64 ? atob(payload) : decodeURIComponent(payload);
    const res = compressSvgString(rawSvg, {
      floatPrecision: COMPRESSION_PRESETS[preset].svgPrecision,
    });
    if (!res.applied) {
      return { dataUrl, originalBytes, compressedBytes: originalBytes, savedBytes: 0 };
    }
    const nextUrl = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(res.content)))}`;
    if (nextUrl.length >= originalBytes) {
      return { dataUrl, originalBytes, compressedBytes: originalBytes, savedBytes: 0 };
    }
    return {
      dataUrl: nextUrl,
      originalBytes,
      compressedBytes: nextUrl.length,
      savedBytes: originalBytes - nextUrl.length,
    };
  }

  if (dataUrl.startsWith("data:image/") && !dataUrl.startsWith("data:image/gif")) {
    try {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], "canvas-asset.png", { type: blob.type || "image/png" });
      const compressed = await compressImageFile(file, { preset });
      if (!compressed.applied) {
        return { dataUrl, originalBytes, compressedBytes: originalBytes, savedBytes: 0 };
      }
      const nextUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || dataUrl));
        reader.readAsDataURL(compressed.file);
      });
      if (nextUrl.length >= originalBytes) {
        return { dataUrl, originalBytes, compressedBytes: originalBytes, savedBytes: 0 };
      }
      return {
        dataUrl: nextUrl,
        originalBytes,
        compressedBytes: nextUrl.length,
        savedBytes: originalBytes - nextUrl.length,
      };
    } catch {
      return { dataUrl, originalBytes, compressedBytes: originalBytes, savedBytes: 0 };
    }
  }

  return { dataUrl, originalBytes, compressedBytes: originalBytes, savedBytes: 0 };
}
