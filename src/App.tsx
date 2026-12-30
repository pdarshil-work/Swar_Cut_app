import { AlertCircle, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GuideView } from './components/GuideView';
import { Header } from './components/Header';
import { MixExportPanel } from './components/MixExportPanel';
import { SubtitlesPanel } from './components/SubtitlesPanel';
import { Timeline } from './components/Timeline';
import { VideoMonitor } from './components/VideoMonitor';
import { VoiceoverPanel } from './components/VoiceoverPanel';
import { VoicesDirectory } from './components/VoicesDirectory';
import { PROTOTYPE_KART_PRESETS } from './data/prototypeKartPresets';
import { DEFAULT_SAMPLE_SRT, VOICE_PERSONAS } from './data/voices';
import type {
  ActiveInspectorTab,
  ActiveNavView,
  CaptionStyle,
  ExportResult,
  ScriptPreset,
  SubtitleCue,
  TtsModelMode,
  VideoAsset,
  VoicePersona,
} from './types';
import {
  getActiveCue,
  getTimelineDuration,
  parseSubtitleInput,
} from './utils/subtitles';

function presetToCues(preset: ScriptPreset): SubtitleCue[] {
  return preset.cues.map((c, idx) => ({
    id: `${preset.id}-${idx + 1}`,
    startTime: c.startTime,
    endTime: c.endTime,
    text: c.text,
    sceneLabel: c.sceneLabel,
    sceneDirection: c.sceneDirection,
    speechText: c.speechText,
    audioStatus: 'idle',
  }));
}

interface ExtendedVideoAsset extends VideoAsset {
  storedFilename: string;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveNavView>('editor');
  const [activeTab, setActiveTab] = useState<ActiveInspectorTab>('voiceover');

  const [video, setVideo] = useState<ExtendedVideoAsset | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  const [activePresetId, setActivePresetId] = useState<string | null>(
    PROTOTYPE_KART_PRESETS[0].id
  );
  const [cues, setCues] = useState<SubtitleCue[]>(() =>
    presetToCues(PROTOTYPE_KART_PRESETS[0])
  );
  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);

  // Voice settings — default to warm human Hinglish founder on Studio Expressive engine
  const [selectedVoice, setSelectedVoice] = useState<VoicePersona>(VOICE_PERSONAS[0]);
  const [languageCode, setLanguageCode] = useState(VOICE_PERSONAS[0].languageCode);
  const [stylePrompt, setStylePrompt] = useState(VOICE_PERSONAS[0].stylePrompt);
  const [modelMode, setModelMode] = useState<TtsModelMode>('studio');
  const [humanize, setHumanize] = useState(true);

  // Mix & export settings
  const [originalVolume, setOriginalVolume] = useState(0.15);
  const [voiceVolume, setVoiceVolume] = useState(1.0);
  const [autoFitTempo, setAutoFitTempo] = useState(true);
  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>('broadcast');
  const [showCaptions, setShowCaptions] = useState(true);
  const [muteOriginal, setMuteOriginal] = useState(false);
  const [muteVoiceover, setMuteVoiceover] = useState(false);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isExportPreview, setIsExportPreview] = useState(false);

  // Async states
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [generationProgress, setGenerationProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportPreviewUrl, setExportPreviewUrl] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Audition / single cue audio preview
  const [auditioningVoiceId, setAuditioningVoiceId] = useState<string | null>(null);
  const [playingCueId, setPlayingCueId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const auditionCacheRef = useRef<Map<string, string>>(new Map());

  // Synced video + voiceover monitor refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const activeSyncAudioRef = useRef<{ cueId: string; audio: HTMLAudioElement } | null>(null);

  const timelineDuration = useMemo(
    () => getTimelineDuration(video?.duration, cues),
    [video?.duration, cues]
  );

  const activeCue = useMemo(() => getActiveCue(cues, currentTime), [cues, currentTime]);
  const readyCount = useMemo(
    () => cues.filter((c) => c.audioStatus === 'ready' && c.audioId).length,
    [cues]
  );

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setAuditioningVoiceId(null);
    setPlayingCueId(null);
  }, []);

  const stopSyncedVoiceAudio = useCallback(() => {
    if (activeSyncAudioRef.current) {
      activeSyncAudioRef.current.audio.pause();
      activeSyncAudioRef.current = null;
    }
  }, []);

  // Keep <video> element volume synced with ducking / mute settings
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isExportPreview) {
      el.volume = 1;
      el.muted = muteOriginal && muteVoiceover;
    } else {
      el.muted = muteOriginal;
      el.volume = Math.min(1, Math.max(0, originalVolume));
    }
  }, [originalVolume, muteOriginal, muteVoiceover, isExportPreview, video]);

  // Sync voiceover cue audio with video playhead
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const handleTimeUpdate = () => {
      const t = el.currentTime;
      setCurrentTime(t);

      if (isExportPreview || muteVoiceover || el.paused) {
        return;
      }

      const cueNow = getActiveCue(cues, t);
      if (cueNow && cueNow.audioStatus === 'ready' && cueNow.audioUrl) {
        const current = activeSyncAudioRef.current;
        if (!current || current.cueId !== cueNow.id) {
          stopSyncedVoiceAudio();
          const audio = new Audio(cueNow.audioUrl);
          audio.volume = Math.min(1, Math.max(0, voiceVolume));
          const offset = Math.max(0, t - cueNow.startTime);
          if (offset > 0.08 && offset < (cueNow.audioDuration ?? 60)) {
            audio.currentTime = offset;
          }
          activeSyncAudioRef.current = { cueId: cueNow.id, audio };
          void audio.play().catch(() => {});
        } else {
          current.audio.volume = Math.min(1, Math.max(0, voiceVolume));
        }
      } else if (activeSyncAudioRef.current) {
        const runningCue = cues.find((c) => c.id === activeSyncAudioRef.current?.cueId);
        if (!runningCue || t < runningCue.startTime || t > runningCue.endTime + 0.4) {
          stopSyncedVoiceAudio();
        }
      }
    };

    const handlePlay = () => {
      stopPreviewAudio();
      setIsPlaying(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
      stopSyncedVoiceAudio();
    };

    const handleEnded = () => {
      setIsPlaying(false);
      stopSyncedVoiceAudio();
    };

    el.addEventListener('timeupdate', handleTimeUpdate);
    el.addEventListener('play', handlePlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);

    return () => {
      el.removeEventListener('timeupdate', handleTimeUpdate);
      el.removeEventListener('play', handlePlay);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handleEnded);
    };
  }, [cues, isExportPreview, muteVoiceover, voiceVolume, stopPreviewAudio, stopSyncedVoiceAudio]);

  // Keep synced audio updated when voice volume slider changes mid-play
  useEffect(() => {
    if (muteVoiceover) {
      stopSyncedVoiceAudio();
    } else if (activeSyncAudioRef.current) {
      activeSyncAudioRef.current.audio.volume = Math.min(1, Math.max(0, voiceVolume));
    }
  }, [muteVoiceover, voiceVolume, stopSyncedVoiceAudio]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopPreviewAudio();
      stopSyncedVoiceAudio();
    };
  }, [stopPreviewAudio, stopSyncedVoiceAudio]);

  const handleTogglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.min(timelineDuration, Math.max(0, time));
      setCurrentTime(clamped);
      stopSyncedVoiceAudio();
      if (videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
    },
    [timelineDuration, stopSyncedVoiceAudio]
  );

  const handleUploadFile = async (file: File) => {
    setErrorBanner(null);
    setIsUploading(true);
    setExportResult(null);
    setExportPreviewUrl(null);
    setIsExportPreview(false);

    try {
      const formData = new FormData();
      formData.append('video', file);
      const res = await fetch('/api/upload-video', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not upload video.');
      }
      setVideo(data as ExtendedVideoAsset);
      setSessionId(data.sessionId);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleLoadSample = async () => {
    setErrorBanner(null);
    setIsLoadingSample(true);
    setExportResult(null);
    setExportPreviewUrl(null);
    setIsExportPreview(false);

    try {
      const res = await fetch('/api/sample-video', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to prepare sample video.');
      }
      setVideo(data as ExtendedVideoAsset);
      setSessionId(data.sessionId);
      setActivePresetId(null);
      setCues(parseSubtitleInput(DEFAULT_SAMPLE_SRT, data.duration));
      setCurrentTime(0);
      setIsPlaying(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not load sample video.');
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleSelectVoice = (persona: VoicePersona) => {
    setSelectedVoice(persona);
    setLanguageCode(persona.languageCode);
    setStylePrompt(persona.stylePrompt);
  };

  const handleSelectPreset = (preset: ScriptPreset) => {
    setErrorBanner(null);
    setActivePresetId(preset.id);
    const nextCues = presetToCues(preset);
    setCues(nextCues);
    setSelectedCueId(nextCues[0]?.id ?? null);
    setLanguageCode(preset.languageCode);
    setExportResult(null);
    setIsExportPreview(false);
    setCurrentTime(0);
    const rec = VOICE_PERSONAS.find((v) => v.id === preset.recommendedVoiceId);
    if (rec) {
      setSelectedVoice(rec);
      setStylePrompt(rec.stylePrompt);
    }
  };

  const synthesizeCueText = async (
    text: string,
    overrideVoice?: VoicePersona,
    sceneDirection?: string
  ): Promise<{
    sessionId: string;
    audioId: string;
    audioUrl: string;
    duration: number;
    waveform: number[];
  }> => {
    const voiceObj = overrideVoice ?? selectedVoice;
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: sessionId ?? undefined,
        text,
        sceneDirection,
        voice: voiceObj.baseVoice,
        language: overrideVoice ? overrideVoice.languageCode : languageCode,
        style: overrideVoice ? overrideVoice.stylePrompt : stylePrompt,
        mode: modelMode,
        humanize,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Voiceover generation failed.');
    }

    if (!sessionId && data.sessionId) {
      setSessionId(data.sessionId);
    }

    return data;
  };

  const handleAuditionVoice = async (persona: VoicePersona) => {
    if (auditioningVoiceId === persona.id) {
      stopPreviewAudio();
      return;
    }

    setErrorBanner(null);
    stopPreviewAudio();
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }

    setAuditioningVoiceId(persona.id);
    try {
      let url = auditionCacheRef.current.get(persona.id);
      if (!url) {
        const result = await synthesizeCueText(persona.sampleLine, persona);
        url = result.audioUrl;
        auditionCacheRef.current.set(persona.id, url);
      }

      const audio = new Audio(url);
      previewAudioRef.current = audio;
      audio.onended = () => setAuditioningVoiceId(null);
      audio.onerror = () => {
        setAuditioningVoiceId(null);
        setErrorBanner('Could not play audio preview.');
      };
      await audio.play();
    } catch (err) {
      setAuditioningVoiceId(null);
      setErrorBanner(err instanceof Error ? err.message : 'Voice preview failed.');
    }
  };

  const handleGenerateSingleCue = async (cue: SubtitleCue) => {
    if (!cue.text.trim()) return;
    setErrorBanner(null);

    setCues((prev) =>
      prev.map((c) =>
        c.id === cue.id ? { ...c, audioStatus: 'generating', audioError: undefined } : c
      )
    );

    try {
      const spokenText = cue.speechText && humanize ? cue.speechText : cue.text;
      const result = await synthesizeCueText(spokenText, undefined, cue.sceneDirection);
      setCues((prev) =>
        prev.map((c) =>
          c.id === cue.id
            ? {
                ...c,
                audioId: result.audioId,
                audioUrl: result.audioUrl,
                audioDuration: result.duration,
                waveform: result.waveform,
                audioStatus: 'ready',
                audioError: undefined,
                voiceId: selectedVoice.id,
              }
            : c
        )
      );
      setExportResult(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Voice generation failed.';
      setErrorBanner(msg);
      setCues((prev) =>
        prev.map((c) =>
          c.id === cue.id ? { ...c, audioStatus: 'error', audioError: msg } : c
        )
      );
    }
  };

  const handleGenerateAll = async () => {
    const valid = cues.filter((c) => c.text.trim().length > 0);
    if (valid.length === 0) {
      setErrorBanner('Add at least one subtitle cue before generating voiceover.');
      return;
    }

    setErrorBanner(null);
    setIsGeneratingAll(true);
    setGenerationProgress({ current: 0, total: valid.length });
    let completed = 0;

    for (const cue of valid) {
      setCues((prev) =>
        prev.map((c) =>
          c.id === cue.id ? { ...c, audioStatus: 'generating', audioError: undefined } : c
        )
      );

      try {
        const spokenText = cue.speechText && humanize ? cue.speechText : cue.text;
        const result = await synthesizeCueText(spokenText, undefined, cue.sceneDirection);
        setCues((prev) =>
          prev.map((c) =>
            c.id === cue.id
              ? {
                  ...c,
                  audioId: result.audioId,
                  audioUrl: result.audioUrl,
                  audioDuration: result.duration,
                  waveform: result.waveform,
                  audioStatus: 'ready',
                  audioError: undefined,
                  voiceId: selectedVoice.id,
                }
              : c
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice generation failed.';
        setErrorBanner(msg);
        setCues((prev) =>
          prev.map((c) =>
            c.id === cue.id ? { ...c, audioStatus: 'error', audioError: msg } : c
          )
        );
        break;
      }

      completed += 1;
      setGenerationProgress({ current: completed, total: valid.length });
    }

    setIsGeneratingAll(false);
    setGenerationProgress(null);
    setExportResult(null);
  };

  const handleTogglePlayCue = (cue: SubtitleCue) => {
    if (!cue.audioUrl) return;
    if (playingCueId === cue.id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    const audio = new Audio(cue.audioUrl);
    previewAudioRef.current = audio;
    setPlayingCueId(cue.id);
    audio.onended = () => setPlayingCueId(null);
    void audio.play().catch(() => setPlayingCueId(null));
  };

  const handleUpdateCue = (
    id: string,
    patch: Partial<
      Pick<SubtitleCue, 'startTime' | 'endTime' | 'text' | 'sceneDirection' | 'speechText'>
    >
  ) => {
    setCues((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const textChanged = patch.text !== undefined && patch.text !== c.text;
        return {
          ...c,
          ...patch,
          ...(textChanged
            ? {
                speechText: undefined,
                audioStatus: 'idle' as const,
                audioId: undefined,
                audioUrl: undefined,
                audioDuration: undefined,
                waveform: undefined,
              }
            : {}),
        };
      })
    );
  };

  const handleDeleteCue = (id: string) => {
    setCues((prev) => prev.filter((c) => c.id !== id));
    if (selectedCueId === id) setSelectedCueId(null);
  };

  const handleAddCue = () => {
    const lastEnd = cues.reduce((max, c) => Math.max(max, c.endTime), 0);
    const start = Number((lastEnd + 0.3).toFixed(2));
    const end = Number((start + 3.0).toFixed(2));
    const newCue: SubtitleCue = {
      id: `cue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startTime: start,
      endTime: end,
      text: 'Add your next subtitle line here.',
      audioStatus: 'idle',
    };
    setCues((prev) => [...prev, newCue]);
    setSelectedCueId(newCue.id);
  };

  const handleImportRaw = (raw: string) => {
    const parsed = parseSubtitleInput(raw, video?.duration ?? 60);
    if (parsed.length === 0) {
      setErrorBanner('Could not find valid subtitle lines or timestamps in your input.');
      return;
    }
    setErrorBanner(null);
    setActivePresetId(null);
    setCues(parsed);
    setSelectedCueId(parsed[0].id);
    setExportResult(null);
    setIsExportPreview(false);
  };

  const handleMergeExport = async () => {
    if (!video || !sessionId) {
      setActiveView('editor');
      setErrorBanner('Upload a video or click "Try Sample Video" before exporting.');
      return;
    }
    const readyCues = cues.filter((c) => c.audioStatus === 'ready' && c.audioId);
    if (readyCues.length === 0) {
      setActiveView('editor');
      setActiveTab('voiceover');
      setErrorBanner('Generate at least one Indian voiceover clip before exporting.');
      return;
    }

    setErrorBanner(null);
    setIsExporting(true);
    setActiveView('editor');
    setActiveTab('mix');

    try {
      const res = await fetch('/api/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: video.sessionId,
          storedFilename: video.storedFilename,
          cues: readyCues.map((c) => ({
            audioId: c.audioId,
            startTime: c.startTime,
            endTime: c.endTime,
            text: c.text,
            audioDuration: c.audioDuration,
          })),
          originalVolume,
          voiceVolume,
          autoFitTempo,
          burnSubtitles,
          captionStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not merge voiceover into video.');
      }
      setExportResult({
        url: data.url,
        audioOnlyUrl: data.audioOnlyUrl,
        filename: data.filename,
        sizeBytes: data.sizeBytes,
        duration: data.duration,
        hasSubtitlesBurned: data.hasSubtitlesBurned,
      });
      setExportPreviewUrl(data.previewUrl);
      setIsExportPreview(true);
      setCurrentTime(0);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const previewSrc = isExportPreview && exportPreviewUrl ? exportPreviewUrl : video?.url ?? null;

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#0B0D11] text-[#F1F3F5]">
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        onExportClick={() => {
          if (video && readyCount > 0) {
            void handleMergeExport();
          } else {
            setActiveView('editor');
            setActiveTab('mix');
          }
        }}
        isExporting={isExporting}
        canExport={Boolean(video) && readyCount > 0}
      />

      {errorBanner && (
        <div
          role="alert"
          className="mx-4 md:mx-6 mt-3 px-4 py-2.5 rounded-md bg-[#2A1416] border border-[#EF4444]/45 flex items-center justify-between gap-3 text-xs text-[#FCA5A5]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" aria-hidden="true" />
            <span className="leading-snug">{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Dismiss error"
            className="p-1 text-[#FCA5A5] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {activeView === 'voices' ? (
        <VoicesDirectory
          selectedVoiceId={selectedVoice.id}
          auditioningVoiceId={auditioningVoiceId}
          onAuditionVoice={(p) => void handleAuditionVoice(p)}
          onUseVoice={(p) => {
            handleSelectVoice(p);
            setActiveView('editor');
            setActiveTab('voiceover');
          }}
        />
      ) : activeView === 'guide' ? (
        <GuideView onOpenEditor={() => setActiveView('editor')} />
      ) : (
        <main className="flex-1 flex flex-col gap-3 p-3 md:p-4 min-h-0 lg:h-[calc(100vh-56px)] lg:overflow-hidden max-w-[1600px] w-full mx-auto">
          {/* Upper Split Workspace: Monitor + Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)] lg:grid-rows-[minmax(0,1fr)] gap-3 items-stretch flex-1 min-h-0">
            <VideoMonitor
              videoRef={videoRef}
              video={video}
              previewSrc={previewSrc}
              isExportPreview={isExportPreview}
              isUploading={isUploading}
              isLoadingSample={isLoadingSample}
              isPlaying={isPlaying}
              currentTime={currentTime}
              timelineDuration={timelineDuration}
              activeCue={activeCue}
              showCaptions={showCaptions}
              captionStyle={captionStyle}
              muteOriginal={muteOriginal}
              muteVoiceover={muteVoiceover}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onToggleCaptions={() => setShowCaptions((v) => !v)}
              onToggleMuteOriginal={() => setMuteOriginal((v) => !v)}
              onToggleMuteVoiceover={() => setMuteVoiceover((v) => !v)}
              onUploadFile={(f) => void handleUploadFile(f)}
              onLoadSample={() => void handleLoadSample()}
              onExitExportPreview={() => {
                setIsExportPreview(false);
                setCurrentTime(0);
              }}
            />

            {/* Right Tabbed Inspector */}
            <aside
              aria-label="Studio controls"
              className="flex flex-col bg-[#11141A] border border-white/[0.08] rounded-lg overflow-hidden min-h-[420px] lg:min-h-0 h-full"
            >
              <div
                role="tablist"
                aria-label="Inspector sections"
                className="grid grid-cols-3 border-b border-white/[0.08] bg-[#0F1217] shrink-0"
              >
                {(
                  [
                    { id: 'voiceover', label: 'Voiceover' },
                    { id: 'subtitles', label: `Subtitles (${cues.length})` },
                    { id: 'mix', label: 'Audio Mix' },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`py-2.5 px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border-b-2 ${
                        active
                          ? 'text-[#F1F3F5] border-[#E87B24] bg-[#11141A]'
                          : 'text-[#8B93A3] border-transparent hover:text-[#D1D5DE]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 min-h-0 flex flex-col">
                {activeTab === 'voiceover' && (
                  <VoiceoverPanel
                    selectedVoice={selectedVoice}
                    languageCode={languageCode}
                    stylePrompt={stylePrompt}
                    modelMode={modelMode}
                    humanize={humanize}
                    cuesCount={cues.length}
                    readyCount={readyCount}
                    isGeneratingAll={isGeneratingAll}
                    generationProgress={generationProgress}
                    auditioningVoiceId={auditioningVoiceId}
                    onSelectVoice={handleSelectVoice}
                    onLanguageChange={setLanguageCode}
                    onStyleChange={setStylePrompt}
                    onModelModeChange={setModelMode}
                    onHumanizeChange={setHumanize}
                    onAuditionVoice={(p) => void handleAuditionVoice(p)}
                    onGenerateAll={() => void handleGenerateAll()}
                  />
                )}

                {activeTab === 'subtitles' && (
                  <SubtitlesPanel
                    cues={cues}
                    activePresetId={activePresetId}
                    selectedCueId={selectedCueId}
                    videoDuration={timelineDuration}
                    playingCueId={playingCueId}
                    onSelectCue={(cue) => {
                      setSelectedCueId(cue.id);
                      handleSeek(cue.startTime);
                    }}
                    onSelectPreset={handleSelectPreset}
                    onUpdateCue={handleUpdateCue}
                    onDeleteCue={handleDeleteCue}
                    onAddCue={handleAddCue}
                    onImportRaw={handleImportRaw}
                    onGenerateSingleCue={(cue) => void handleGenerateSingleCue(cue)}
                    onTogglePlayCue={handleTogglePlayCue}
                  />
                )}

                {activeTab === 'mix' && (
                  <MixExportPanel
                    video={video}
                    readyCount={readyCount}
                    totalCues={cues.length}
                    originalVolume={originalVolume}
                    voiceVolume={voiceVolume}
                    autoFitTempo={autoFitTempo}
                    burnSubtitles={burnSubtitles}
                    captionStyle={captionStyle}
                    isExporting={isExporting}
                    exportResult={exportResult}
                    onOriginalVolumeChange={setOriginalVolume}
                    onVoiceVolumeChange={setVoiceVolume}
                    onAutoFitTempoChange={setAutoFitTempo}
                    onBurnSubtitlesChange={setBurnSubtitles}
                    onCaptionStyleChange={setCaptionStyle}
                    onExport={() => void handleMergeExport()}
                    onPreviewExport={() => {
                      if (exportPreviewUrl) {
                        setIsExportPreview(true);
                        setCurrentTime(0);
                      }
                    }}
                  />
                )}
              </div>
            </aside>
          </div>

          {/* Lower Full-Width Multi-Track Timeline */}
          <Timeline
            video={video}
            cues={cues}
            selectedCueId={selectedCueId}
            currentTime={currentTime}
            duration={timelineDuration}
            autoFitTempo={autoFitTempo}
            onSeek={handleSeek}
            onSelectCue={(cue) => {
              setSelectedCueId(cue.id);
              handleSeek(cue.startTime);
              setActiveTab('subtitles');
            }}
          />
        </main>
      )}
    </div>
  );
}
