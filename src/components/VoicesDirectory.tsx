import { ArrowRight, Play, Square } from 'lucide-react';
import { VOICE_PERSONAS } from '../data/voices';
import type { VoicePersona } from '../types';

interface VoicesDirectoryProps {
  selectedVoiceId: string;
  auditioningVoiceId: string | null;
  onAuditionVoice: (persona: VoicePersona) => void;
  onUseVoice: (persona: VoicePersona) => void;
}

export function VoicesDirectory({
  selectedVoiceId,
  auditioningVoiceId,
  onAuditionVoice,
  onUseVoice,
}: VoicesDirectoryProps) {
  return (
    <main className="flex-1 overflow-y-auto px-4 md:px-8 py-8 max-w-6xl w-full mx-auto">
      <div className="mb-8 max-w-2xl">
        <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#F1F3F5] text-balance">
          Indian Voice Casting
        </h1>
        <p className="text-sm text-[#8B93A3] leading-relaxed mt-2">
          Choose a narrator tailored to Indian English, Hindi, Hinglish, or regional scripts. Preview any voice directly with live synthesis before generating your full timeline.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {VOICE_PERSONAS.map((persona) => {
          const isSelected = persona.id === selectedVoiceId;
          const isPlaying = auditioningVoiceId === persona.id;

          return (
            <article
              key={persona.id}
              className={`rounded-lg border p-5 flex flex-col justify-between gap-4 transition-colors ${
                isSelected
                  ? 'bg-[#E87B24]/[0.07] border-[#E87B24]/60'
                  : 'bg-[#11141A] border-white/[0.08] hover:border-white/[0.16]'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                    {persona.name}
                  </h2>
                  <span className="font-mono-tabular text-[11px] text-[#8B93A3]">
                    {persona.languageCode}
                  </span>
                </div>
                <p className="text-xs text-[#F6B27A] mt-0.5">{persona.role}</p>
                <p className="text-xs text-[#6B7384] mt-1">{persona.region} · {persona.gender}</p>

                <p className="mt-4 text-xs leading-relaxed text-[#C9CFD9] border-t border-white/[0.06] pt-3">
                  “{persona.sampleLine}”
                </p>
                <p className="mt-2.5 text-[11px] text-[#6B7384]">
                  Best for: {persona.bestFor}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onAuditionVoice(persona)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.07] text-xs font-medium text-[#E2E5EC] hover:bg-white/[0.13] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isPlaying ? (
                    <>
                      <Square className="w-3 h-3 fill-current text-[#E87B24]" aria-hidden="true" />
                      <span>Stop Preview</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current text-[#E87B24]" aria-hidden="true" />
                      <span>Audition</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onUseVoice(persona)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#E87B24] hover:text-[#F08A38] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isSelected ? 'Selected · Open Editor' : 'Use Voice'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
