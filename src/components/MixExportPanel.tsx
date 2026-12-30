import { CheckCircle2, Download, Loader2, Music, Video } from 'lucide-react';
import type { CaptionStyle, ExportResult, VideoAsset } from '../types';
import { formatBytes, formatDisplayTime } from '../utils/subtitles';

interface MixExportPanelProps {
  video: VideoAsset | null;
  readyCount: number;
  totalCues: number;
  originalVolume: number;
  voiceVolume: number;
  autoFitTempo: boolean;
  burnSubtitles: boolean;
  captionStyle: CaptionStyle;
  isExporting: boolean;
  exportResult: ExportResult | null;
  onOriginalVolumeChange: (val: number) => void;
  onVoiceVolumeChange: (val: number) => void;
  onAutoFitTempoChange: (val: boolean) => void;
  onBurnSubtitlesChange: (val: boolean) => void;
  onCaptionStyleChange: (style: CaptionStyle) => void;
  onExport: () => void;
  onPreviewExport: () => void;
}

export function MixExportPanel({
  video,
  readyCount,
  totalCues,
  originalVolume,
  voiceVolume,
  autoFitTempo,
  burnSubtitles,
  captionStyle,
  isExporting,
  exportResult,
  onOriginalVolumeChange,
  onVoiceVolumeChange,
  onAutoFitTempoChange,
  onBurnSubtitlesChange,
  onCaptionStyleChange,
  onExport,
  onPreviewExport,
}: MixExportPanelProps) {
  const canMerge = Boolean(video) && readyCount > 0 && !isExporting;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* Audio Levels */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="orig-vol" className="font-semibold text-[#D1D5DE]">
                Original Video Audio
              </label>
              <span className="font-mono-tabular text-[#8B93A3]">
                {originalVolume <= 0.01 ? 'Muted' : `${Math.round(originalVolume * 100)}%`}
              </span>
            </div>
            <input
              id="orig-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={originalVolume}
              onChange={(e) => onOriginalVolumeChange(Number(e.target.value))}
              className="w-full studio-slider"
            />
            <p className="text-[11px] text-[#6B7384] mt-1">
              Keep around 10–20% for soft background ambience, or set to 0% to fully replace.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="voice-vol" className="font-semibold text-[#D1D5DE]">
                Indian Voiceover Level
              </label>
              <span className="font-mono-tabular text-[#F6B27A]">
                {Math.round(voiceVolume * 100)}%
              </span>
            </div>
            <input
              id="voice-vol"
              type="range"
              min="0.3"
              max="1.6"
              step="0.05"
              value={voiceVolume}
              onChange={(e) => onVoiceVolumeChange(Number(e.target.value))}
              className="w-full studio-slider"
            />
          </div>
        </div>

        <hr className="border-white/[0.07]" />

        {/* Timing & Subtitles Options */}
        <div className="space-y-3.5">
          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <span className="block text-xs font-semibold text-[#D1D5DE]">
                Auto-fit voiceover pace
              </span>
              <span className="block text-[11px] text-[#6B7384] mt-0.5">
                Gently speeds up clips (max 1.45×) if spoken audio runs slightly past its subtitle slot.
              </span>
            </div>
            <input
              type="checkbox"
              checked={autoFitTempo}
              onChange={(e) => onAutoFitTempoChange(e.target.checked)}
              className="mt-1 accent-[#E87B24] w-4 h-4 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <span className="block text-xs font-semibold text-[#D1D5DE]">
                Burn subtitles into MP4
              </span>
              <span className="block text-[11px] text-[#6B7384] mt-0.5">
                Embeds styled captions directly onto video frames for social sharing.
              </span>
            </div>
            <input
              type="checkbox"
              checked={burnSubtitles}
              onChange={(e) => onBurnSubtitlesChange(e.target.checked)}
              className="mt-1 accent-[#E87B24] w-4 h-4 shrink-0"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold text-[#D1D5DE] mb-1.5">Caption Style</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0B0D11] border border-white/[0.08]">
              {(
                [
                  { id: 'broadcast', label: 'Broadcast' },
                  { id: 'box', label: 'Clean Box' },
                  { id: 'minimal', label: 'Minimal' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onCaptionStyleChange(opt.id)}
                  className={`py-1.5 px-2 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    captionStyle === opt.id
                      ? 'bg-[#1E232E] text-[#F1F3F5]'
                      : 'text-[#8B93A3] hover:text-[#D1D5DE]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Export Summary & Result Card */}
        {exportResult && (
          <div className="rounded-md bg-[#111C17] border border-[#22C55E]/35 p-3.5 space-y-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F1F3F5]">Export ready</p>
                <p className="text-[11px] font-mono-tabular text-[#9BA3B4] mt-0.5">
                  {formatDisplayTime(exportResult.duration)} · {formatBytes(exportResult.sizeBytes)} · MP4 (H.264/AAC)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={exportResult.url}
                download={exportResult.filename}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#E87B24] text-[#0B0D11] text-xs font-semibold hover:bg-[#F08A38] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download MP4</span>
              </a>
              <button
                type="button"
                onClick={onPreviewExport}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white/[0.08] text-[#E2E5EC] text-xs font-medium hover:bg-white/[0.14] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview</span>
              </button>
            </div>

            {exportResult.audioOnlyUrl && (
              <a
                href={exportResult.audioOnlyUrl}
                download
                className="inline-flex items-center gap-1.5 text-[11px] text-[#A8B0BF] hover:text-white transition-colors"
              >
                <Music className="w-3 h-3" aria-hidden="true" />
                <span>Download synced voiceover only (.wav)</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* Bottom Export Button */}
      <div className="p-4 border-t border-white/[0.07] bg-[#13171E] space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#8B93A3]">
          <span>Readiness</span>
          <span className="font-mono-tabular">
            {video ? 'Video ready' : 'No video'} · {readyCount}/{totalCues} voiced
          </span>
        </div>

        <button
          type="button"
          onClick={onExport}
          disabled={!canMerge}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#E87B24] text-[#0B0D11] text-sm font-semibold hover:bg-[#F08A38] transition-colors cursor-pointer disabled:opacity-45"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Merging Audio & Video…</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Merge & Export MP4</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
