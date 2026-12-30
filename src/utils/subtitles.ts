import type { SubtitleCue } from '../types';

/**
 * Format seconds to display timecode MM:SS.d (e.g., 01:04.2)
 */
export function formatDisplayTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

/**
 * Format seconds to SRT timestamp HH:MM:SS,mmm
 */
export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hrs = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

/**
 * Format seconds to VTT timestamp HH:MM:SS.mmm
 */
export function formatVttTime(seconds: number): string {
  return formatSrtTime(seconds).replace(',', '.');
}

/**
 * Parse timestamp strings like "00:01:02,500", "00:01:02.500", "01:02.5", or "12.4"
 */
export function parseTimestamp(raw: string): number | null {
  const clean = raw.trim().replace(',', '.');
  if (!clean) return null;

  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if ([h, m, s].some((n) => !Number.isFinite(n) || n < 0)) return null;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    if ([m, s].some((n) => !Number.isFinite(n) || n < 0)) return null;
    return m * 60 + s;
  }
  if (parts.length === 1) {
    const s = Number(parts[0]);
    if (!Number.isFinite(s) || s < 0) return null;
    return s;
  }
  return null;
}

function makeCueId(index: number): string {
  return `cue-${index + 1}-${Math.random().toString(36).slice(2, 7)}`;
}

function createCue(index: number, startTime: number, endTime: number, text: string): SubtitleCue {
  return {
    id: makeCueId(index),
    startTime: Number(startTime.toFixed(3)),
    endTime: Number(Math.max(startTime + 0.5, endTime).toFixed(3)),
    text: text.trim().replace(/\s+/g, ' '),
    audioStatus: 'idle',
  };
}

/**
 * Distribute plain text lines across a target video duration proportionally by word count.
 */
export function distributePlainTextToCues(rawText: string, totalDuration: number): SubtitleCue[] {
  const lines = rawText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) return [];

  const duration = Math.max(2, Number.isFinite(totalDuration) ? totalDuration : 60);
  const startPad = Math.min(0.4, duration * 0.02);
  const endPad = Math.min(0.4, duration * 0.02);
  const gap = lines.length > 1 ? Math.min(0.28, (duration * 0.08) / (lines.length - 1)) : 0;
  const usable = Math.max(1, duration - startPad - endPad - gap * (lines.length - 1));

  const weights = lines.map((line) => Math.max(2, line.split(/\s+/).filter(Boolean).length));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  const cues: SubtitleCue[] = [];
  let cursor = startPad;

  lines.forEach((line, i) => {
    const share = (weights[i] / totalWeight) * usable;
    const end = i === lines.length - 1 ? Math.min(duration - endPad, cursor + share) : cursor + share;
    cues.push(createCue(i, cursor, end, line));
    cursor = end + gap;
  });

  return cues;
}

/**
 * Parse SRT, WebVTT, or plain text subtitle script into SubtitleCue[].
 */
export function parseSubtitleInput(input: string, fallbackDuration = 60): SubtitleCue[] {
  const normalized = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // Strip optional WEBVTT header line
  const withoutHeader = normalized.replace(/^WEBVTT[^\n]*\n+/i, '').trim();

  // Check for timestamp arrow format (-->)
  if (!withoutHeader.includes('-->')) {
    return distributePlainTextToCues(withoutHeader, fallbackDuration);
  }

  const blocks = withoutHeader.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) continue;

    // Skip NOTE/STYLE/REGION blocks in VTT
    if (/^(NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;

    const timeLineIndex = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIndex === -1) continue;

    const timeLine = lines[timeLineIndex];
    const [startRaw, endAndSettings] = timeLine.split('-->');
    if (!startRaw || !endAndSettings) continue;

    const endRaw = endAndSettings.trim().split(/\s+/)[0];
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    if (start === null || end === null || end <= start) continue;

    const textLines = lines
      .slice(timeLineIndex + 1)
      .map((l) => l.replace(/<[^>]+>/g, '').trim())
      .filter(Boolean);

    if (textLines.length === 0) continue;

    cues.push(createCue(cues.length, start, end, textLines.join(' ')));
  }

  return cues.sort((a, b) => a.startTime - b.startTime);
}

/**
 * Serialize cues to valid SRT file format.
 */
export function cuesToSrt(cues: SubtitleCue[]): string {
  const ordered = [...cues].sort((a, b) => a.startTime - b.startTime);
  return ordered
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startTime)} --> ${formatSrtTime(cue.endTime)}\n${cue.text.trim()}`
    )
    .join('\n\n');
}

/**
 * Return the active cue at a given playback timestamp.
 */
export function getActiveCue(cues: SubtitleCue[], currentTime: number): SubtitleCue | null {
  for (const cue of cues) {
    if (currentTime >= cue.startTime && currentTime <= cue.endTime) {
      return cue;
    }
  }
  return null;
}

/**
 * Compute gentle ffmpeg atempo factor when a generated voiceover exceeds its subtitle window.
 * Clamps strictly to [1.0, 1.45] so speech remains natural and clear.
 */
export function computeFitTempo(audioDuration: number, slotDuration: number, maxTempo = 1.45): number {
  if (!Number.isFinite(audioDuration) || !Number.isFinite(slotDuration) || slotDuration <= 0.2) {
    return 1;
  }
  if (audioDuration <= slotDuration + 0.08) {
    return 1;
  }
  const required = audioDuration / slotDuration;
  return Number(Math.min(maxTempo, Math.max(1, required)).toFixed(3));
}

/**
 * Count total spoken words across cues.
 */
export function countWords(cues: SubtitleCue[]): number {
  return cues.reduce((sum, cue) => sum + cue.text.trim().split(/\s+/).filter(Boolean).length, 0);
}

/**
 * Format byte sizes nicely for export/upload UI.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Compute normalized peak waveform bars from a PCM/AudioBuffer channel.
 */
export function computeWaveformPeaks(samples: Float32Array, buckets = 40): number[] {
  if (samples.length === 0 || buckets <= 0) return Array(Math.max(1, buckets)).fill(0.15);
  const blockSize = Math.max(1, Math.floor(samples.length / buckets));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < buckets; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(samples[j]);
      if (abs > peak) peak = abs;
    }
    if (peak > maxPeak) maxPeak = peak;
    peaks.push(peak);
  }

  return peaks.map((p) => Number(Math.max(0.08, p / maxPeak).toFixed(3)));
}

/**
 * Resolve total timeline span from video duration and cues.
 */
export function getTimelineDuration(videoDuration: number | undefined, cues: SubtitleCue[]): number {
  const maxCueEnd = cues.reduce((max, c) => Math.max(max, c.endTime), 0);
  if (videoDuration && videoDuration > 0) {
    return Math.max(videoDuration, maxCueEnd + 0.5);
  }
  return Math.max(12, maxCueEnd + 1);
}
