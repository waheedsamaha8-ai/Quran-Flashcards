/**
 * Exports a rendered high-resolution Quran Ayah/Segment image combined with its exact
 * reciter audio track into a shareable video file.
 *
 * Strategy:
 * 1. Primary (Fast Studio HD MP4 ~1s): POSTs the rendered PNG + audio slice bounds
 *    to `/api/share/video`, which runs server-side ffmpeg (H.264 yuv420p + AAC 192k + faststart)
 *    for universal playback across WhatsApp, Telegram, Instagram, iOS, Android & Desktop.
 * 2. Automatic Client Fallback: If server video generation is unavailable (e.g., offline),
 *    records a live Canvas + Web Audio stream directly via MediaRecorder.
 */

export interface AyahVideoExportOptions {
  imageDataUrl: string;
  audioUrl: string;
  startTime?: number;
  endTime?: number;
  baseFileName: string;
  onProgress?: (label: string) => void;
}

export interface ExportedAyahVideo {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  fileName: string;
}

const stripExt = (name: string): string => name.replace(/\.[^.]+$/, '');

async function exportVideoViaServer(
  options: AyahVideoExportOptions
): Promise<ExportedAyahVideo> {
  const response = await fetch('/api/share/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: options.imageDataUrl,
      audioUrl: options.audioUrl,
      startTime: options.startTime ?? 0,
      endTime:
        options.endTime !== undefined && options.endTime < 9000
          ? options.endTime
          : null,
    }),
  });

  if (!response.ok) {
    throw new Error(`Server video export failed (${response.status})`);
  }

  const blob = await response.blob();
  if (!blob || blob.size < 1024) {
    throw new Error('Empty video blob from server');
  }

  return {
    blob,
    mimeType: 'video/mp4',
    extension: 'mp4',
    fileName: `${stripExt(options.baseFileName)}.mp4`,
  };
}

async function exportVideoViaBrowserRecorder(
  options: AyahVideoExportOptions
): Promise<ExportedAyahVideo> {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder not supported');
  }

  options.onProgress?.('جاري تجهيز الصوت والصورة...');

  // 1. Load PNG into an HTMLImageElement
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image for video'));
    el.src = options.imageDataUrl;
  });

  // Scale canvas to clean HD even dimensions (max 1080px wide)
  const scale = Math.min(1, 1080 / Math.max(1, img.naturalWidth));
  const width = Math.max(2, Math.floor((img.naturalWidth * scale) / 2) * 2);
  const height = Math.max(2, Math.floor((img.naturalHeight * scale) / 2) * 2);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  ctx.drawImage(img, 0, 0, width, height);

  // 2. Fetch and decode audio buffer
  const audioResp = await fetch(options.audioUrl, { mode: 'cors' });
  if (!audioResp.ok) throw new Error('Failed to fetch audio for video');
  const arrayBuffer = await audioResp.arrayBuffer();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('AudioContext unavailable');

  const audioCtx = new AudioCtx();
  try {
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);

    const startSec = Math.max(0, Math.min(options.startTime ?? 0, decoded.duration - 0.1));
    const endSec =
      options.endTime !== undefined && options.endTime < 9000 && options.endTime > startSec
        ? Math.min(options.endTime, decoded.duration)
        : decoded.duration;
    const durationSec = Math.max(0.4, endSec - startSec);

    const dest = audioCtx.createMediaStreamDestination();
    const source = audioCtx.createBufferSource();
    source.buffer = decoded;

    // Gentle loudness boost + peak protection so exported audio is clear and loud
    const gain = audioCtx.createGain();
    gain.gain.value = 1.9;
    const limiter = audioCtx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.05;

    source.connect(gain);
    gain.connect(limiter);
    limiter.connect(dest);

    const canvasStream = canvas.captureStream(15);
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const chosenMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    const recorder = new MediaRecorder(
      combinedStream,
      chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 2_500_000 } : undefined
    );

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const stoppedPromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        const finalMime = chosenMime || recorder.mimeType || 'video/webm';
        resolve(new Blob(chunks, { type: finalMime }));
      };
      recorder.onerror = () => reject(new Error('MediaRecorder error'));
    });

    // Redraw frame periodically so video encoder receives consistent keyframes
    const redrawTimer = window.setInterval(() => {
      ctx.drawImage(img, 0, 0, width, height);
    }, 200);

    options.onProgress?.('جاري تسجيل الفيديو مع التلاوة...');
    recorder.start(250);
    source.start(0, startSec, durationSec);

    await new Promise<void>((resolve) => {
      source.onended = () => resolve();
      window.setTimeout(resolve, Math.ceil((durationSec + 0.35) * 1000));
    });

    window.clearInterval(redrawTimer);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const blob = await stoppedPromise;
    combinedStream.getTracks().forEach((t) => t.stop());

    const isMp4 = (chosenMime || blob.type).includes('mp4');
    const extension: 'mp4' | 'webm' = isMp4 ? 'mp4' : 'webm';
    return {
      blob,
      mimeType: isMp4 ? 'video/mp4' : 'video/webm',
      extension,
      fileName: `${stripExt(options.baseFileName)}.${extension}`,
    };
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

export async function exportAyahShareVideo(
  options: AyahVideoExportOptions
): Promise<ExportedAyahVideo> {
  options.onProgress?.('جاري تجهيز الفيديو بجودة عالية...');
  try {
    return await exportVideoViaServer(options);
  } catch {
    return await exportVideoViaBrowserRecorder(options);
  }
}
