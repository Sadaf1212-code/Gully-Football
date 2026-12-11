import { AUDIO_CONFIG } from '../config/audio';
import type { MatchState } from '../sim/match';

export interface SoundManager {
  unlock(): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  toggleMute(): boolean;
  playKick(intensity?: number): void;
  playWhistle(kind?: 'short' | 'long'): void;
  playCrowdCheer(): void;
  dispose(): void;
}

/** Lightweight procedural Web Audio synthesizer for kick, whistle, and crowd sounds. */
export function createSoundManager(): SoundManager {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let muted = false;

  const ensureContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : AUDIO_CONFIG.masterVolume;
      masterGain.connect(ctx.destination);
      noiseBuffer = buildNoiseBuffer(ctx, 1.6);
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  };

  return {
    unlock(): void {
      ensureContext();
    },

    isMuted(): boolean {
      return muted;
    },

    setMuted(next: boolean): void {
      muted = next;
      if (masterGain && ctx) {
        masterGain.gain.setValueAtTime(muted ? 0 : AUDIO_CONFIG.masterVolume, ctx.currentTime);
      }
    },

    toggleMute(): boolean {
      this.setMuted(!muted);
      return muted;
    },

    playKick(intensity = 1): void {
      if (muted) return;
      const audio = ensureContext();
      if (!audio || !masterGain) return;

      const now = audio.currentTime;
      const vol = Math.min(1, Math.max(0.25, intensity)) * AUDIO_CONFIG.kick.volume;

      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(AUDIO_CONFIG.kick.startHz, now);
      osc.frequency.exponentialRampToValueAtTime(
        AUDIO_CONFIG.kick.endHz,
        now + AUDIO_CONFIG.kick.durationSec,
      );
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + AUDIO_CONFIG.kick.durationSec);
      osc.connect(gain).connect(masterGain);
      osc.start(now);
      osc.stop(now + AUDIO_CONFIG.kick.durationSec);

      if (noiseBuffer) {
        const src = audio.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = audio.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        const nGain = audio.createGain();
        nGain.gain.setValueAtTime(vol * 0.45, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + AUDIO_CONFIG.kick.noiseDurationSec);
        src.connect(filter).connect(nGain).connect(masterGain);
        src.start(now);
        src.stop(now + AUDIO_CONFIG.kick.noiseDurationSec);
      }
    },

    playWhistle(kind: 'short' | 'long' = 'short'): void {
      if (muted) return;
      const audio = ensureContext();
      if (!audio || !masterGain) return;

      const now = audio.currentTime;
      const dur = kind === 'long' ? AUDIO_CONFIG.whistle.longSec : AUDIO_CONFIG.whistle.shortSec;

      const osc1 = audio.createOscillator();
      const osc2 = audio.createOscillator();
      const lfo = audio.createOscillator();
      const lfoGain = audio.createGain();
      const gain = audio.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(AUDIO_CONFIG.whistle.baseHz, now);
      osc2.frequency.setValueAtTime(AUDIO_CONFIG.whistle.harmonicHz, now);

      lfo.frequency.value = AUDIO_CONFIG.whistle.trillHz;
      lfoGain.gain.value = AUDIO_CONFIG.whistle.trillDepthHz;
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(AUDIO_CONFIG.whistle.volume, now + 0.015);
      gain.gain.setValueAtTime(AUDIO_CONFIG.whistle.volume * 0.9, now + dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(masterGain);

      lfo.start(now);
      osc1.start(now);
      osc2.start(now);
      lfo.stop(now + dur);
      osc1.stop(now + dur);
      osc2.stop(now + dur);
    },

    playCrowdCheer(): void {
      if (muted) return;
      const audio = ensureContext();
      if (!audio || !masterGain || !noiseBuffer) return;

      const now = audio.currentTime;
      const dur = AUDIO_CONFIG.crowd.durationSec;

      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(AUDIO_CONFIG.crowd.startFilterHz, now);
      filter.frequency.linearRampToValueAtTime(AUDIO_CONFIG.crowd.peakFilterHz, now + 0.35);
      filter.frequency.linearRampToValueAtTime(AUDIO_CONFIG.crowd.startFilterHz, now + dur);

      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(AUDIO_CONFIG.crowd.volume, now + 0.14);
      gain.gain.setValueAtTime(AUDIO_CONFIG.crowd.volume * 0.85, now + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter).connect(gain).connect(masterGain);
      src.start(now);
      src.stop(now + dur);
    },

    dispose(): void {
      if (ctx) {
        void ctx.close();
        ctx = null;
        masterGain = null;
        noiseBuffer = null;
      }
    },
  };
}

/** Triggers kick, whistle, and crowd audio by diffing consecutive MatchStates. */
export function triggerMatchAudio(
  sound: SoundManager,
  prev: MatchState | null,
  next: MatchState,
): void {
  if (!prev) {
    sound.playWhistle('short');
    return;
  }

  const ev = next.lastEvent;
  if (ev && ev !== prev.lastEvent) {
    if (ev.type === 'goal') {
      sound.playWhistle('short');
      sound.playCrowdCheer();
      return;
    }
    if (ev.type === 'halftime' || ev.type === 'fulltime') {
      sound.playWhistle('long');
      return;
    }
    if (ev.type === 'kickoff' || ev.type === 'rematch') {
      sound.playWhistle('short');
      return;
    }
  }

  const dv = Math.hypot(
    next.ball.vel.x - prev.ball.vel.x,
    next.ball.vel.y - prev.ball.vel.y,
  );
  if (dv >= AUDIO_CONFIG.kick.minDeltaSpeed && next.tick !== prev.tick) {
    sound.playKick(Math.min(1, dv / 16));
  }
}

function buildNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
