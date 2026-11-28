/**
 * Audiophile Transparent Audio Engine & Clickless Envelope Controller for Quran Recitations.
 *
 * Design:
 * - Zero EQ coloration, zero overdrive pre-gain, zero compressor/limiter pumping or clipping.
 *   Every reciter's studio recording plays at 100% pure, untouched original fidelity (unity 1.0x gain)
 *   so voices remain crystal-clear, warm, and completely free of distortion or background hiss boost.
 * - Creates AudioContext with `{ latencyHint: 'playback' }` for a rock-solid glitch-free playback
 *   buffer even while scrolling or navigating between pages and modals.
 * - Preserves silky clickless micro-fade envelopes (`muteAudioEnvelopeForSeek`, `rampAudioEnvelopeIn`,
 *   `fadeOutAndPauseAudio`) so MP3 seeks, pauses, and word jumps never click or pop.
 */

import { attachAudioElementToDom } from './backgroundAudioService';

export type AudioMasteringProfile = 'standard' | 'natural';

interface AudioChainNodes {
  envelopeGain: GainNode;
  profile: AudioMasteringProfile;
  pauseTimer: number | null;
  unmuteSafetyTimer: number | null;
}

let sharedAudioContext: AudioContext | null = null;
let contextListenersAttached = false;
const elementChains = new WeakMap<HTMLAudioElement, AudioChainNodes>();

const isIOSDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1)
  );
};

/**
 * On iOS Safari/PWA, WebKit suspends `AudioContext` immediately upon screen lock,
 * which silences any `<audio>` routed through `createMediaElementSource`.
 * Bypass Web Audio on iOS so background playback stays uninterrupted;
 * Desktop and Android use the transparent unity-gain clickless envelope node.
 */
const shouldUseNativeMobileAudio = (): boolean => {
  return isIOSDevice();
};

const attachAudioContextRecovery = (ctx: AudioContext): void => {
  if (contextListenersAttached || typeof document === 'undefined') return;
  contextListenersAttached = true;

  const tryResume = () => {
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      ctx.resume().catch(() => {});
    }
  };

  ctx.addEventListener('statechange', () => {
    if ((ctx.state as string) === 'interrupted') {
      tryResume();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      tryResume();
    }
  });
};

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioContext) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      // 'playback' latency hint allocates a larger, glitch-free hardware buffer
      // so audio never crackles or underruns during UI scrolling or page transitions.
      sharedAudioContext = new AudioCtx({ latencyHint: 'playback' });
      attachAudioContextRecovery(sharedAudioContext);
    } catch {
      try {
        sharedAudioContext = new AudioCtx();
        attachAudioContextRecovery(sharedAudioContext);
      } catch {
        return null;
      }
    }
  }
  return sharedAudioContext;
};

export const resumeAudioContextIfNeeded = (): void => {
  if (!sharedAudioContext) return;
  if (
    sharedAudioContext.state === 'suspended' ||
    (sharedAudioContext.state as string) === 'interrupted'
  ) {
    sharedAudioContext.resume().catch(() => {});
  }
};

/**
 * Prepares an HTMLAudioElement for background-safe, crystal-clear playback on mobile & desktop,
 * with pitch-preservation enabled and hidden DOM attachment for iOS/Android OS integration.
 */
export const createBoostedAudioElement = (): HTMLAudioElement => {
  const audio = new Audio();
  if (!isIOSDevice()) {
    audio.crossOrigin = 'anonymous';
  }
  audio.volume = 1.0;
  const pitchAware = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  };
  pitchAware.preservesPitch = true;
  pitchAware.webkitPreservesPitch = true;
  pitchAware.mozPreservesPitch = true;
  attachAudioElementToDom(audio);
  return audio;
};

/**
 * Cancels any pending deferred fade-out pause timer (call before starting/resuming playback).
 */
export const cancelPendingFadePause = (audio: HTMLAudioElement): void => {
  const nodes = elementChains.get(audio);
  if (!nodes) return;
  if (nodes.pauseTimer !== null) {
    window.clearTimeout(nodes.pauseTimer);
    nodes.pauseTimer = null;
  }
  if (nodes.unmuteSafetyTimer !== null) {
    window.clearTimeout(nodes.unmuteSafetyTimer);
    nodes.unmuteSafetyTimer = null;
  }
};

/**
 * Attaches the pure unity-gain clickless envelope node to an HTMLAudioElement once (except iOS)
 * and resumes AudioContext inside a user gesture.
 */
export const ensureAudioBoosterActive = (
  audio: HTMLAudioElement,
  profile: AudioMasteringProfile = 'standard'
): void => {
  audio.volume = 1.0;
  attachAudioElementToDom(audio);

  const existingNodes = elementChains.get(audio);
  if (!existingNodes && shouldUseNativeMobileAudio()) {
    // Keep `<audio>` completely native on iOS so lock-screen background playback never stalls.
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  let nodes = existingNodes;
  if (!nodes) {
    try {
      const source = ctx.createMediaElementSource(audio);
      const envelopeGain = ctx.createGain();
      envelopeGain.gain.value = 1.0;

      // Direct, bit-pure unity-gain path (no EQ, no compressor, no limiter distortion)
      source.connect(envelopeGain);
      envelopeGain.connect(ctx.destination);

      nodes = {
        envelopeGain,
        profile,
        pauseTimer: null,
        unmuteSafetyTimer: null,
      };
      elementChains.set(audio, nodes);
    } catch {
      // Fallback gracefully to direct native playback
    }
  } else {
    nodes.profile = profile;
  }

  if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
    ctx.resume().catch(() => {
      // Ignore autoplay resume rejection outside user gesture
    });
  }
};

/**
 * Mutes the output envelope cleanly right BEFORE seeking `audio.currentTime`
 * so the MP3 decoder seek discontinuity produces zero click or pop.
 */
export const muteAudioEnvelopeForSeek = (audio: HTMLAudioElement): void => {
  const ctx = getAudioContext();
  const nodes = elementChains.get(audio);
  if (!ctx || !nodes) return;
  cancelPendingFadePause(audio);
  try {
    const now = ctx.currentTime;
    nodes.envelopeGain.gain.cancelScheduledValues(now);
    nodes.envelopeGain.gain.setValueAtTime(nodes.envelopeGain.gain.value, now);
    nodes.envelopeGain.gain.linearRampToValueAtTime(0.0001, now + 0.004);
    // Failsafe: never allow the envelope to remain permanently muted if a seek event is dropped
    nodes.unmuteSafetyTimer = window.setTimeout(() => {
      nodes.unmuteSafetyTimer = null;
      if (!audio.paused) {
        rampAudioEnvelopeIn(audio, 0.015);
      }
    }, 900);
  } catch {
    // Ignore
  }
};

/**
 * Applies a silky fade-in ramp when starting or right after seeking a segment
 * so playback opens with zero clicks or pops.
 */
export const rampAudioEnvelopeIn = (audio: HTMLAudioElement, durationSec = 0.018): void => {
  const ctx = getAudioContext();
  const nodes = elementChains.get(audio);
  if (!ctx || !nodes) return;
  cancelPendingFadePause(audio);
  if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
    ctx.resume().catch(() => {});
  }
  try {
    const now = ctx.currentTime;
    nodes.envelopeGain.gain.cancelScheduledValues(now);
    if (ctx.state !== 'running') {
      // If AudioContext clock isn't ticking yet, snap gain straight to 1.0 so audio is audible the instant it resumes
      nodes.envelopeGain.gain.setValueAtTime(1.0, now);
    } else {
      nodes.envelopeGain.gain.setValueAtTime(Math.max(0.0001, nodes.envelopeGain.gain.value), now);
      nodes.envelopeGain.gain.linearRampToValueAtTime(1.0, now + durationSec);
    }
  } catch {
    try {
      nodes.envelopeGain.gain.value = 1.0;
    } catch {
      // Ignore
    }
  }
};

/**
 * Applies a soft micro fade-out ramp to prevent tail pops.
 */
export const rampAudioEnvelopeOut = (audio: HTMLAudioElement, durationSec = 0.02): void => {
  const ctx = getAudioContext();
  const nodes = elementChains.get(audio);
  if (!ctx || !nodes) return;
  try {
    const now = ctx.currentTime;
    nodes.envelopeGain.gain.cancelScheduledValues(now);
    nodes.envelopeGain.gain.setValueAtTime(nodes.envelopeGain.gain.value, now);
    nodes.envelopeGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);
  } catch {
    // Ignore
  }
};

/**
 * Smoothly fades the Web Audio output to silence BEFORE calling `audio.pause()`,
 * completely eliminating end-of-clip pops and clicks.
 * Automatically cancelled if a new clip starts playback before the fade completes.
 */
export const fadeOutAndPauseAudio = (audio: HTMLAudioElement, durationSec = 0.022): void => {
  const ctx = getAudioContext();
  const nodes = elementChains.get(audio);
  if (!ctx || !nodes || audio.paused) {
    if (nodes) cancelPendingFadePause(audio);
    audio.pause();
    return;
  }

  cancelPendingFadePause(audio);
  rampAudioEnvelopeOut(audio, durationSec);
  nodes.pauseTimer = window.setTimeout(() => {
    nodes.pauseTimer = null;
    audio.pause();
  }, Math.ceil(durationSec * 1000) + 4);
};
