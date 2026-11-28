/**
 * Mobile Background Audio, Lock-Screen Media Session, and Wake Lock Service.
 *
 * Ensures Quran recitation (Continuous Play, Cumulative Linking, Page Auto-Listen,
 * and Repeat Loops) continues uninterrupted on Android Chrome, iOS Safari, and
 * installed PWAs when the screen locks or the user switches apps:
 * 1. Hidden DOM audio host with `playsinline` / `webkit-playsinline` attributes.
 * 2. In-memory silent PCM WAV keep-alive bridge active ONLY while a playback
 *    session is running so the mobile OS never revokes the background audio
 *    session during clip-to-clip pauses, network fetches, or rewinds.
 * 3. Full Media Session API metadata & lock-screen / Bluetooth / notification
 *    controls (`play`, `pause`, `nexttrack`, `previoustrack`, `stop`).
 * 4. Automatic Screen Wake Lock in foreground with visibilitychange re-acquire.
 */

export interface MediaSessionTrackInfo {
  title: string;
  artist: string;
  album?: string;
}

export interface MediaSessionActionCallbacks {
  onPlay?: () => void;
  onPause?: () => void;
  onNextTrack?: () => void;
  onPreviousTrack?: () => void;
  onStop?: () => void;
}

let hiddenAudioHost: HTMLDivElement | null = null;
let keepAliveAudio: HTMLAudioElement | null = null;
let keepAliveBlobUrl: string | null = null;
let keepAliveWanted = false;
let keepAliveUnlocked = false;

let wakeLockSentinel: WakeLockSentinel | null = null;
let wakeLockWanted = false;
let visibilityListenerAttached = false;

/**
 * Generates an in-memory 2-second silent 8kHz mono 16-bit PCM WAV Blob URL (~32KB).
 * Zero network cost and universally decodable on iOS Safari & Android Chrome.
 */
const createSilentWavBlobUrl = (): string | null => {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  const sampleRate = 8000;
  const durationSec = 2;
  const numSamples = sampleRate * durationSec;
  const dataByteLength = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataByteLength, true);
  // PCM samples remain 0 (pure silence)

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
};

/**
 * Mounts an `<audio>` element inside a hidden container in `document.body`
 * with mobile inline-playback attributes so iOS WebKit and Android Chrome
 * retain background playback reliably.
 */
export const attachAudioElementToDom = (audio: HTMLAudioElement): void => {
  if (typeof document === 'undefined' || !document.body) return;

  audio.setAttribute('playsinline', 'true');
  audio.setAttribute('webkit-playsinline', 'true');
  audio.setAttribute('x-webkit-airplay', 'allow');
  audio.preload = 'auto';

  if (!hiddenAudioHost || !document.body.contains(hiddenAudioHost)) {
    const existing = document.getElementById('quran-bg-audio-host') as HTMLDivElement | null;
    if (existing) {
      hiddenAudioHost = existing;
    } else {
      hiddenAudioHost = document.createElement('div');
      hiddenAudioHost.id = 'quran-bg-audio-host';
      hiddenAudioHost.setAttribute('aria-hidden', 'true');
      hiddenAudioHost.style.position = 'fixed';
      hiddenAudioHost.style.width = '1px';
      hiddenAudioHost.style.height = '1px';
      hiddenAudioHost.style.overflow = 'hidden';
      hiddenAudioHost.style.opacity = '0';
      hiddenAudioHost.style.pointerEvents = 'none';
      hiddenAudioHost.style.top = '-9999px';
      hiddenAudioHost.style.left = '-9999px';
      document.body.appendChild(hiddenAudioHost);
    }
  }

  if (audio.parentElement !== hiddenAudioHost) {
    hiddenAudioHost.appendChild(audio);
  }
};

const getOrCreateKeepAliveAudio = (): HTMLAudioElement | null => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (!keepAliveAudio) {
    if (!keepAliveBlobUrl) {
      keepAliveBlobUrl = createSilentWavBlobUrl();
    }
    if (!keepAliveBlobUrl) return null;

    const audio = new Audio();
    audio.src = keepAliveBlobUrl;
    audio.loop = true;
    // Non-zero tiny volume so iOS/Android keep the hardware audio session alive
    // while playing pure 0-amplitude PCM silence (100% inaudible).
    audio.volume = 0.01;
    attachAudioElementToDom(audio);
    keepAliveAudio = audio;
  }
  return keepAliveAudio;
};

/**
 * Call synchronously inside a user tap/gesture before starting audio playback.
 * Unlocks the silent background keep-alive bridge on iOS Safari & Android Chrome.
 */
export const unlockBackgroundAudio = (): void => {
  const audio = getOrCreateKeepAliveAudio();
  if (!audio) return;
  if (keepAliveUnlocked && !audio.paused) return;

  try {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          keepAliveUnlocked = true;
          // If no active background session is wanted right now, pause cleanly after unlock
          if (!keepAliveWanted && !audio.paused) {
            audio.pause();
          }
        })
        .catch(() => {
          // Ignore if invoked outside a user gesture
        });
    } else {
      keepAliveUnlocked = true;
    }
  } catch {
    // Ignore
  }
};

/**
 * Keeps the mobile OS audio session alive while reciting/auto-advancing,
 * and releases it cleanly whenever playback is paused or stopped.
 */
export const setBackgroundSessionActive = (active: boolean): void => {
  keepAliveWanted = active;
  const audio = getOrCreateKeepAliveAudio();
  if (!audio) return;

  if (active) {
    if (audio.paused) {
      audio
        .play()
        .then(() => {
          keepAliveUnlocked = true;
        })
        .catch(() => {
          // Will unlock on the next user gesture
        });
    }
  } else if (!audio.paused) {
    audio.pause();
  }
};

const requestWakeLockInternal = async (): Promise<void> => {
  if (
    !wakeLockWanted ||
    typeof document === 'undefined' ||
    document.visibilityState !== 'visible' ||
    typeof navigator === 'undefined' ||
    !('wakeLock' in navigator)
  ) {
    return;
  }
  if (wakeLockSentinel && !wakeLockSentinel.released) return;

  try {
    const sentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel = sentinel;
    sentinel.addEventListener('release', () => {
      if (wakeLockSentinel === sentinel) {
        wakeLockSentinel = null;
      }
    });
  } catch {
    // Wake Lock can fail in low-battery mode or unsupported browsers; ignore safely
  }
};

const ensureVisibilityReacquireListener = (): void => {
  if (visibilityListenerAttached || typeof document === 'undefined') return;
  visibilityListenerAttached = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (wakeLockWanted) {
        void requestWakeLockInternal();
      }
      if (keepAliveWanted && keepAliveAudio && keepAliveAudio.paused) {
        keepAliveAudio.play().catch(() => {});
      }
    }
  });
};

/**
 * Acquires Screen Wake Lock while actively playing in the foreground
 * and releases it immediately on pause/stop.
 */
export const setWakeLockActive = (active: boolean): void => {
  wakeLockWanted = active;
  ensureVisibilityReacquireListener();

  if (active) {
    void requestWakeLockInternal();
  } else if (wakeLockSentinel) {
    const toRelease = wakeLockSentinel;
    wakeLockSentinel = null;
    toRelease.release().catch(() => {});
  }
};

const getArtworkList = (): MediaImage[] => {
  if (typeof window === 'undefined') return [];
  try {
    const baseHref = window.location.href;
    return [
      { src: new URL('./pwa-192x192.png', baseHref).href, sizes: '192x192', type: 'image/png' },
      { src: new URL('./pwa-512x512.png', baseHref).href, sizes: '512x512', type: 'image/png' },
    ];
  } catch {
    return [];
  }
};

/**
 * Updates OS lock-screen and notification media card metadata (Surah, Ayah, Reciter).
 */
export const updateMediaSessionMetadata = (info: MediaSessionTrackInfo): void => {
  if (
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    typeof MediaMetadata === 'undefined'
  ) {
    return;
  }
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: info.title,
      artist: info.artist,
      album: info.album ?? 'حفظ القرآن الكريم',
      artwork: getArtworkList(),
    });
  } catch {
    // Ignore unsupported browsers
  }
};

/**
 * Syncs lock-screen play/pause indicator state.
 */
export const updateMediaSessionPlaybackState = (
  state: 'playing' | 'paused' | 'none'
): void => {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = state;
  } catch {
    // Ignore
  }
};

/**
 * Updates lock-screen playback position/speed when supported.
 */
export const updateMediaSessionPositionState = (
  duration: number,
  position: number,
  playbackRate = 1
): void => {
  if (
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    typeof navigator.mediaSession.setPositionState !== 'function'
  ) {
    return;
  }
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return;
  try {
    const safeRate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
    const safePos = Math.min(Math.max(0, position), duration);
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: safeRate,
      position: safePos,
    });
  } catch {
    // Ignore strict validation rejections on some browsers
  }
};

/**
 * Registers lock-screen, notification bar, and Bluetooth/headset media controls.
 */
export const registerMediaSessionHandlers = (
  callbacks: MediaSessionActionCallbacks
): (() => void) => {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return () => {};
  }

  const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Action not supported on this platform
    }
  };

  safeSet('play', callbacks.onPlay ? () => callbacks.onPlay?.() : null);
  safeSet('pause', callbacks.onPause ? () => callbacks.onPause?.() : null);
  safeSet('nexttrack', callbacks.onNextTrack ? () => callbacks.onNextTrack?.() : null);
  safeSet('previoustrack', callbacks.onPreviousTrack ? () => callbacks.onPreviousTrack?.() : null);
  safeSet('stop', callbacks.onStop ? () => callbacks.onStop?.() : null);

  return () => {
    safeSet('play', null);
    safeSet('pause', null);
    safeSet('nexttrack', null);
    safeSet('previoustrack', null);
    safeSet('stop', null);
  };
};
