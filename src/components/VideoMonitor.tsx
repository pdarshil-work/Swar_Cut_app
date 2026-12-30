import {
  Captions,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type DragEvent, type RefObject, useRef, useState } from 'react';
import type { CaptionStyle, SubtitleCue, VideoAsset } from '../types';
import { formatBytes, formatDisplayTime } from '../utils/subtitles';

interface VideoMonitorProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  video: VideoAsset | null;
  previewSrc: string | null;
  isExportPreview: boolean;
  isUploading: boolean;
  isLoadingSample: boolean;
  isPlaying: boolean;
  currentTime: number;
  timelineDuration: number;
  activeCue: SubtitleCue | null;
  showCaptions: boolean;
  captionStyle: CaptionStyle;
  muteOriginal: boolean;
  muteVoiceover: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onToggleCaptions: () => void;
  onToggleMuteOriginal: () => void;
  onToggleMuteVoiceover: () => void;
  onUploadFile: (file: File) => void;
  onLoadSample: () => void;
  onExitExportPreview: () => void;
}

export function VideoMonitor({
  videoRef,
  video,
  previewSrc,
  isExportPreview,
  isUploading,
  isLoadingSample,
  isPlaying,
  currentTime,
  timelineDuration,
  activeCue,
  showCaptions,
  captionStyle,
  muteOriginal,
  muteVoiceover,
  onTogglePlay,
  onSeek,
  onToggleCaptions,
  onToggleMuteOriginal,
  onToggleMuteVoiceover,
  onUploadFile,
  onLoadSample,
  onExitExportPreview,
}: VideoMonitorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const captionClass =
    captionStyle === 'box'
      ? 'bg-[#0B0D11]/85 px-4 py-1.5 rounded text-white text-sm md:text-base font-medium leading-snug'
      : captionStyle === 'minimal'
        ? 'text-white text-sm md:text-base font-medium drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] leading-snug'
        : 'text-white text-sm md:text-lg font-semibold [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_0_2px_rgba(0,0,0,1)] leading-snug';

  return (
    <section
      aria-label="Video preview monitor"
      className="flex flex-col bg-[#11141A] border border-white/[0.08] rounded-lg overflow-hidden h-full min-h-0"
    >
      {/* Monitor Header Bar */}
      <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between gap-4 text-xs text-[#8B93A3]">
        <div className="flex items-center gap-2 min-w-0">
          <Film className="w-3.5 h-3.5 text-[#8B93A3] shrink-0" aria-hidden="true" />
          {video ? (
            <span className="truncate text-[#E2E5EC] font-medium">
              {isExportPreview ? `Exported · ${video.filename}` : video.filename}
            </span>
          ) : (
            <span>No video loaded</span>
          )}
          {video && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">
                {video.width}×{video.height}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">
                {formatBytes(video.sizeBytes)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isExportPreview && (
            <button
              type="button"
              onClick={onExitExportPreview}
              className="text-[#E87B24] hover:text-[#F08A38] font-medium whitespace-nowrap cursor-pointer"
            >
              Back to draft
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mp4,.mov,.webm,.mkv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(f);
              e.target.value = '';
            }}
          />
          {video && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="text-[#A8B0BF] hover:text-white transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Replace video
            </button>
          )}
        </div>
      </div>

      {/* Stage Area */}
      <div
        className={`relative flex-1 min-h-[240px] lg:min-h-0 bg-[#07080B] flex items-center justify-center overflow-hidden ${
          isDragging ? 'ring-2 ring-inset ring-[#E87B24] bg-[#16120D]' : ''
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {previewSrc ? (
          <>
            <video
              ref={videoRef}
              src={previewSrc}
              playsInline
              preload="auto"
              onClick={onTogglePlay}
              data-testid="studio-video"
              className="w-full h-full object-contain cursor-pointer"
            />
            {showCaptions && activeCue && !isExportPreview && (
              <div className="pointer-events-none absolute inset-x-0 bottom-5 px-6 flex justify-center text-center">
                <p className={`max-w-[85%] ${captionClass}`}>{activeCue.text}</p>
              </div>
            )}
          </>
        ) : (
          <div className="px-6 py-10 flex flex-col items-center text-center max-w-md">
            <div className="w-12 h-12 rounded-lg bg-[#161A22] border border-white/[0.08] flex items-center justify-center mb-4">
              {isUploading || isLoadingSample ? (
                <Loader2 className="w-5 h-5 text-[#E87B24] animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-5 h-5 text-[#E87B24]" aria-hidden="true" />
              )}
            </div>
            <h1 className="font-display text-xl font-semibold text-[#F1F3F5] text-balance mb-2">
              Drop your 1-minute video here
            </h1>
            <p className="text-sm text-[#8B93A3] leading-relaxed mb-6">
              Upload an MP4, MOV, or WebM clip. Pair it with SRT or plain text subtitles to generate and merge synced Indian voiceovers.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || isLoadingSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#E87B24] text-[#0B0D11] text-sm font-semibold hover:bg-[#F08A38] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{isUploading ? 'Uploading…' : 'Upload Video'}</span>
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                disabled={isUploading || isLoadingSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-[#E2E5EC] text-sm font-medium hover:bg-white/[0.11] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-[#A8B0BF]" aria-hidden="true" />
                <span>{isLoadingSample ? 'Preparing sample…' : 'Try Sample Video'}</span>
              </button>
            </div>
            <p className="mt-4 text-xs text-[#6B7384]">Up to 150 MB · MP4, MOV, WebM, MKV</p>
          </div>
        )}
      </div>

      {/* Transport Controls Bar */}
      <div className="px-4 py-2.5 border-t border-white/[0.07] bg-[#13171E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 3))}
            aria-label="Seek backward 3 seconds"
            disabled={!previewSrc}
            className="w-8 h-8 rounded flex items-center justify-center text-[#A8B0BF] hover:text-white hover:bg-white/[0.07] disabled:opacity-35 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            disabled={!previewSrc}
            className="w-9 h-9 rounded-md bg-[#E87B24] text-[#0B0D11] flex items-center justify-center hover:bg-[#F08A38] disabled:opacity-35 disabled:bg-white/[0.1] disabled:text-white/50 transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(timelineDuration, currentTime + 3))}
            aria-label="Seek forward 3 seconds"
            disabled={!previewSrc}
            className="w-8 h-8 rounded flex items-center justify-center text-[#A8B0BF] hover:text-white hover:bg-white/[0.07] disabled:opacity-35 transition-colors cursor-pointer"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="ml-2 font-mono-tabular text-xs text-[#E2E5EC] whitespace-nowrap">
            <span>{formatDisplayTime(currentTime)}</span>
            <span className="text-[#6B7384] mx-1.5">/</span>
            <span className="text-[#8B93A3]">{formatDisplayTime(timelineDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onToggleCaptions}
            aria-pressed={showCaptions}
            aria-label="Toggle live subtitle preview"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border transition-colors cursor-pointer whitespace-nowrap ${
              showCaptions
                ? 'border-[#E87B24]/50 bg-[#E87B24]/15 text-[#F6B27A]'
                : 'border-white/[0.09] text-[#8B93A3] hover:text-white'
            }`}
          >
            <Captions className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Captions</span>
          </button>

          <button
            type="button"
            onClick={onToggleMuteOriginal}
            aria-pressed={muteOriginal}
            aria-label={muteOriginal ? 'Unmute original video audio' : 'Mute original video audio'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border transition-colors cursor-pointer whitespace-nowrap ${
              muteOriginal
                ? 'border-white/[0.09] text-[#6B7384]'
                : 'border-white/[0.09] text-[#D1D5DE] hover:text-white'
            }`}
          >
            {muteOriginal ? (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Original</span>
          </button>

          <button
            type="button"
            onClick={onToggleMuteVoiceover}
            aria-pressed={muteVoiceover}
            aria-label={muteVoiceover ? 'Unmute Indian voiceover' : 'Mute Indian voiceover'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border transition-colors cursor-pointer whitespace-nowrap ${
              muteVoiceover
                ? 'border-white/[0.09] text-[#6B7384]'
                : 'border-[#E87B24]/40 bg-[#E87B24]/10 text-[#F6B27A]'
            }`}
          >
            {muteVoiceover ? (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Voice</span>
          </button>
        </div>
      </div>
    </section>
  );
}
