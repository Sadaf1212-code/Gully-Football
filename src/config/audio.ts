export const AUDIO_CONFIG = {
  masterVolume: 0.45,
  kick: {
    startHz: 150,
    endHz: 46,
    durationSec: 0.11,
    noiseDurationSec: 0.06,
    volume: 0.55,
    minDeltaSpeed: 3.5,
  },
  whistle: {
    baseHz: 2820,
    harmonicHz: 3040,
    trillHz: 36,
    trillDepthHz: 90,
    shortSec: 0.22,
    longSec: 0.52,
    volume: 0.28,
  },
  crowd: {
    durationSec: 1.45,
    startFilterHz: 520,
    peakFilterHz: 1150,
    volume: 0.34,
  },
} as const;
