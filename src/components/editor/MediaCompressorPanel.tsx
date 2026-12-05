"use client";

import { useRef, useState } from "react";
import {
  Minimize2,
  Upload,
  Download,
  Image as ImageIcon,
  Film,
  Sparkles,
  CheckCircle2,
  Loader2,
  Plus,
  Zap,
} from "lucide-react";
import {
  COMPRESSION_PRESETS,
  compressUploadAsset,
  type CompressedAssetResult,
  type CompressionPresetId,
} from "@/lib/client-compressor";
import { formatBytes } from "@/lib/svg-compressor";

interface MediaCompressorPanelProps {
  onUploadCompressed?: (result: CompressedAssetResult) => Promise<void> | void;
  onOptimizeCanvas?: (preset: CompressionPresetId) => Promise<{
    scannedCount: number;
    optimizedCount: number;
    savedBytes: number;
  }>;
  compact?: boolean;
}

export function MediaCompressorPanel({
  onUploadCompressed,
  onOptimizeCanvas,
  compact = false,
}: MediaCompressorPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preset, setPreset] = useState<CompressionPresetId>("balanced");
  const [imageFormat, setImageFormat] = useState<"auto" | "webp" | "jpeg" | "png">("auto");
  const [maxDimension, setMaxDimension] = useState<number>(1400);
  const [qualityPct, setQualityPct] = useState<number>(78);
  const [videoHeight, setVideoHeight] = useState<number>(720);
  const [videoBitrate, setVideoBitrate] = useState<number>(900);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; stage: string } | null>(null);
  const [result, setResult] = useState<CompressedAssetResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canvasOptBusy, setCanvasOptBusy] = useState(false);
  const [canvasOptSummary, setCanvasOptSummary] = useState<string | null>(null);

  function applyPreset(id: CompressionPresetId) {
    setPreset(id);
    const cfg = COMPRESSION_PRESETS[id];
    setMaxDimension(cfg.imageMaxDimension);
    setQualityPct(Math.round(cfg.imageQuality * 100));
    setVideoHeight(cfg.videoMaxHeight);
    setVideoBitrate(cfg.videoBitrateKbps);
  }

  async function handleFilePicked(file: File | undefined) {
    if (!file) return;
    setError(null);
    setResult(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    setBusy(true);
    setProgress({ percent: 5, stage: "Inspecting file…" });

    try {
      const res = await compressUploadAsset(file, {
        preset,
        maxDimension,
        quality: qualityPct / 100,
        imageFormat,
        videoMaxHeight: videoHeight,
        videoBitrateKbps: videoBitrate,
        forceVideoReencode: true,
        onProgress: (percent, stage) => setProgress({ percent, stage }),
      });

      setResult(res);
      if (res.kind === "image" || res.kind === "svg" || res.kind === "video") {
        setPreviewUrl(URL.createObjectURL(res.file));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compress file");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function handleDownload() {
    if (!result) return;
    const url = URL.createObjectURL(result.file);
    const a = document.createElement("a");
    a.href = url;
    a.download = result.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleAddToLibrary() {
    if (!result || !onUploadCompressed) return;
    setUploading(true);
    setError(null);
    try {
      await onUploadCompressed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload compressed asset");
    } finally {
      setUploading(false);
    }
  }

  async function runCanvasBatchOptimize() {
    if (!onOptimizeCanvas) return;
    setCanvasOptBusy(true);
    setCanvasOptSummary(null);
    try {
      const stats = await onOptimizeCanvas(preset);
      if (stats.optimizedCount === 0) {
        setCanvasOptSummary(`Scanned ${stats.scannedCount} embedded assets — already lightweight!`);
      } else {
        setCanvasOptSummary(
          `Optimized ${stats.optimizedCount} canvas assets · Saved ${formatBytes(stats.savedBytes)}`,
        );
      }
    } finally {
      setCanvasOptBusy(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Intro Banner */}
      <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-amber-50/40 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Minimize2 className="h-4 w-4 text-violet-700" />
            <span className="text-xs font-bold text-stone-900">
              Image · Video · Element Compressor
            </span>
          </div>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-800">
            Save Server Storage
          </span>
        </div>
        <p className="text-[11px] text-stone-600 leading-snug">
          Shrink heavy photos, MP4/MOV/WebM videos, and SVG vector elements before storing on the server.
        </p>
      </div>

      {/* Preset Selector */}
      <div className="space-y-1.5">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Compression Profile
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {(["compact", "balanced", "high"] as CompressionPresetId[]).map((id) => {
            const cfg = COMPRESSION_PRESETS[id];
            const active = preset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                className={`rounded-xl border px-2 py-1.5 text-center transition-all cursor-pointer ${
                  active
                    ? "border-violet-600 bg-violet-600 text-white shadow-xs"
                    : "border-stone-200 bg-white text-stone-700 hover:border-violet-300"
                }`}
              >
                <div className="text-[11px] font-bold leading-tight">{cfg.id === "compact" ? "Compact" : cfg.id === "balanced" ? "Balanced" : "HD"}</div>
                <div className={`text-[9px] mt-0.5 ${active ? "text-violet-100" : "text-stone-400"}`}>
                  {cfg.imageMaxDimension}px · {Math.round(cfg.imageQuality * 100)}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Advanced Sliders */}
      {!compact && (
        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-2.5 space-y-2.5 text-[11px]">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-stone-500 mb-1">
                Image Format
              </label>
              <select
                value={imageFormat}
                onChange={(e) => setImageFormat(e.target.value as "auto" | "webp" | "jpeg" | "png")}
                className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-800"
              >
                <option value="auto">Smart Auto (WebP / JPG)</option>
                <option value="webp">WebP (Smallest)</option>
                <option value="jpeg">JPEG</option>
                <option value="png">PNG</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-stone-500 mb-1">
                Max Image Size ({maxDimension}px)
              </label>
              <select
                value={maxDimension}
                onChange={(e) => setMaxDimension(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-800"
              >
                <option value={800}>800 px (Fast)</option>
                <option value={1200}>1200 px (Card)</option>
                <option value={1400}>1400 px (Balanced)</option>
                <option value={1920}>1920 px (Full HD)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10px] font-semibold text-stone-600 mb-0.5">
              <span>Image Quality</span>
              <span>{qualityPct}%</span>
            </div>
            <input
              type="range"
              min={30}
              max={95}
              value={qualityPct}
              onChange={(e) => setQualityPct(Number(e.target.value))}
              className="w-full accent-violet-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-200/70">
            <div>
              <label className="block text-[10px] font-semibold text-stone-500 mb-1">
                Video Resolution
              </label>
              <select
                value={videoHeight}
                onChange={(e) => setVideoHeight(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-800"
              >
                <option value={360}>360p (Ultra Small)</option>
                <option value={480}>480p (Compact)</option>
                <option value={720}>720p (HD WebM)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-stone-500 mb-1">
                Video Bitrate
              </label>
              <select
                value={videoBitrate}
                onChange={(e) => setVideoBitrate(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-800"
              >
                <option value={450}>450 kbps</option>
                <option value={900}>900 kbps</option>
                <option value={1500}>1.5 Mbps</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Drop / Select File Trigger */}
      <input
        ref={inputRef}
        type="file"
        accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.mp4,.mov,.webm,image/*,video/mp4,video/quicktime,video/webm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void handleFilePicked(f);
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="w-full rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/40 hover:bg-violet-50 hover:border-violet-500 p-4 text-center transition-all cursor-pointer disabled:opacity-60"
      >
        {busy ? (
          <div className="space-y-2">
            <Loader2 className="h-5 w-5 animate-spin text-violet-700 mx-auto" />
            <p className="text-xs font-bold text-violet-900">{progress?.stage || "Compressing…"}</p>
            {progress && (
              <div className="h-1.5 w-full rounded-full bg-violet-200 overflow-hidden">
                <div
                  className="h-full bg-violet-600 transition-all"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-center gap-2 text-violet-700">
              <ImageIcon className="h-4 w-4" />
              <Film className="h-4 w-4" />
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="text-xs font-bold text-stone-800">
              Select Image, Video or SVG Element to Compress
            </p>
            <p className="text-[10px] text-stone-500">
              PNG · JPG · WebP · GIF · MP4 · MOV · WebM · SVG
            </p>
          </div>
        )}
      </button>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Compression Result Card */}
      {result && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="truncate text-xs font-bold text-stone-900">{result.file.name}</span>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
              {result.savedPercent > 0 ? `-${result.savedPercent}%` : result.format}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white p-2 border border-emerald-100 text-center">
            <div>
              <div className="text-[9px] font-semibold uppercase text-stone-400">Before</div>
              <div className="text-xs font-bold text-stone-700 line-through decoration-rose-400">
                {formatBytes(result.originalBytes)}
              </div>
            </div>
            <div>
              <div className="text-[9px] font-semibold uppercase text-stone-400">After</div>
              <div className="text-xs font-bold text-emerald-700">
                {formatBytes(result.compressedBytes)}
              </div>
            </div>
            <div>
              <div className="text-[9px] font-semibold uppercase text-stone-400">Saved</div>
              <div className="text-xs font-bold text-violet-700">
                {formatBytes(result.savedBytes)}
              </div>
            </div>
          </div>

          {result.note && (
            <p className="text-[10px] text-emerald-900/80 font-medium">{result.note}</p>
          )}

          {previewUrl && (result.kind === "image" || result.kind === "svg") && (
            <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white max-h-32 flex items-center justify-center p-1">
              <img src={previewUrl} alt="Compressed preview" className="max-h-28 object-contain" />
            </div>
          )}

          {previewUrl && result.kind === "video" && (
            <video
              src={previewUrl}
              controls
              muted
              playsInline
              className="w-full max-h-36 rounded-xl border border-emerald-200 bg-black"
            />
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {onUploadCompressed && (
              <button
                type="button"
                onClick={handleAddToLibrary}
                disabled={uploading}
                className="flex items-center justify-center gap-1 rounded-xl bg-violet-700 hover:bg-violet-800 px-2.5 py-2 text-[11px] font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Add to Canvas</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              className={`flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-2.5 py-2 text-[11px] font-bold text-stone-800 transition-colors cursor-pointer ${
                onUploadCompressed ? "" : "col-span-2"
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>
      )}

      {/* Batch Optimize Template Canvas Assets */}
      {onOptimizeCanvas && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
            <Zap className="h-3.5 w-3.5 text-amber-600" />
            <span>Optimize Template Elements</span>
          </div>
          <p className="text-[10px] text-amber-900/80 leading-snug">
            Compress embedded photos and SVG ornaments across all invitation pages to speed up guest loading.
          </p>
          <button
            type="button"
            onClick={runCanvasBatchOptimize}
            disabled={canvasOptBusy}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 py-2 text-[11px] font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            {canvasOptBusy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Compressing Canvas Assets…</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                <span>Compress All Canvas Elements</span>
              </>
            )}
          </button>
          {canvasOptSummary && (
            <p className="text-[10px] font-bold text-emerald-800 bg-emerald-100/80 rounded-lg px-2 py-1">
              {canvasOptSummary}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
