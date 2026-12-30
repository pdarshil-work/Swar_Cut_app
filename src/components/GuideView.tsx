import { ArrowRight } from 'lucide-react';

interface GuideViewProps {
  onOpenEditor: () => void;
}

export function GuideView({ onOpenEditor }: GuideViewProps) {
  const steps = [
    {
      index: '01',
      title: 'Load your 1-minute video',
      body: 'Drop an MP4, MOV, or WebM clip (up to 150 MB) onto the monitor stage. You can also start with the built-in 12-second sample clip to test syncing and export right away.',
    },
    {
      index: '02',
      title: 'Import SRT, VTT, or plain text',
      body: 'Paste timed subtitles directly or upload an .srt/.vtt file. If you only have plain script sentences, SwarCut distributes timing automatically based on word count across your video length.',
    },
    {
      index: '03',
      title: 'Generate Indian voiceover & export MP4',
      body: 'Pick an Indian English, Hindi, or regional persona, adjust delivery tone, and generate voiced clips. In Audio Mix, duck original sound, optionally burn captions, and export a ready-to-share MP4 or standalone WAV.',
    },
  ];

  return (
    <main className="flex-1 overflow-y-auto px-4 md:px-8 py-10 max-w-4xl w-full mx-auto">
      <div className="mb-10">
        <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#F1F3F5] text-balance">
          From subtitles to synced Indian narration
        </h1>
        <p className="text-sm text-[#8B93A3] leading-relaxed mt-2 max-w-2xl">
          SwarCut aligns each generated voiceover clip to its subtitle window on the timeline and merges the finished stereo soundtrack straight into your video with FFmpeg.
        </p>
      </div>

      <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
        {steps.map((step) => (
          <section key={step.index} className="py-6 grid grid-cols-1 md:grid-cols-[72px_1fr] gap-2 md:gap-6">
            <span className="font-mono-tabular text-sm text-[#E87B24] font-medium">
              {step.index}.
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                {step.title}
              </h2>
              <p className="text-sm text-[#9BA3B4] leading-relaxed mt-1.5 max-w-2xl">
                {step.body}
              </p>
            </div>
          </section>
        ))}
      </div>

      <div className="mt-8 bg-[#11141A] border border-white/[0.08] rounded-lg p-5">
        <h2 className="text-sm font-semibold text-[#F1F3F5] mb-2">
          Tips for natural Indian pacing
        </h2>
        <ul className="text-xs text-[#9BA3B4] space-y-1.5 leading-relaxed list-disc pl-4">
          <li>Keep each subtitle cue around 8–16 words so the spoken cadence stays relaxed inside a 3–5 second slot.</li>
          <li>For Hindi or Hinglish scripts, select <span className="text-[#E2E5EC]">Rohan</span> or <span className="text-[#E2E5EC]">Ananya</span> with <span className="font-mono-tabular text-[#E2E5EC]">hi-IN</span>. Devanagari text gives the cleanest pronunciation.</li>
          <li>Enable <span className="text-[#E2E5EC]">Auto-fit voiceover pace</span> when exporting tight 1-minute reels so slightly longer lines never overlap the next cue.</li>
        </ul>
      </div>

      <div className="mt-8">
        <button
          type="button"
          onClick={onOpenEditor}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#E87B24] text-[#0B0D11] text-sm font-semibold hover:bg-[#F08A38] transition-colors cursor-pointer"
        >
          <span>Open Studio Editor</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
