export interface SubtitleCue {
  id: string;
  startTime: number; // seconds
  endTime: number; // seconds
  text: string;
  sceneLabel?: string; // e.g., "Intro Hook", "3. Process Selection"
  sceneDirection?: string; // per-scene human vocal direction
  speechText?: string; // optional natural Hinglish spoken phrasing with subtle pauses/breaths
  audioUrl?: string;
  audioId?: string;
  audioDuration?: number; // actual generated WAV duration in seconds
  audioStatus: 'idle' | 'generating' | 'ready' | 'error';
  audioError?: string;
  waveform?: number[]; // normalized 0..1 peak buckets for timeline rendering
  voiceId?: string;
}

export type TtsModelMode = 'standard' | 'studio';

export interface VoicePersona {
  id: string;
  name: string;
  role: string;
  region: string;
  languageCode: string;
  languageLabel: string;
  baseVoice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  gender: 'Male' | 'Female';
  stylePrompt: string;
  sampleLine: string;
  bestFor: string;
}

export interface VideoAsset {
  sessionId: string;
  filename: string;
  url: string;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  sizeBytes: number;
  isSample?: boolean;
}

export type CaptionStyle = 'broadcast' | 'box' | 'minimal';

export interface ExportResult {
  url: string;
  audioOnlyUrl?: string;
  filename: string;
  sizeBytes: number;
  duration: number;
  hasSubtitlesBurned: boolean;
}

export interface ScriptPreset {
  id: string;
  label: string;
  subtitle: string;
  duration: number;
  languageCode: string;
  recommendedVoiceId: string;
  cues: Array<{
    startTime: number;
    endTime: number;
    text: string;
    sceneLabel: string;
    sceneDirection: string;
    speechText: string;
  }>;
}

export type ActiveInspectorTab = 'voiceover' | 'subtitles' | 'mix';
export type ActiveNavView = 'editor' | 'voices' | 'guide';
