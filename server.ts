import express from 'express';
import path from 'path';
import os from 'os';
import fs from 'fs/promises';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VIDEO_AUDIO_HOSTS = new Set([
  'everyayah.com',
  'www.everyayah.com',
  'audio.qurancdn.com',
  'mirrors.quranicaudio.com',
  'verses.quran.com',
]);

interface ParsedElGamalChunk {
  startWordIndex: number;
  endWordIndex: number;
  audioFile: string;
}

interface ParsedElGamalSurahConfig {
  surahId: number;
  available: boolean;
  ayahs: Record<number, ParsedElGamalChunk[]>;
}

const ELGAMAL_CONFIG_BASE = 'https://houseofquran.com/quransys/include/';
const ELGAMAL_AUDIO_BASE = 'https://3cba.houseofquran.com/01/';
const VALID_AUDIO_FILE_RE = /^\d{1,3}[SF]_\d{1,3}_\d{1,3}\.mp3$/;
const WINFO_LINE_RE = /WINFO\[(\d+)\]\s*=\s*\[\s*(\d+)\s*,\s*(\d+)\s*,\s*"([^"]+)"/;

const configCache = new Map<number, ParsedElGamalSurahConfig>();

const isSurahSupportedByElGamal = (surahId: number): boolean =>
  surahId === 1 || surahId === 2 || surahId === 36 || (surahId >= 67 && surahId <= 114);

const parseElGamalConfigJs = (surahId: number, rawJs: string): ParsedElGamalSurahConfig => {
  const perAyahRaw = new Map<number, string[]>();

  const lines = rawJs.split(/\r?\n/);
  for (const line of lines) {
    const match = WINFO_LINE_RE.exec(line);
    if (!match) continue;
    const rowSurah = parseInt(match[2], 10);
    const rowAyah = parseInt(match[3], 10);
    const audioField = match[4].trim();

    if (rowSurah !== surahId) continue;
    // For Surah 2, Sheikh Hisham Al-Gamal recorded Ayat al-Kursi (2:255)
    if (surahId === 2 && rowAyah !== 255) continue;

    // Skip blank Waqf placeholders
    if (!audioField || audioField === 'blank.mp3') continue;

    let list = perAyahRaw.get(rowAyah);
    if (!list) {
      list = [];
      perAyahRaw.set(rowAyah, list);
    }
    list.push(audioField);
  }

  const ayahs: Record<number, ParsedElGamalChunk[]> = {};

  for (const [ayahNum, entries] of perAyahRaw.entries()) {
    // House of Quran appends one trailing end-of-ayah full recitation entry ("*F_*" or semicolon list)
    // Remove that trailing summary entry so only spoken word entries remain.
    const wordEntries = entries.slice();
    if (wordEntries.length > 1) {
      const last = wordEntries[wordEntries.length - 1];
      const hasSWordBefore = wordEntries.some((f) => /^\d+S_/.test(f));
      if (last.includes(';') || (/^\d+F_/.test(last) && hasSWordBefore)) {
        wordEntries.pop();
      } else if (/^\d+F_/.test(last) && surahId === 1 && ayahNum === 1 && wordEntries.length === 5) {
        // Surah 1:1 has 4 words + 1 trailing end-of-ayah marker all referencing 1F_1_1.mp3
        wordEntries.pop();
      }
    }

    // Group consecutive word indices that share the exact same MP3 recording
    const chunks: ParsedElGamalChunk[] = [];
    for (let wIdx = 0; wIdx < wordEntries.length; wIdx++) {
      const file = wordEntries[wIdx].split(';')[0].trim();
      if (!VALID_AUDIO_FILE_RE.test(file)) continue;

      const prev = chunks[chunks.length - 1];
      if (prev && prev.audioFile === file) {
        prev.endWordIndex = wIdx;
      } else {
        chunks.push({
          startWordIndex: wIdx,
          endWordIndex: wIdx,
          audioFile: file,
        });
      }
    }

    if (chunks.length > 0) {
      ayahs[ayahNum] = chunks;
    }
  }

  return {
    surahId,
    available: Object.keys(ayahs).length > 0,
    ayahs,
  };
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API: Parsed Sheikh Hisham Al-Gamal word-by-word map for a Surah
  app.get('/api/elgamal/config/:surahId', async (req, res) => {
    const surahId = parseInt(req.params.surahId, 10);
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      res.status(400).json({ error: 'Invalid surahId' });
      return;
    }

    if (!isSurahSupportedByElGamal(surahId)) {
      res.json({ surahId, available: false, ayahs: {} });
      return;
    }

    const cached = configCache.get(surahId);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json(cached);
      return;
    }

    try {
      const padded = String(surahId).padStart(3, '0');
      const upstream = await fetch(`${ELGAMAL_CONFIG_BASE}${padded}.js`);
      if (!upstream.ok) {
        res.status(502).json({ surahId, available: false, ayahs: {} });
        return;
      }
      const rawJs = await upstream.text();
      const parsed = parseElGamalConfigJs(surahId, rawJs);
      configCache.set(surahId, parsed);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json(parsed);
    } catch {
      res.status(502).json({ surahId, available: false, ayahs: {} });
    }
  });

  // API: Same-origin CORS-safe stream proxy for Sheikh Hisham Al-Gamal MP3s (enables Web Audio Studio Boost)
  app.get('/api/elgamal/audio/:filename', async (req, res) => {
    const filename = req.params.filename;
    if (!VALID_AUDIO_FILE_RE.test(filename)) {
      res.status(400).send('Invalid audio filename');
      return;
    }

    try {
      const upstream = await fetch(`${ELGAMAL_AUDIO_BASE}${filename}`);
      if (!upstream.ok) {
        res.status(upstream.status).send('Audio not found');
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(buffer.byteLength));
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(502).send('Audio proxy error');
    }
  });

  // API: Same-origin cached HTTP-Range proxy for Sheikh Ibrahim Mir Mohammadi verse MP3s
  // Eliminates archive.org redirect stalls & enables instant zero-hang seeking on first play
  const MIR_ARCHIVE_BASE =
    'https://archive.org/download/eeee20261024_0531eeeee/%D9%85%D8%B5%D8%AD%D9%81%20%D8%A5%D8%A8%D8%B1%D8%A7%D9%87%D9%8A%D9%85%20%D9%85%D9%8A%D8%B1%20%D9%85%D8%AD%D9%85%D8%AF%D9%8A%20%D9%85%D9%82%D8%B3%D9%85%20%D8%A2%D9%8A%D8%A7%D8%AA%20%D9%83%D8%A7%D9%85%D9%84.zip/';
  const VALID_MIR_FILE_RE = /^\d{6}\.mp3$/;
  const MIR_CACHE_MAX_ENTRIES = 64;
  const mirAudioCache = new Map<string, Buffer>();
  const mirAudioInflight = new Map<string, Promise<Buffer | null>>();

  const fetchMirAudioBuffer = async (filename: string): Promise<Buffer | null> => {
    const cached = mirAudioCache.get(filename);
    if (cached) {
      mirAudioCache.delete(filename);
      mirAudioCache.set(filename, cached);
      return cached;
    }

    const inflight = mirAudioInflight.get(filename);
    if (inflight) return inflight;

    const task = (async (): Promise<Buffer | null> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const upstream = await fetch(`${MIR_ARCHIVE_BASE}${filename}`, {
          redirect: 'follow',
          signal: controller.signal,
        });
        if (!upstream.ok) return null;
        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.byteLength < 1024) return null;
        mirAudioCache.set(filename, buf);
        if (mirAudioCache.size > MIR_CACHE_MAX_ENTRIES) {
          const oldestKey = mirAudioCache.keys().next().value;
          if (oldestKey) mirAudioCache.delete(oldestKey);
        }
        return buf;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
        mirAudioInflight.delete(filename);
      }
    })();

    mirAudioInflight.set(filename, task);
    return task;
  };

  app.get('/api/mir/audio/:filename', async (req, res) => {
    const filename = req.params.filename;
    if (!VALID_MIR_FILE_RE.test(filename)) {
      res.status(400).send('Invalid audio filename');
      return;
    }

    const buffer = await fetchMirAudioBuffer(filename);
    if (!buffer) {
      res.status(502).send('Mir audio unavailable');
      return;
    }

    const totalLen = buffer.byteLength;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const rangeHeader = req.headers.range;
    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
      const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
      const start = startStr ? Math.min(totalLen - 1, Math.max(0, parseInt(startStr, 10))) : 0;
      const end = endStr
        ? Math.min(totalLen - 1, Math.max(start, parseInt(endStr, 10)))
        : totalLen - 1;
      const chunk = buffer.subarray(start, end + 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLen}`);
      res.setHeader('Content-Length', String(chunk.byteLength));
      res.send(chunk);
      return;
    }

    res.setHeader('Content-Length', String(totalLen));
    res.send(buffer);
  });

  // API: Combine high-resolution Ayah/segment PNG + exact reciter audio into a shareable HD MP4 video
  app.post('/api/share/video', express.json({ limit: '14mb' }), async (req, res) => {
    const body = req.body as {
      imageBase64?: unknown;
      audioUrl?: unknown;
      startTime?: unknown;
      endTime?: unknown;
    };

    if (typeof body?.imageBase64 !== 'string' || typeof body?.audioUrl !== 'string') {
      res.status(400).json({ error: 'Missing image or audioUrl' });
      return;
    }

    // Strict SSRF protection: only allow verified Quran audio CDN hostnames over HTTPS
    let parsedAudioUrl: URL;
    try {
      parsedAudioUrl = new URL(body.audioUrl);
    } catch {
      res.status(400).json({ error: 'Invalid audioUrl' });
      return;
    }
    if (
      parsedAudioUrl.protocol !== 'https:' ||
      !ALLOWED_VIDEO_AUDIO_HOSTS.has(parsedAudioUrl.hostname.toLowerCase())
    ) {
      res.status(400).json({ error: 'Disallowed audio source' });
      return;
    }

    // Decode & verify PNG binary header
    const base64Clean = body.imageBase64.replace(/^data:image\/png;base64,/, '').trim();
    const imgBuf = Buffer.from(base64Clean, 'base64');
    if (
      imgBuf.byteLength < 64 ||
      imgBuf.byteLength > 12 * 1024 * 1024 ||
      imgBuf[0] !== 0x89 ||
      imgBuf[1] !== 0x50 ||
      imgBuf[2] !== 0x4e ||
      imgBuf[3] !== 0x47
    ) {
      res.status(400).json({ error: 'Invalid PNG image payload' });
      return;
    }

    const startTime =
      typeof body.startTime === 'number' && Number.isFinite(body.startTime) && body.startTime >= 0
        ? Math.min(body.startTime, 600)
        : 0;
    const rawEnd =
      typeof body.endTime === 'number' && Number.isFinite(body.endTime) ? body.endTime : null;
    const hasExplicitEnd = rawEnd !== null && rawEnd > startTime + 0.15 && rawEnd < 600;

    let tmpDir: string | null = null;
    try {
      const upstreamAudio = await fetch(parsedAudioUrl.toString());
      if (!upstreamAudio.ok) {
        res.status(502).json({ error: 'Failed to fetch recitation audio' });
        return;
      }
      const audioBuf = Buffer.from(await upstreamAudio.arrayBuffer());
      if (audioBuf.byteLength < 512) {
        res.status(502).json({ error: 'Empty recitation audio' });
        return;
      }

      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'quran-share-video-'));
      const imgPath = path.join(tmpDir, 'card.png');
      const audioPath = path.join(tmpDir, 'recitation.mp3');
      const outPath = path.join(tmpDir, 'output.mp4');

      await Promise.all([fs.writeFile(imgPath, imgBuf), fs.writeFile(audioPath, audioBuf)]);

      const ffmpegArgs: string[] = [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-loop',
        '1',
        '-framerate',
        '12',
        '-i',
        imgPath,
      ];

      if (startTime > 0.02) {
        ffmpegArgs.push('-ss', startTime.toFixed(3));
      }
      if (hasExplicitEnd && rawEnd !== null) {
        ffmpegArgs.push('-to', rawEnd.toFixed(3));
      }
      ffmpegArgs.push('-i', audioPath);

      const exactTrimDuration =
        hasExplicitEnd && rawEnd !== null ? Math.max(0.25, rawEnd - startTime) : null;

      // Build clean audio boost + soft limiting + clickless fade-in filter
      const audioFilters = ['volume=2.1', 'alimiter=limit=0.92:attack=2:release=50', 'afade=t=in:d=0.04'];
      if (exactTrimDuration !== null) {
        const fadeOutStart = Math.max(0, exactTrimDuration - 0.08);
        audioFilters.push(`afade=t=out:st=${fadeOutStart.toFixed(3)}:d=0.08`);
      }

      ffmpegArgs.push(
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        // Scale cleanly to HD 1080p max with guaranteed even dimensions for H.264 yuv420p
        '-vf',
        'scale=min(1080\\,iw):-2:flags=lanczos,pad=ceil(iw/2)*2:ceil(ih/2)*2',
        '-af',
        audioFilters.join(','),
        '-c:v',
        'libx264',
        '-tune',
        'stillimage',
        '-preset',
        'veryfast',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-ar',
        '44100',
        '-shortest',
        '-fflags',
        '+shortest',
        '-max_interleave_delta',
        '100M',
        ...(exactTrimDuration !== null ? ['-t', exactTrimDuration.toFixed(3)] : []),
        '-movflags',
        '+faststart',
        outPath
      );

      await execFileAsync('ffmpeg', ffmpegArgs, { timeout: 45000 });

      const videoBuf = await fs.readFile(outPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(videoBuf.byteLength));
      res.setHeader('Cache-Control', 'no-store');
      res.send(videoBuf);
    } catch (err) {
      console.error('Share video generation error:', err);
      res.status(500).json({ error: 'Video generation failed' });
    } finally {
      if (tmpDir) {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
