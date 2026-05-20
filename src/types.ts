export type EffectMode = 'flow' | 'pulse' | 'vortex' | 'wave' | 'burst';

export interface EffectPreset {
  id: EffectMode;
  label: string;
}

export const EFFECT_PRESETS: EffectPreset[] = [
  { id: 'flow', label: 'Flow' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'vortex', label: 'Vortex' },
  { id: 'wave', label: 'Wave' },
  { id: 'burst', label: 'Burst' },
];

export interface ParticleParams {
  count: number;
  size: number;
  speed: number;
  reactivity: number;
  hueShift: number;
  damping: number;
}

export const DEFAULT_PARAMS: ParticleParams = {
  count: 25000,
  size: 0.74,
  speed: 1.0,
  reactivity: 0.72,
  hueShift: 260,
  damping: 0.93,
};

export interface AudioState {
  isPlaying: boolean;
  fileName: string | null;
  leftLevel: number;
  rightLevel: number;
  sampleRate: number;
  fftSize: number;
  lowEnergy: number;
  midEnergy: number;
  highEnergy: number;
}

export interface DebugInfo {
  fps: number;
  particleCount: number;
  renderTime: number;
  audioLevel: number;
  sampleRate: number;
  fftSize: number;
  lowEnergy: number;
  midEnergy: number;
  highEnergy: number;
}
