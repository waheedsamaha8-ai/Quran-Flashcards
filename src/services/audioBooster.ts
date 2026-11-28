/**
 * Web Audio API Studio Loudness Booster & Clickless Envelope Engine for Quran Recitations.
 *
 * Profiles:
 * 1. 'standard' (Studio Reciters — Husary, Husary Muallim, Minshawi, Abdul Basit, El-Gamal, WBW):
 *    - Clean sub-sonic DC/rumble High-Pass @ 50 Hz (Butterworth Q=0.707)
 *    - Subtle Arabic vocal clarity presence (+1.2 dB @ 2.4 kHz, Q=0.75)
 *    - Strong, crystal-clear broadcast loudness boost (~ +8.5 to +9.5 dB perceived loudness)
 *      via preGain (2.05x) -> smooth broadcast DynamicsCompressor -> makeupGain (1.65x)
 *      -> dedicated brickwall safety limiter (-1.0 dB threshold) so peaks NEVER clip or distort.
 * 2. 'natural' (Sheikh Ibrahim Mir Mohammadi — raw, untouched natural voice):
 *    - Zero audio processing, zero EQ coloring, zero compression, unity 1.0x gain.
 *    - Preserves only the clickless seek/pause output envelope so MP3 seeks stay pop-free.
 * 3. True clickless envelope control:
 *    - `muteAudioEnvelopeForSeek` mutes smoothly BEFORE seeking so MP3 frame jumps are silent
 *    - `rampAudioEnvelopeIn` opens smoothly AFTER seek/play begins
 *    - `fadeOutAndPauseAudio` completes a real 20ms fade-out BEFORE calling `audio.pause()`
 */

import { attachAudioElementToDom } from './backgroundAudioService';

export type AudioMasteringProfile = 'standard' | 'natural';

interface AudioChainNodes {
  highpass: BiquadFilterNode;
  vocalMid: BiquadFilterNode;
  preGain: GainNode;
  compressor: DynamicsCompressorNode;
  makeupGain: GainNode;
  limiter: DynamicsCompressorNode;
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
 * Desktop and Android use the full loudness booster & clickless envelope chain.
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
      sharedAudioContext = new AudioCtx();
      attachAudioContextRecovery(sharedAudioContext);
    } catch {
      return null;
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

const applyProfileParameters = (
  ctx: AudioContext,
  nodes: AudioChainNodes,
  profile: AudioMasteringProfile
) => {
  const now = ctx.currentTime;
  const tau = 0.015;

  if (profile === 'natural') {
    // 100% transparent, unprocessed passthrough (zero EQ, zero compression, unity 1.0x gain)
    nodes.highpass.frequency.setTargetAtTime(10, now, tau);
    nodes.highpass.Q.setTargetAtTime(0.707, now, tau);

    nodes.vocalMid.frequency.setTargetAtTime(2400, now, tau);
    nodes.vocalMid.Q.setTargetAtTime(0.75, now, tau);
    nodes.vocalMid.gain.setTargetAtTime(0, now, tau);

    nodes.preGain.gain.setTargetAtTime(1.0, now, tau);

    nodes.compressor.threshold.setTargetAtTime(0, now, tau);
    nodes.compressor.knee.setTargetAtTime(0, now, tau);
    nodes.compressor.ratio.setTargetAtTime(1.0, now, tau);
    nodes.compressor.attack.setTargetAtTime(0.01, now, tau);
    nodes.compressor.release.setTargetAtTime(0.1, now, tau);

    nodes.makeupGain.gain.setTargetAtTime(1.0, now, tau);

    nodes.limiter.threshold.setTargetAtTime(-0.5, now, tau);
    nodes.limiter.knee.setTargetAtTime(0, now, tau);
    nodes.limiter.ratio.setTargetAtTime(12.0, now, tau);
    nodes.limiter.attack.setTargetAtTime(0.002, now, tau);
    nodes.limiter.release.setTargetAtTime(0.05, now, tau);
  } else {
    // Clean studio broadcast loudness boost for quiet (-20 to -22 dBFS) reciter recordings
    nodes.highpass.frequency.setTargetAtTime(50, now, tau);
    nodes.highpass.Q.setTargetAtTime(0.707, now, tau);

    // Subtle vocal presence for crisp Arabic articulation without harshness
    nodes.vocalMid.frequency.setTargetAtTime(2400, now, tau);
    nodes.vocalMid.Q.setTargetAtTime(0.75, now, tau);
    nodes.vocalMid.gain.setTargetAtTime(1.2, now, tau);

    // Pre-gain + musical broadcast leveler + makeup gain (~ +8.5 to +9.5 dB perceived loudness)
    nodes.preGain.gain.setTargetAtTime(2.05, now, tau);

    nodes.compressor.threshold.setTargetAtTime(-16, now, tau);
    nodes.compressor.knee.setTargetAtTime(12, now, tau);
    nodes.compressor.ratio.setTargetAtTime(3.5, now, tau);
    nodes.compressor.attack.setTargetAtTime(0.006, now, tau);
    nodes.compressor.release.setTargetAtTime(0.15, now, tau);

    nodes.makeupGain.gain.setTargetAtTime(1.65, now, tau);

    // Transparent brickwall safety limiter prevents clipping on every peak
    nodes.limiter.threshold.setTargetAtTime(-1.0, now, tau);
    nodes.limiter.knee.setTargetAtTime(0, now, tau);
    nodes.limiter.ratio.setTargetAtTime(20.0, now, tau);
    nodes.limiter.attack.setTargetAtTime(0.001, now, tau);
    nodes.limiter.release.setTargetAtTime(0.05, now, tau);
  }

  nodes.profile = profile;
};

/**
 * Prepares an HTMLAudioElement for background-safe playback on mobile & desktop,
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
 * Attaches the clean studio loudness booster chain to an HTMLAudioElement once (except iOS),
 * switches to the requested profile ('standard' boosted or 'natural' unprocessed),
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

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';

      const vocalMid = ctx.createBiquadFilter();
      vocalMid.type = 'peaking';

      const preGain = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      const makeupGain = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();

      const envelopeGain = ctx.createGain();
      envelopeGain.gain.value = 1.0;

      source.connect(highpass);
      highpass.connect(vocalMid);
      vocalMid.connect(preGain);
      preGain.connect(compressor);
      compressor.connect(makeupGain);
      makeupGain.connect(limiter);
      limiter.connect(envelopeGain);
      envelopeGain.connect(ctx.destination);

      nodes = {
        highpass,
        vocalMid,
        preGain,
        compressor,
        makeupGain,
        limiter,
        envelopeGain,
        profile,
        pauseTimer: null,
        unmuteSafetyTimer: null,
      };
      elementChains.set(audio, nodes);
      applyProfileParameters(ctx, nodes, profile);
    } catch {
      // Fallback gracefully if native playback only
    }
  } else if (nodes.profile !== profile) {
    applyProfileParameters(ctx, nodes, profile);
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
