import type { MouseEvent } from 'react';
import type { SubtitleCue, VideoAsset } from '../types';
import { computeFitTempo, formatDisplayTime } from '../utils/subtitles';

interface TimelineProps {
  video: VideoAsset | null;
  cues: SubtitleCue[];
  selectedCueId: string | null;
  currentTime: number;
  duration: number;
  autoFitTempo: boolean;
  onSeek: (time: number) => void;
  onSelectCue: (cue: SubtitleCue) => void;
}

export function Timeline({
  video,
  cues,
  selectedCueId,
  currentTime,
  duration,
  autoFitTempo,
  onSeek,
  onSelectCue,
}: TimelineProps) {
  const safeDuration = Math.max(1, duration);
  const playheadPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const tickStep = safeDuration <= 15 ? 2 : safeDuration <= 35 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = 0; t <= safeDuration; t += tickStep) {
    ticks.push(t);
  }

  const handleTrackClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * safeDuration);
  };

  return (
    <section
      aria-label="Multi-track timeline"
      className="bg-[#11141A] border border-white/[0.08] rounded-lg overflow-hidden shrink-0"
    >
      <div className="px-4 py-1.5 border-b border-white/[0.07] flex items-center justify-between text-xs text-[#8B93A3]">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#D1D5DE]">Timeline</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {cues.length} {cues.length === 1 ? 'cue' : 'cues'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {cues.filter((c) => c.audioStatus === 'ready').length} voiced
          </span>
        </div>
        <span className="font-mono-tabular text-[#E2E5EC]">
          Playhead {formatDisplayTime(currentTime)}
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[680px] grid grid-cols-[92px_1fr]">
          {/* Track Labels Column */}
          <div className="bg-[#0F1217] border-r border-white/[0.07] text-[11px] font-medium text-[#8B93A3] select-none">
            <div className="h-6 border-b border-white/[0.06] px-3 flex items-center">Time</div>
            <div className="h-8 border-b border-white/[0.06] px-3 flex items-center">Video</div>
            <div className="h-9 border-b border-white/[0.06] px-3 flex items-center">Subtitles</div>
            <div className="h-11 px-3 flex items-center text-[#F6B27A]">Voiceover</div>
          </div>

          {/* Track Lanes Area */}
          <div
            data-testid="timeline-lanes"
            className="relative cursor-pointer select-none overflow-hidden"
            onClick={handleTrackClick}
          >
            {/* Time Ruler */}
            <div className="relative h-6 border-b border-white/[0.06] bg-[#0F1217]">
              {ticks.map((t) => {
                const left = (t / safeDuration) * 100;
                const nearEnd = left > 90;
                return (
                  <div
                    key={t}
                    style={{ left: `${left}%` }}
                    className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                  >
                    <span
                      className={`font-mono-tabular text-[10px] text-[#6B7384] pt-0.5 whitespace-nowrap ${
                        nearEnd ? '-translate-x-full pr-1.5' : 'pl-1'
                      }`}
                    >
                      {formatDisplayTime(t).replace(/\.0$/, '')}
                    </span>
                    <span className="w-px h-1.5 bg-white/[0.15]" />
                  </div>
                );
              })}
            </div>

            {/* Video Track */}
            <div className="relative h-8 border-b border-white/[0.06] px-0.5 py-1">
              {video ? (
                <div
                  style={{ width: `${Math.min(100, (video.duration / safeDuration) * 100)}%` }}
                  className="h-full rounded bg-[#1E2634] border border-white/[0.12] px-2.5 flex items-center overflow-hidden"
                >
                  <span className="text-[11px] text-[#D1D5DE] truncate">
                    {video.filename} · {formatDisplayTime(video.duration)}
                  </span>
                </div>
              ) : (
                <div className="h-full rounded border border-dashed border-white/[0.1] px-2.5 flex items-center text-[11px] text-[#5D6575]">
                  Upload a video or load the sample clip above
                </div>
              )}
            </div>

            {/* Subtitle Blocks Track */}
            <div className="relative h-9 border-b border-white/[0.06] py-1">
              {cues.map((cue) => {
                const left = (cue.startTime / safeDuration) * 100;
                const width = Math.max(1.5, ((cue.endTime - cue.startTime) / safeDuration) * 100);
                const selected = cue.id === selectedCueId;
                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCue(cue);
                    }}
                    style={{ left: `${left}%`, width: `${Math.min(100 - left, width)}%` }}
                    title={cue.sceneLabel ? `${cue.sceneLabel}: ${cue.text}` : cue.text}
                    className={`absolute top-1 bottom-1 rounded px-2 text-left text-[11px] truncate transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#2A3345] border border-[#E87B24] text-white z-10'
                        : 'bg-[#191E28] border border-white/[0.1] text-[#B8C0CF] hover:bg-[#222936]'
                    }`}
                  >
                    {cue.text}
                  </button>
                );
              })}
            </div>

            {/* Voiceover Waveform Track */}
            <div className="relative h-11 py-1">
              {cues.map((cue) => {
                const slot = Math.max(0.4, cue.endTime - cue.startTime);
                const rawDur =
                  cue.audioDuration && cue.audioDuration > 0 ? cue.audioDuration : slot;
                const fitTempo =
                  autoFitTempo && cue.audioStatus === 'ready' && cue.audioDuration
                    ? computeFitTempo(cue.audioDuration, slot)
                    : 1;
                const effectiveDuration = rawDur / fitTempo;
                const left = (cue.startTime / safeDuration) * 100;
                const width = Math.max(1.5, (effectiveDuration / safeDuration) * 100);
                const isOverflow =
                  !autoFitTempo &&
                  cue.audioStatus === 'ready' &&
                  cue.audioDuration &&
                  cue.audioDuration > slot + 0.15;
                const selected = cue.id === selectedCueId;

                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCue(cue);
                    }}
                    style={{ left: `${left}%`, width: `${Math.min(100 - left, width)}%` }}
                    aria-label={`Voiceover clip: ${cue.text}`}
                    title={
                      fitTempo > 1.02
                        ? `Auto-fitted ${fitTempo.toFixed(2)}× to match subtitle window`
                        : undefined
                    }
                    className={`absolute top-1 bottom-1 rounded px-1.5 flex items-center gap-[2px] overflow-hidden transition-colors cursor-pointer ${
                      cue.audioStatus === 'ready'
                        ? isOverflow
                          ? 'bg-[#D97706]/25 border border-[#F59E0B]/70'
                          : selected
                            ? 'bg-[#E87B24]/30 border border-[#E87B24]'
                            : 'bg-[#E87B24]/20 border border-[#E87B24]/45 hover:bg-[#E87B24]/28'
                        : cue.audioStatus === 'generating'
                          ? 'bg-white/[0.08] border border-white/[0.2] animate-pulse'
                          : cue.audioStatus === 'error'
                            ? 'bg-[#DC2626]/20 border border-[#DC2626]/60'
                            : 'bg-white/[0.03] border border-dashed border-white/[0.1]'
                    }`}
                  >
                    {cue.audioStatus === 'ready' && cue.waveform && cue.waveform.length > 0 ? (
                      cue.waveform.map((peak, idx) => (
                        <span
                          key={idx}
                          style={{ height: `${Math.max(16, Math.round(peak * 96))}%` }}
                          className={`flex-1 min-w-[1px] rounded-[1px] ${
                            isOverflow ? 'bg-[#FBBF24]' : 'bg-[#F08A38]'
                          }`}
                        />
                      ))
                    ) : (
                      <span className="text-[10px] text-[#6B7384] truncate px-1">
                        {cue.audioStatus === 'generating'
                          ? 'Generating…'
                          : cue.audioStatus === 'error'
                            ? 'Error'
                            : 'Unvoiced'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#E87B24] z-20"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] bg-[#E87B24] rotate-45 -mt-1" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
