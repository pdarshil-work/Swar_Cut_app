import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { computeFitTempo, formatSrtTime } from '../src/utils/subtitles.ts';

const execFileAsync = promisify(execFile);

export const TEMP_ROOT = path.resolve(os.tmpdir(), 'swarcut-sessions');
const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_ASSET_RE = /^[a-zA-Z0-9._-]+$/;

export function ensureTempRoot(): void {
  fs.mkdirSync(TEMP_ROOT, { recursive: true });
}

export function isValidSessionId(id: string): boolean {
  return typeof id === 'string' && SESSION_ID_RE.test(id);
}

export function isValidAssetName(name: string): boolean {
  return typeof name === 'string' && name.length > 0 && name.length <= 128 && SAFE_ASSET_RE.test(name) && !name.includes('..');
}

export function resolveSessionDir(sessionId: string): string {
  if (!isValidSessionId(sessionId)) {
    throw new Error('Invalid session identifier');
  }
  const dir = path.resolve(TEMP_ROOT, sessionId);
  if (!dir.startsWith(TEMP_ROOT + path.sep)) {
    throw new Error('Session path escape blocked');
  }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function resolveSessionFile(sessionId: string, filename: string): string {
  if (!isValidAssetName(filename)) {
    throw new Error('Invalid asset filename');
  }
  const dir = resolveSessionDir(sessionId);
  const full = path.resolve(dir, filename);
  if (!full.startsWith(dir + path.sep)) {
    throw new Error('Asset path escape blocked');
  }
  return full;
}

/**
 * Remove session folders older than maxAgeMs to keep temporary disk usage clean.
 */
export function cleanupOldSessions(maxAgeMs = 60 * 60 * 1000): void {
  try {
    ensureTempRoot();
    const now = Date.now();
    for (const entry of fs.readdirSync(TEMP_ROOT, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dirPath = path.join(TEMP_ROOT, entry.name);
      const stat = fs.statSync(dirPath);
      if (now - stat.mtimeMs > maxAgeMs) {
        fs.rmSync(dirPath, { recursive: true, force: true });
      }
    }
  } catch {
    // Non-fatal cleanup
  }
}

export interface VideoProbeInfo {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  videoCodec: string;
}

export async function probeVideo(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      filePath,
    ],
    { maxBuffer: 4 * 1024 * 1024 }
  );

  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  };

  const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');
  const rawDuration = Number(parsed.format?.duration ?? videoStream?.duration ?? 0);

  if (!videoStream) {
    throw new Error('No video stream found in uploaded file.');
  }

  return {
    duration: Number.isFinite(rawDuration) && rawDuration > 0 ? Number(rawDuration.toFixed(3)) : 12,
    width: videoStream.width ?? 1280,
    height: videoStream.height ?? 720,
    hasAudio: Boolean(audioStream),
    videoCodec: videoStream.codec_name ?? 'unknown',
  };
}

/**
 * Parse duration and normalized peak waveform bars directly from a 16-bit PCM WAV buffer.
 */
export function analyzeWavBuffer(wav: Buffer, buckets = 36): { duration: number; waveform: number[] } {
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    return { duration: 0, waveform: Array(buckets).fill(0.2) };
  }

  let offset = 12;
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    const chunkBody = offset + 8;

    if (chunkId === 'fmt ' && chunkBody + 16 <= wav.length) {
      numChannels = wav.readUInt16LE(chunkBody + 2);
      sampleRate = wav.readUInt32LE(chunkBody + 4);
      bitsPerSample = wav.readUInt16LE(chunkBody + 14);
    } else if (chunkId === 'data') {
      dataStart = chunkBody;
      dataSize = Math.min(chunkSize, wav.length - chunkBody);
      break;
    }

    offset = chunkBody + chunkSize + (chunkSize % 2);
  }

  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const frameSize = Math.max(1, numChannels * bytesPerSample);
  const byteRate = Math.max(1, sampleRate * frameSize);

  if (dataStart < 0 || dataSize <= 0) {
    return { duration: 0, waveform: Array(buckets).fill(0.2) };
  }

  const duration = Number((dataSize / byteRate).toFixed(3));
  const totalFrames = Math.floor(dataSize / frameSize);
  const framesPerBucket = Math.max(1, Math.floor(totalFrames / buckets));
  const rawPeaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < buckets; i++) {
    const startFrame = i * framesPerBucket;
    const endFrame = Math.min(totalFrames, startFrame + framesPerBucket);
    const stride = Math.max(1, Math.floor((endFrame - startFrame) / 120));
    let peak = 0;

    for (let f = startFrame; f < endFrame; f += stride) {
      const pos = dataStart + f * frameSize;
      if (bitsPerSample === 16 && pos + 2 <= wav.length) {
        const sample = Math.abs(wav.readInt16LE(pos)) / 32768;
        if (sample > peak) peak = sample;
      } else if (bitsPerSample === 8 && pos + 1 <= wav.length) {
        const sample = Math.abs(wav.readUInt8(pos) - 128) / 128;
        if (sample > peak) peak = sample;
      }
    }

    if (peak > maxPeak) maxPeak = peak;
    rawPeaks.push(peak);
  }

  const waveform = rawPeaks.map((p) => Number(Math.max(0.1, Math.min(1, p / maxPeak)).toFixed(3)));
  return { duration, waveform };
}

/**
 * Apply subtle studio broadcast vocal mastering to a generated TTS WAV file so it
 * sounds warm, intimate, and human rather than dry or flatly synthetic.
 */
export async function masterHumanVoiceWav(inputPath: string, outputPath: string): Promise<void> {
  // Subtle dynamic-mic EQ warmth (180Hz body + gentle 3.1kHz clarity + soft 7.5kHz air roll-off)
  // plus gentle opto-style compression and tiny fade edges to prevent digital clicks.
  const filterChain = [
    'highpass=f=72',
    'lowshelf=g=2.4:f=185:w=0.8',
    'equalizer=f=3100:t=q:w=1.3:g=1.6',
    'highshelf=g=-1.2:f=8200',
    'acompressor=threshold=-19dB:ratio=2.3:attack=14:release=140:makeup=1.5',
    'alimiter=limit=0.95',
  ].join(',');

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    inputPath,
    '-af',
    filterChain,
    '-ar',
    '24000',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    outputPath,
  ]);
}

/**
 * Generate a clean, studio-grade 12-second 1280x720 H.264 sample video using FFmpeg
 * so users can test full voiceover generation, live preview, and MP4 muxing instantly.
 */
export async function generateSampleVideo(outputPath: string): Promise<void> {
  const filterVideo = [
    // Subtle dark editorial gradient background with soft ambient warmth
    `color=c=#0f131b:s=1280x720:r=30:d=12`,
    `drawbox=x=0:y=0:w=1280:h=720:color=#151b26@0.9:t=fill`,
    // Very subtle moving warm copper ambient sweep
    `drawbox=x='mod(t*110,1600)-320':y=0:w=320:h=720:color=#e87b24@0.04:t=fill`,
    `drawbox=x=72:y=72:w=1136:h=576:color=white@0.08:t=2`,
    `drawbox=x=72:y=248:w='80+t*56':h=3:color=#e87b24@0.92:t=fill`,
    `drawtext=text='BENGALURU  ·  STUDIO SHOWCASE':x=72:y=120:fontsize=20:fontcolor=white@0.55`,
    `drawtext=text='Crafted for One-Minute Stories':x=72:y=168:fontsize=52:fontcolor=white@0.96`,
    `drawtext=text='Sample timeline clip with ambient audio bed':x=72:y=276:fontsize=24:fontcolor=white@0.65`,
    `drawtext=text='%{pts\\:hms}':x=1080:y=120:fontsize=22:fontcolor=#e87b24@0.9`,
    // Subtle visual chapter bar markers matching the 3 default subtitle cues
    `drawbox=x=72:y=560:w=352:h=4:color=white@0.18:t=fill`,
    `drawbox=x=444:y=560:w=372:h=4:color=white@0.18:t=fill`,
    `drawbox=x=836:y=560:w=372:h=4:color=white@0.18:t=fill`,
    `drawbox=x=72:y=560:w='if(lt(t,4),t/4*352,352)':h=4:color=#e87b24@0.95:t=fill`,
    `drawbox=x=444:y=560:w='if(lt(t,4),0,if(lt(t,8),(t-4)/4*372,372))':h=4:color=#e87b24@0.95:t=fill`,
    `drawbox=x=836:y=560:w='if(lt(t,8),0,(t-8)/4*372)':h=4:color=#e87b24@0.95:t=fill`,
  ].join(',');

  // Soft warm ambient drone bed (very low gain) so users can test original-audio ducking
  const filterAudio =
    `aevalsrc=0.04*sin(2*PI*196*t)+0.03*sin(2*PI*293.66*t)+0.025*sin(2*PI*392*t):s=48000:d=12,afade=t=in:st=0:d=1.2,afade=t=out:st=10.5:d=1.5`;

  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    filterVideo,
    '-f',
    'lavfi',
    '-i',
    filterAudio,
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-shortest',
    '-movflags',
    '+faststart',
    outputPath,
  ]);
}

export interface MergeCueInput {
  audioId: string;
  startTime: number;
  endTime: number;
  text: string;
  audioDuration?: number;
}

export interface MergeOptions {
  sessionId: string;
  videoFilename: string;
  cues: MergeCueInput[];
  originalVolume: number; // 0 to 1
  voiceVolume: number; // 0 to 1.5
  autoFitTempo: boolean;
  burnSubtitles: boolean;
  captionStyle: 'broadcast' | 'box' | 'minimal';
}

function escapeSubtitlesFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');
}

function getAssForceStyle(style: 'broadcast' | 'box' | 'minimal'): string {
  if (style === 'box') {
    return 'FontName=DejaVu Sans,FontSize=20,PrimaryColour=&H00FFFFFF&,BackColour=&HB40B0D11&,BorderStyle=3,Outline=1,Shadow=0,MarginV=34,Alignment=2';
  }
  if (style === 'minimal') {
    return 'FontName=DejaVu Sans,FontSize=20,PrimaryColour=&H00FFFFFF&,OutlineColour=&H80000000&,BorderStyle=1,Outline=1,Shadow=1,MarginV=32,Alignment=2';
  }
  // broadcast default
  return 'FontName=DejaVu Sans,FontSize=21,Bold=1,PrimaryColour=&H00FFFFFF&,OutlineColour=&H00000000&,BorderStyle=1,Outline=2,Shadow=1,MarginV=34,Alignment=2';
}

/**
 * Merge generated voiceover WAV clips onto the uploaded video at exact subtitle timestamps.
 * Uses execFile with argument arrays (never shell string interpolation).
 */
export async function mergeVideoWithVoiceover(options: MergeOptions): Promise<{
  outputFilename: string;
  audioOnlyFilename: string;
  duration: number;
  sizeBytes: number;
}> {
  const {
    sessionId,
    videoFilename,
    cues,
    originalVolume,
    voiceVolume,
    autoFitTempo,
    burnSubtitles,
    captionStyle,
  } = options;

  const videoPath = resolveSessionFile(sessionId, videoFilename);
  if (!fs.existsSync(videoPath)) {
    throw new Error('Source video file not found in session.');
  }

  const probe = await probeVideo(videoPath);
  const validCues = cues
    .filter((c) => c.audioId && isValidAssetName(c.audioId))
    .map((c) => ({
      ...c,
      filePath: resolveSessionFile(sessionId, c.audioId),
      startTime: Math.max(0, Number(c.startTime) || 0),
      endTime: Math.max(0.2, Number(c.endTime) || 1),
    }))
    .filter((c) => fs.existsSync(c.filePath))
    .sort((a, b) => a.startTime - b.startTime);

  if (validCues.length === 0) {
    throw new Error('No generated voiceover clips found. Generate voiceover audio first.');
  }

  const stamp = Date.now();
  const outputFilename = `swarcut-export-${stamp}.mp4`;
  const audioOnlyFilename = `swarcut-voiceover-${stamp}.wav`;
  const outputPath = resolveSessionFile(sessionId, outputFilename);
  const audioOnlyPath = resolveSessionFile(sessionId, audioOnlyFilename);

  const clampedOrigVol = Math.min(1.2, Math.max(0, Number.isFinite(originalVolume) ? originalVolume : 0.15));
  const clampedVoiceVol = Math.min(1.8, Math.max(0.1, Number.isFinite(voiceVolume) ? voiceVolume : 1));

  // Build pure voiceover timeline WAV first so users can also download it standalone
  const wavArgs: string[] = ['-y'];
  for (const cue of validCues) {
    wavArgs.push('-i', cue.filePath);
  }

  const voFilters: string[] = [];
  const mixInputs: string[] = [];
  validCues.forEach((cue, i) => {
    const slot = Math.max(0.4, cue.endTime - cue.startTime);
    const actualDur = cue.audioDuration ?? analyzeWavBuffer(fs.readFileSync(cue.filePath)).duration;
    const tempo = autoFitTempo && actualDur > 0 ? computeFitTempo(actualDur, slot) : 1;
    const delayMs = Math.max(0, Math.round(cue.startTime * 1000));

    const chain: string[] = [];
    if (tempo > 1.02) {
      chain.push(`atempo=${tempo}`);
    }
    chain.push('aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo');
    chain.push(`volume=${clampedVoiceVol}`);
    if (delayMs > 0) {
      chain.push(`adelay=${delayMs}|${delayMs}`);
    }
    voFilters.push(`[${i}:a]${chain.join(',')}[vo${i}]`);
    mixInputs.push(`[vo${i}]`);
  });

  // Pad voiceover bed to full video duration so silence fills trailing frames cleanly
  const targetDuration = Math.max(probe.duration, ...validCues.map((c) => c.endTime));
  if (mixInputs.length === 1) {
    voFilters.push(`${mixInputs[0]}apad=whole_dur=${targetDuration.toFixed(3)}[voout]`);
  } else {
    // Compensate volume by mix count because FFmpeg 4.4 amix normalizes outputs by 1/N
    voFilters.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest:dropout_transition=0,volume=${mixInputs.length},alimiter=limit=0.97,apad=whole_dur=${targetDuration.toFixed(3)}[voout]`
    );
  }

  wavArgs.push(
    '-filter_complex',
    voFilters.join(';'),
    '-map',
    '[voout]',
    '-t',
    probe.duration.toFixed(3),
    '-ar',
    '48000',
    '-ac',
    '2',
    audioOnlyPath
  );

  await execFileAsync('ffmpeg', wavArgs, { maxBuffer: 8 * 1024 * 1024 });

  // Now mux source video + optional original audio ducking + voiceover WAV + optional burned subtitles
  const muxArgs: string[] = ['-y', '-i', videoPath, '-i', audioOnlyPath];
  const includeOrigAudio = probe.hasAudio && clampedOrigVol > 0.005;

  const filterParts: string[] = [];
  if (includeOrigAudio) {
    filterParts.push(
      `[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${clampedOrigVol}[orig]`
    );
    filterParts.push(
      `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[vo]`
    );
    filterParts.push(
      `[orig][vo]amix=inputs=2:duration=first:dropout_transition=0,volume=2,alimiter=limit=0.98[aout]`
    );
  }

  let needsVideoReencode = burnSubtitles || !['h264', 'avc1'].includes(probe.videoCodec.toLowerCase());
  if (burnSubtitles) {
    const srtContent = validCues
      .map(
        (cue, idx) =>
          `${idx + 1}\n${formatSrtTime(cue.startTime)} --> ${formatSrtTime(cue.endTime)}\n${cue.text.trim()}`
      )
      .join('\n\n');
    const srtPath = resolveSessionFile(sessionId, `subs-${stamp}.srt`);
    fs.writeFileSync(srtPath, srtContent, 'utf8');
    const escapedPath = escapeSubtitlesFilterPath(srtPath);
    const forceStyle = getAssForceStyle(captionStyle);
    filterParts.push(`[0:v]subtitles='${escapedPath}':force_style='${forceStyle}'[vout]`);
  }

  if (filterParts.length > 0) {
    muxArgs.push('-filter_complex', filterParts.join(';'));
  }

  if (burnSubtitles) {
    muxArgs.push('-map', '[vout]');
  } else {
    muxArgs.push('-map', '0:v:0');
  }

  if (includeOrigAudio) {
    muxArgs.push('-map', '[aout]');
  } else {
    muxArgs.push('-map', '1:a:0');
  }

  if (needsVideoReencode) {
    muxArgs.push(
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p'
    );
  } else {
    muxArgs.push('-c:v', 'copy');
  }

  muxArgs.push(
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-shortest',
    '-movflags',
    '+faststart',
    outputPath
  );

  await execFileAsync('ffmpeg', muxArgs, { maxBuffer: 8 * 1024 * 1024 });

  const stat = fs.statSync(outputPath);
  const outProbe = await probeVideo(outputPath);

  return {
    outputFilename,
    audioOnlyFilename,
    duration: outProbe.duration,
    sizeBytes: stat.size,
  };
}
