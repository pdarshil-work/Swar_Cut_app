import { ChevronDown, Loader2, Play, Sparkles, Square } from 'lucide-react';
import { INDIAN_LANGUAGE_OPTIONS, VOICE_PERSONAS } from '../data/voices';
import type { TtsModelMode, VoicePersona } from '../types';

interface VoiceoverPanelProps {
  selectedVoice: VoicePersona;
  languageCode: string;
  stylePrompt: string;
  modelMode: TtsModelMode;
  humanize: boolean;
  cuesCount: number;
  readyCount: number;
  isGeneratingAll: boolean;
  generationProgress: { current: number; total: number } | null;
  auditioningVoiceId: string | null;
  onSelectVoice: (persona: VoicePersona) => void;
  onLanguageChange: (code: string) => void;
  onStyleChange: (style: string) => void;
  onModelModeChange: (mode: TtsModelMode) => void;
  onHumanizeChange: (val: boolean) => void;
  onAuditionVoice: (persona: VoicePersona) => void;
  onGenerateAll: () => void;
}

export function VoiceoverPanel({
  selectedVoice,
  languageCode,
  stylePrompt,
  modelMode,
  humanize,
  cuesCount,
  readyCount,
  isGeneratingAll,
  generationProgress,
  auditioningVoiceId,
  onSelectVoice,
  onLanguageChange,
  onStyleChange,
  onModelModeChange,
  onHumanizeChange,
  onAuditionVoice,
  onGenerateAll,
}: VoiceoverPanelProps) {
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {/* Persona Picker */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h2 className="text-xs font-semibold text-[#D1D5DE]">Indian Voice Persona</h2>
            <span className="text-[11px] text-[#8B93A3]">
              {selectedVoice.name} · {selectedVoice.gender}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {VOICE_PERSONAS.map((persona) => {
              const active = persona.id === selectedVoice.id;
              const isAuditioning = auditioningVoiceId === persona.id;
              return (
                <div
                  key={persona.id}
                  className={`rounded-md border p-2 transition-colors flex flex-col gap-1 ${
                    active
                      ? 'bg-[#E87B24]/12 border-[#E87B24]/80'
                      : 'bg-[#161A22] border-white/[0.07] hover:border-white/[0.16]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectVoice(persona)}
                    className="text-left w-full cursor-pointer focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#F1F3F5] leading-tight">
                        {persona.name}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-[#8B93A3]">
                        {persona.languageCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9BA3B4] truncate mt-0.5">{persona.role}</p>
                  </button>

                  <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                    <span className="text-[10px] text-[#6B7384] truncate">
                      {persona.region.split('·')[0].trim()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAuditionVoice(persona)}
                      aria-label={isAuditioning ? `Stop preview of ${persona.name}` : `Preview ${persona.name} voice`}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-[#F6B27A] hover:text-white cursor-pointer shrink-0"
                    >
                      {isAuditioning ? (
                        <>
                          <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                          <span>Sample</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Language / Accent */}
        <div>
          <label htmlFor="language-select" className="block text-xs font-semibold text-[#D1D5DE] mb-1">
            Accent & Language
          </label>
          <div className="relative">
            <select
              id="language-select"
              value={languageCode}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="w-full h-8 appearance-none rounded-md bg-[#161A22] border border-white/[0.1] pl-3 pr-9 text-xs text-[#F1F3F5] focus:outline-none focus:border-[#E87B24] cursor-pointer"
            >
              {INDIAN_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-[#161A22]">
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-[#8B93A3] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Model Quality Toggle */}
        <div>
          <span className="block text-xs font-semibold text-[#D1D5DE] mb-1">Voice Engine</span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0B0D11] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onModelModeChange('standard')}
              className={`py-1 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                modelMode === 'standard'
                  ? 'bg-[#1E232E] text-[#F1F3F5]'
                  : 'text-[#8B93A3] hover:text-[#D1D5DE]'
              }`}
            >
              Standard Fast
            </button>
            <button
              type="button"
              onClick={() => onModelModeChange('studio')}
              className={`py-1 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                modelMode === 'studio'
                  ? 'bg-[#1E232E] text-[#F1F3F5]'
                  : 'text-[#8B93A3] hover:text-[#D1D5DE]'
              }`}
            >
              Studio Expressive
            </button>
          </div>
        </div>

        {/* Human Touch Toggle */}
        <label className="flex items-start justify-between gap-3 rounded-md bg-[#161A22] border border-white/[0.08] px-3 py-2 cursor-pointer">
          <div className="min-w-0">
            <span className="block text-xs font-semibold text-[#F1F3F5]">
              Human touch mastering
            </span>
            <span className="block text-[11px] text-[#8B93A3] leading-snug mt-0.5">
              Natural breath pauses, per-scene mood shifts, and warm studio mic EQ.
            </span>
          </div>
          <input
            type="checkbox"
            checked={humanize}
            onChange={(e) => onHumanizeChange(e.target.checked)}
            className="mt-1 accent-[#E87B24] w-4 h-4 shrink-0"
          />
        </label>

        {/* Delivery Direction */}
        <div>
          <label htmlFor="style-prompt" className="block text-xs font-semibold text-[#D1D5DE] mb-1">
            Base Voice Direction
          </label>
          <textarea
            id="style-prompt"
            rows={2}
            value={stylePrompt}
            onChange={(e) => onStyleChange(e.target.value)}
            placeholder="Describe accent, pace, warmth, and energy..."
            className="w-full rounded-md bg-[#161A22] border border-white/[0.1] px-3 py-1.5 text-xs leading-relaxed text-[#E2E5EC] placeholder-[#5D6575] focus:outline-none focus:border-[#E87B24] resize-none"
          />
        </div>
      </div>

      {/* Bottom Sticky Action */}
      <div className="px-4 py-3 border-t border-white/[0.07] bg-[#13171E] space-y-2 shrink-0">
        {generationProgress && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-[#A8B0BF]">
              <span>Generating cue audio…</span>
              <span className="font-mono-tabular">
                {generationProgress.current} / {generationProgress.total}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                style={{
                  width: `${Math.round(
                    (generationProgress.current / Math.max(1, generationProgress.total)) * 100
                  )}%`,
                }}
                className="h-full bg-[#E87B24] transition-all duration-200"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onGenerateAll}
          disabled={isGeneratingAll || cuesCount === 0}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#E87B24] text-[#0B0D11] text-sm font-semibold hover:bg-[#F08A38] transition-colors cursor-pointer disabled:opacity-50"
        >
          {isGeneratingAll ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Generating Voiceovers…</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {readyCount === cuesCount && cuesCount > 0
                  ? 'Regenerate All Voiceovers'
                  : `Generate Voiceover (${cuesCount} ${cuesCount === 1 ? 'cue' : 'cues'})`}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
