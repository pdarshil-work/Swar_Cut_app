import {
  Download,
  FileText,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { PROTOTYPE_KART_PRESETS } from '../data/prototypeKartPresets';
import type { ScriptPreset, SubtitleCue } from '../types';
import { countWords, cuesToSrt, formatDisplayTime } from '../utils/subtitles';

interface SubtitlesPanelProps {
  cues: SubtitleCue[];
  activePresetId: string | null;
  selectedCueId: string | null;
  videoDuration: number;
  playingCueId: string | null;
  onSelectCue: (cue: SubtitleCue) => void;
  onSelectPreset: (preset: ScriptPreset) => void;
  onUpdateCue: (
    id: string,
    patch: Partial<Pick<SubtitleCue, 'startTime' | 'endTime' | 'text' | 'sceneDirection' | 'speechText'>>
  ) => void;
  onDeleteCue: (id: string) => void;
  onAddCue: () => void;
  onImportRaw: (raw: string) => void;
  onGenerateSingleCue: (cue: SubtitleCue) => void;
  onTogglePlayCue: (cue: SubtitleCue) => void;
}

export function SubtitlesPanel({
  cues,
  activePresetId,
  selectedCueId,
  videoDuration,
  playingCueId,
  onSelectCue,
  onSelectPreset,
  onUpdateCue,
  onDeleteCue,
  onAddCue,
  onImportRaw,
  onGenerateSingleCue,
  onTogglePlayCue,
}: SubtitlesPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportBox, setShowImportBox] = useState(false);
  const [draftText, setDraftText] = useState('');

  const totalWords = countWords(cues);

  const handleFileUpload = async (file: File) => {
    const text = await file.text();
    onImportRaw(text);
    setShowImportBox(false);
  };

  const handleDownloadSrt = () => {
    const srt = cuesToSrt(cues);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'swarcut-subtitles.srt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePasteImport = () => {
    if (!draftText.trim()) return;
    onImportRaw(draftText);
    setDraftText('');
    setShowImportBox(false);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Prototype Kart Scene-by-Scene Presets */}
      <div className="px-4 pt-3 pb-2.5 border-b border-white/[0.07] bg-[#0F1217] space-y-2 shrink-0">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#D1D5DE]">Prototype Kart Scripts</span>
          <span className="text-[#6B7384]">Scene-by-scene direction</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PROTOTYPE_KART_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                title={preset.subtitle}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border transition-colors cursor-pointer truncate ${
                  active
                    ? 'bg-[#E87B24]/18 border-[#E87B24]/70 text-[#F6B27A]'
                    : 'bg-[#161A22] border-white/[0.08] text-[#B8C0CF] hover:border-white/[0.18] hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Action Bar */}
      <div className="px-4 py-2.5 border-b border-white/[0.07] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2 text-xs text-[#8B93A3]">
          <span className="font-mono-tabular">
            {cues.length} {cues.length === 1 ? 'scene' : 'scenes'} · {totalWords} words
          </span>
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".srt,.vtt,.txt,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.11] text-[#D1D5DE] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3 h-3" aria-hidden="true" />
              <span>File</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImportBox((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                showImportBox
                  ? 'bg-[#E87B24]/20 text-[#F6B27A]'
                  : 'bg-white/[0.06] hover:bg-white/[0.11] text-[#D1D5DE]'
              }`}
            >
              <FileText className="w-3 h-3" aria-hidden="true" />
              <span>Paste SRT</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSrt}
              disabled={cues.length === 0}
              aria-label="Download SRT subtitle file"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.11] text-[#D1D5DE] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {showImportBox && (
          <div className="space-y-2 pt-1">
            <label htmlFor="subtitle-import-input" className="sr-only">
              Paste SRT, WebVTT, or plain text script
            </label>
            <textarea
              id="subtitle-import-input"
              rows={4}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={`Paste SRT/VTT timestamps or plain script lines.\nPlain text is auto-timed across ${Math.round(videoDuration)}s.`}
              className="w-full rounded-md bg-[#0B0D11] border border-white/[0.12] px-3 py-2 text-xs font-mono text-[#E2E5EC] placeholder-[#5D6575] focus:outline-none focus:border-[#E87B24] resize-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportBox(false)}
                className="px-2.5 py-1 text-xs text-[#8B93A3] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePasteImport}
                disabled={!draftText.trim()}
                className="px-3 py-1 rounded bg-[#E87B24] text-[#0B0D11] text-xs font-semibold hover:bg-[#F08A38] disabled:opacity-40 cursor-pointer"
              >
                Import Cues
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cue Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
        {cues.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-[#A8B0BF] mb-1">No subtitles yet</p>
            <p className="text-xs text-[#6B7384] mb-4">
              Choose a Prototype Kart script above, upload an SRT file, or add a scene manually.
            </p>
            <button
              type="button"
              onClick={onAddCue}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.08] text-xs font-medium text-[#E2E5EC] hover:bg-white/[0.14] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add First Cue</span>
            </button>
          </div>
        ) : (
          cues.map((cue, index) => {
            const selected = cue.id === selectedCueId;
            const slot = Math.max(0.2, cue.endTime - cue.startTime);
            const overflow =
              cue.audioStatus === 'ready' && cue.audioDuration && cue.audioDuration > slot + 0.15
                ? cue.audioDuration - slot
                : 0;
            const isCuePlaying = playingCueId === cue.id;

            return (
              <div
                key={cue.id}
                onClick={() => onSelectCue(cue)}
                className={`px-4 py-2.5 transition-colors ${
                  selected ? 'bg-[#191E28]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#8B93A3] min-w-0">
                    <span className="text-[#F6B27A] font-medium truncate">
                      {cue.sceneLabel || `#${index + 1}`}
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      aria-label={`Cue ${index + 1} start seconds`}
                      value={Number(cue.startTime.toFixed(1))}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val >= 0) {
                          onUpdateCue(cue.id, {
                            startTime: val,
                            endTime: Math.max(val + 0.5, cue.endTime),
                          });
                        }
                      }}
                      className="w-14 bg-[#0B0D11] border border-white/[0.08] rounded px-1.5 py-0.5 text-[10px] text-[#E2E5EC] text-center focus:outline-none focus:border-[#E87B24] shrink-0"
                    />
                    <span aria-hidden="true">→</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      aria-label={`Cue ${index + 1} end seconds`}
                      value={Number(cue.endTime.toFixed(1))}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val > cue.startTime + 0.2) {
                          onUpdateCue(cue.id, { endTime: val });
                        }
                      }}
                      className="w-14 bg-[#0B0D11] border border-white/[0.08] rounded px-1.5 py-0.5 text-[10px] text-[#E2E5EC] text-center focus:outline-none focus:border-[#E87B24] shrink-0"
                    />
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {cue.audioStatus === 'ready' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePlayCue(cue);
                        }}
                        aria-label={isCuePlaying ? `Stop cue ${index + 1}` : `Play cue ${index + 1}`}
                        className="w-6 h-6 rounded flex items-center justify-center text-[#F6B27A] hover:bg-[#E87B24]/20 cursor-pointer"
                      >
                        {isCuePlaying ? (
                          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onGenerateSingleCue(cue);
                      }}
                      disabled={cue.audioStatus === 'generating' || !cue.text.trim()}
                      aria-label={`Generate voiceover for cue ${index + 1}`}
                      className="w-6 h-6 rounded flex items-center justify-center text-[#9BA3B4] hover:text-white hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
                    >
                      {cue.audioStatus === 'generating' ? (
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCue(cue.id);
                      }}
                      aria-label={`Delete cue ${index + 1}`}
                      className="w-6 h-6 rounded flex items-center justify-center text-[#6B7384] hover:text-[#EF4444] hover:bg-[#EF4444]/10 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  aria-label={`Subtitle text for cue ${index + 1}`}
                  value={cue.text}
                  onChange={(e) => onUpdateCue(cue.id, { text: e.target.value })}
                  className="w-full bg-transparent text-xs leading-snug text-[#E8EBF0] placeholder-[#5D6575] focus:outline-none focus:bg-[#0B0D11] rounded px-1.5 py-0.5 -mx-1.5 resize-none"
                />

                {/* Editable per-scene human vocal direction */}
                {selected && (
                  <div className="mt-1.5">
                    <label
                      htmlFor={`dir-${cue.id}`}
                      className="block text-[10px] text-[#8B93A3] mb-0.5"
                    >
                      Human tone direction for this scene
                    </label>
                    <input
                      id={`dir-${cue.id}`}
                      type="text"
                      value={cue.sceneDirection ?? ''}
                      onChange={(e) => onUpdateCue(cue.id, { sceneDirection: e.target.value })}
                      placeholder="e.g. Warm smile, natural pause before the CTA..."
                      className="w-full bg-[#0B0D11] border border-white/[0.1] rounded px-2 py-1 text-[11px] text-[#D1D5DE] placeholder-[#5D6575] focus:outline-none focus:border-[#E87B24]"
                    />
                  </div>
                )}

                <div className="mt-1 flex items-center justify-between text-[11px]">
                  {cue.audioStatus === 'ready' ? (
                    <span className={overflow > 0 ? 'text-[#FBBF24]' : 'text-[#86EFAC]'}>
                      Ready · {formatDisplayTime(cue.audioDuration ?? 0)}
                      {overflow > 0 ? ` (+${overflow.toFixed(1)}s auto-fit)` : ''}
                    </span>
                  ) : cue.audioStatus === 'generating' ? (
                    <span className="text-[#A8B0BF]">Generating human voiceover…</span>
                  ) : cue.audioStatus === 'error' ? (
                    <span className="text-[#F87171] truncate">{cue.audioError || 'Generation failed'}</span>
                  ) : (
                    <span className="text-[#6B7384] truncate">
                      {!selected && cue.sceneDirection ? cue.sceneDirection : 'Not voiced yet'}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Cue Footer */}
      <div className="px-3 py-2.5 border-t border-white/[0.07] bg-[#13171E] shrink-0">
        <button
          type="button"
          onClick={onAddCue}
          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md border border-dashed border-white/[0.15] text-xs font-medium text-[#D1D5DE] hover:border-[#E87B24]/60 hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add Scene Cue</span>
        </button>
      </div>
    </div>
  );
}
