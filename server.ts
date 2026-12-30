import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  analyzeWavBuffer,
  cleanupOldSessions,
  ensureTempRoot,
  generateSampleVideo,
  isValidAssetName,
  isValidSessionId,
  masterHumanVoiceWav,
  mergeVideoWithVoiceover,
  probeVideo,
  resolveSessionDir,
  resolveSessionFile,
} from './server/media.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Audio TTS requires v1beta endpoint on @google/genai
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.m4v']);
const ALLOWED_BASE_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

ensureTempRoot();
cleanupOldSessions();

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    try {
      const sessionId = crypto.randomUUID();
      (req as Request & { swarcutSessionId?: string }).swarcutSessionId = sessionId;
      cb(null, resolveSessionDir(sessionId));
    } catch (err) {
      cb(err as Error, '');
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.mp4').toLowerCase();
    const safeExt = ALLOWED_VIDEO_EXTS.has(ext) ? ext : '.mp4';
    cb(null, `source${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 150 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mimeOk = file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream';
    if (!ALLOWED_VIDEO_EXTS.has(ext) && !mimeOk) {
      cb(new Error('Unsupported video format. Upload MP4, MOV, WebM, or MKV.'));
      return;
    }
    cb(null, true);
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 400,
      message: 'Please verify your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'TTS quota reached. Wait a moment or check your billing-enabled API key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Voiceover generation failed on the server.',
  };
}

function getContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.mp4' || ext === '.m4v') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mov') return 'video/quicktime';
  if (ext === '.mkv') return 'video/x-matroska';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.srt') return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

function sendFileWithRange(req: Request, res: Response, filePath: string, downloadName?: string): void {
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File not found or expired.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const total = stat.size;
  const contentType = getContentType(filePath);

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-store');
  if (downloadName) {
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
  }

  const range = req.headers.range;
  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.setHeader('Content-Length', String(total));
  fs.createReadStream(filePath).pipe(res);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Upload a user video and return session metadata
  app.post('/api/upload-video', (req, res) => {
    upload.single('video')(req, res, async (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      const file = req.file;
      const sessionId = (req as Request & { swarcutSessionId?: string }).swarcutSessionId;
      if (!file || !sessionId) {
        res.status(400).json({ error: 'No video file uploaded.' });
        return;
      }

      try {
        const probe = await probeVideo(file.path);
        const filename = path.basename(file.path);
        res.json({
          sessionId,
          filename: file.originalname || filename,
          storedFilename: filename,
          url: `/api/sessions/${sessionId}/media/${filename}`,
          duration: probe.duration,
          width: probe.width,
          height: probe.height,
          hasAudio: probe.hasAudio,
          sizeBytes: file.size,
        });
      } catch (probeErr) {
        fs.rmSync(resolveSessionDir(sessionId), { recursive: true, force: true });
        res.status(400).json({
          error: probeErr instanceof Error ? probeErr.message : 'Could not read uploaded video.',
        });
      }
    });
  });

  // Generate a real 12s H.264 sample video for instant workflow testing
  app.post('/api/sample-video', async (_req, res) => {
    try {
      const sessionId = crypto.randomUUID();
      const filename = 'sample-showcase.mp4';
      const outputPath = resolveSessionFile(sessionId, filename);
      await generateSampleVideo(outputPath);
      const probe = await probeVideo(outputPath);
      const stat = fs.statSync(outputPath);

      res.json({
        sessionId,
        filename: 'bengaluru-showcase-sample.mp4',
        storedFilename: filename,
        url: `/api/sessions/${sessionId}/media/${filename}`,
        duration: probe.duration,
        width: probe.width,
        height: probe.height,
        hasAudio: probe.hasAudio,
        sizeBytes: stat.size,
        isSample: true,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create sample video.',
      });
    }
  });

  // Serve video or generated WAV clip with range support
  app.get('/api/sessions/:sessionId/media/:filename', (req, res) => {
    const { sessionId, filename } = req.params;
    if (!isValidSessionId(sessionId) || !isValidAssetName(filename)) {
      res.status(400).json({ error: 'Invalid media request.' });
      return;
    }
    const filePath = resolveSessionFile(sessionId, filename);
    const downloadName = req.query.download === '1' ? filename : undefined;
    sendFileWithRange(req, res, filePath, downloadName);
  });

  // Generate authentic Indian voiceover audio for a single subtitle cue via Gemini TTS
  app.post('/api/tts', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(400).json({
        error: 'Gemini API key is not configured. Add it in Settings > Secrets to generate voiceovers.',
      });
      return;
    }

    const body = req.body as {
      sessionId?: string;
      text?: string;
      sceneDirection?: string;
      voice?: string;
      language?: string;
      style?: string;
      mode?: 'standard' | 'studio';
      humanize?: boolean;
    };

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Subtitle text cannot be empty.' });
      return;
    }
    if (text.length > 1500) {
      res.status(400).json({ error: 'Subtitle line is too long (max 1500 characters per cue).' });
      return;
    }

    const sessionId =
      body.sessionId && isValidSessionId(body.sessionId) ? body.sessionId : crypto.randomUUID();
    const baseVoice = body.voice && ALLOWED_BASE_VOICES.has(body.voice) ? body.voice : 'Puck';
    const language =
      typeof body.language === 'string' && /^[a-z]{2}-[A-Z]{2}$/.test(body.language)
        ? body.language
        : 'hi-IN';
    const baseStyle =
      typeof body.style === 'string' && body.style.trim().length > 0
        ? body.style.trim().slice(0, 420)
        : 'Authentic real human Indian startup founder speaking natural conversational Hinglish into a close warm studio mic. Never robotic, natural micro-pauses, everyday warmth.';
    const sceneDir =
      typeof body.sceneDirection === 'string' && body.sceneDirection.trim().length > 0
        ? body.sceneDirection.trim().slice(0, 220)
        : '';
    const humanize = body.humanize !== false;
    const style = [
      baseStyle,
      sceneDir ? `Scene direction: ${sceneDir}.` : '',
      humanize
        ? 'Speak like a genuine human recording a friendly walkthrough — subtle warmth, natural intonation drift, organic breath spacing, avoid flat robotic cadence.'
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    const model = body.mode === 'standard' ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts';

    // Only keep <breath> vocal cue tags on Studio Expressive model; strip cleanly for Standard Fast
    const ttsText =
      model === 'gemini-3.8-flash-tts'
        ? text
        : text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

    try {
      const interaction = await audioAi.interactions.create({
        model,
        input: [
          {
            type: 'text',
            text: ttsText,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice: baseVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Voice model returned no audio data. Please try again.' });
        return;
      }

      const rawWavBuffer = Buffer.from(audio.data, 'base64');
      const idSlug = crypto.randomUUID().slice(0, 12);
      const audioId = `vo-${idSlug}.wav`;
      const outPath = resolveSessionFile(sessionId, audioId);

      if (humanize) {
        const rawPath = resolveSessionFile(sessionId, `raw-${idSlug}.wav`);
        fs.writeFileSync(rawPath, rawWavBuffer);
        try {
          await masterHumanVoiceWav(rawPath, outPath);
        } catch {
          fs.writeFileSync(outPath, rawWavBuffer);
        } finally {
          fs.rmSync(rawPath, { force: true });
        }
      } else {
        fs.writeFileSync(outPath, rawWavBuffer);
      }

      const finalWavBuffer = fs.readFileSync(outPath);
      const { duration, waveform } = analyzeWavBuffer(finalWavBuffer, 36);

      res.json({
        sessionId,
        audioId,
        audioUrl: `/api/sessions/${sessionId}/media/${audioId}`,
        duration,
        waveform,
        sizeBytes: finalWavBuffer.length,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Merge video + synced voiceover WAV clips (+ optional burned subtitles) via FFmpeg
  app.post('/api/merge', async (req, res) => {
    const body = req.body as {
      sessionId?: string;
      storedFilename?: string;
      cues?: Array<{
        audioId: string;
        startTime: number;
        endTime: number;
        text: string;
        audioDuration?: number;
      }>;
      originalVolume?: number;
      voiceVolume?: number;
      autoFitTempo?: boolean;
      burnSubtitles?: boolean;
      captionStyle?: 'broadcast' | 'box' | 'minimal';
    };

    if (!body.sessionId || !isValidSessionId(body.sessionId)) {
      res.status(400).json({ error: 'Upload a video or load the sample video before exporting.' });
      return;
    }

    const storedFilename = body.storedFilename || '';
    if (!isValidAssetName(storedFilename)) {
      res.status(400).json({ error: 'Missing source video reference.' });
      return;
    }

    if (!Array.isArray(body.cues) || body.cues.length === 0) {
      res.status(400).json({ error: 'Add subtitle cues and generate voiceovers before exporting.' });
      return;
    }

    try {
      const result = await mergeVideoWithVoiceover({
        sessionId: body.sessionId,
        videoFilename: storedFilename,
        cues: body.cues,
        originalVolume: typeof body.originalVolume === 'number' ? body.originalVolume : 0.15,
        voiceVolume: typeof body.voiceVolume === 'number' ? body.voiceVolume : 1.0,
        autoFitTempo: body.autoFitTempo !== false,
        burnSubtitles: Boolean(body.burnSubtitles),
        captionStyle:
          body.captionStyle === 'box' || body.captionStyle === 'minimal'
            ? body.captionStyle
            : 'broadcast',
      });

      res.json({
        url: `/api/sessions/${body.sessionId}/media/${result.outputFilename}?download=1`,
        previewUrl: `/api/sessions/${body.sessionId}/media/${result.outputFilename}`,
        audioOnlyUrl: `/api/sessions/${body.sessionId}/media/${result.audioOnlyFilename}?download=1`,
        filename: result.outputFilename,
        sizeBytes: result.sizeBytes,
        duration: result.duration,
        hasSubtitlesBurned: Boolean(body.burnSubtitles),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Video merge failed.',
      });
    }
  });

  // Vite middleware in dev, static dist in production
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SwarCut server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SwarCut server:', err);
  process.exit(1);
});
