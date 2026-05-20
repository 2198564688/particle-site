import * as THREE from 'three';
import type { AudioData } from '../hooks/useAudioAnalyser';
import type { EffectMode, ParticleParams } from '../types';

const VERTEX_SHADER = /* glsl */ `
  uniform float uSize;
  uniform float uAudioBoost;
  attribute vec3 aColor;
  attribute float aParticleSize;
  varying vec3 vColor;
  varying float vGlow;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float perspective = 38.0 / max(1.0, -mvPosition.z);
    gl_PointSize = max(1.0, uSize * aParticleSize * perspective * (1.0 + uAudioBoost * 0.42));
    gl_Position = projectionMatrix * mvPosition;
    vColor = aColor;
    vGlow = clamp(0.58 + uAudioBoost * 0.42, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vGlow;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;

    float core = 1.0 - smoothstep(0.0, 0.34, d);
    float body = 1.0 - smoothstep(0.12, 0.78, d);
    float halo = 1.0 - smoothstep(0.28, 1.0, d);
    float alpha = (core * 0.4 + body * 0.2 + halo * 0.11) * vGlow;
    vec3 color = vColor * (0.54 + core * 1.14 + halo * 0.34);

    gl_FragColor = vec4(color, alpha);
  }
`;

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0: number, edge1: number, value: number) {
  const x = clamp01((value - edge0) / (edge1 - edge0));
  return x * x * (3 - 2 * x);
}

function setHslColor(target: Float32Array, offset: number, h: number, s: number, l: number) {
  const hue = ((h % 1) + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    let v = t;
    if (v < 0) v += 1;
    if (v > 1) v -= 1;
    if (v < 1 / 6) return p + (q - p) * 6 * v;
    if (v < 1 / 2) return q;
    if (v < 2 / 3) return p + (q - p) * (2 / 3 - v) * 6;
    return p;
  };

  target[offset] = channel(hue + 1 / 3);
  target[offset + 1] = channel(hue);
  target[offset + 2] = channel(hue - 1 / 3);
}

export class ParticleEngine {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private geometry: THREE.BufferGeometry | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private particles: THREE.Points | null = null;
  private basePositions: Float32Array;
  private phases: Float32Array;
  private currColors: Float32Array;
  private particleSizes: Float32Array;
  private radialFactors: Float32Array;
  private spinDirections: Float32Array;
  private count: number;
  private startTime: number;
  private mode: EffectMode = 'flow';
  private audioData: AudioData | null = null;
  private params: ParticleParams;
  private animId: number = 0;
  private imagePositions: Float32Array | null = null;
  private imageColors: Float32Array | null = null;
  private transitionT: number = 1;
  private mouseX: number = 0;
  private mouseY: number = 0;
  private mouseActive: boolean = false;
  private storedImageData: ImageData | null = null;
  private burstEnergy: number = 0;
  private previousBeat: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.count = 25000;
    this.startTime = performance.now();
    this.params = {
      count: 25000, size: 0.74, speed: 1.0,
      reactivity: 0.72, hueShift: 260, damping: 0.93,
    };

    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: false, preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x02040b, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.z = 6.2;

    const st = this.buildState(this.count);
    this.basePositions = st.positions;
    this.phases = st.phases;
    this.currColors = st.colors;
    this.particleSizes = st.sizes;
    this.radialFactors = st.radialFactors;
    this.spinDirections = st.spinDirections;
    this.buildParticles();
  }

  private buildState(count: number) {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const radialFactors = new Float32Array(count);
    const spinDirections = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const ribbon = i / Math.max(1, count - 1);
      const arm = i % 5;
      const airy = Math.random();
      const isHalo = airy > 0.78;
      const spiralProgress = Math.pow(ribbon, 0.74);
      const radius = isHalo
        ? 2.4 + Math.random() * 2.3
        : 0.08 + spiralProgress * 3.35 + (Math.random() - 0.5) * 0.16;
      const twist = isHalo
        ? i * GOLDEN_ANGLE
        : spiralProgress * TAU * 4.9 + (arm / 5) * TAU + Math.sin(ribbon * TAU * 6.0) * 0.22 + (Math.random() - 0.5) * (0.24 + spiralProgress * 0.22);
      const verticalSqueeze = isHalo ? 0.92 : 0.64 + Math.sin(ribbon * TAU * 3.0) * 0.06;

      positions[i3] = Math.cos(twist) * radius;
      positions[i3 + 1] = Math.sin(twist) * radius * verticalSqueeze;
      positions[i3 + 2] = (Math.random() - 0.5) * (isHalo ? 1.7 : 0.8) - 0.35 + Math.sin(ribbon * TAU * 2.0) * 0.18;
      phases[i] = Math.random() * TAU;
      radialFactors[i] = radius / 4.8;
      spinDirections[i] = Math.random() > 0.5 ? 1 : -1;
      sizes[i] = isHalo ? 0.48 + Math.random() * 0.62 : 0.68 + Math.random() * 1.06;

      const outward = clamp01(radius / 3.7);
      setHslColor(colors, i3, 0.78 - outward * 0.25 + Math.random() * 0.035, 0.88, 0.54);
    }

    return { positions, phases, colors, sizes, radialFactors, spinDirections };
  }

  private buildParticles() {
    if (this.geometry) this.geometry.dispose();
    if (this.material) this.material.dispose();
    if (this.particles) this.scene.remove(this.particles);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.basePositions), 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(this.currColors), 3));
    geo.setAttribute('aParticleSize', new THREE.BufferAttribute(new Float32Array(this.particleSizes), 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uSize: { value: this.params.size },
        uAudioBoost: { value: 0.08 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });

    this.geometry = geo;
    this.material = mat;
    this.particles = new THREE.Points(geo, mat);
    this.scene.add(this.particles);
  }

  setMode(mode: EffectMode) { this.mode = mode; }

  setMouse(x: number, y: number) {
    this.mouseX = x;
    this.mouseY = y;
    this.mouseActive = true;
  }

  clearMouse() { this.mouseActive = false; }

  setParams(params: ParticleParams) {
    this.params = params;
    if (this.material) this.material.uniforms.uSize.value = params.size;
    if (params.count !== this.count) {
      this.count = params.count;
      const st = this.buildState(this.count);
      this.basePositions = st.positions;
      this.phases = st.phases;
      this.currColors = st.colors;
      this.particleSizes = st.sizes;
      this.radialFactors = st.radialFactors;
      this.spinDirections = st.spinDirections;
      this.buildParticles();
      if (this.storedImageData) {
        this.sampleImageData(this.storedImageData);
        this.transitionT = 1;
      }
    }
  }

  setAudioData(data: AudioData | null) { this.audioData = data; }

  setImageData(imageData: ImageData | null) {
    this.storedImageData = imageData;
    if (!imageData) {
      this.imagePositions = null;
      this.imageColors = null;
      this.transitionT = 0;
      return;
    }
    this.sampleImageData(imageData);
    this.transitionT = 0;
  }

  private sampleImageData(imageData: ImageData) {
    const { data, width, height } = imageData;
    const aspect = width / height;
    const scale = aspect > 1 ? 5.9 : 5.9 * aspect;
    const yScale = aspect > 1 ? 5.9 / aspect : 5.9;

    const pixels: { x: number; y: number; r: number; g: number; b: number; weight: number }[] = [];
    const step = Math.max(1, Math.floor(Math.sqrt((width * height) / (this.count * 1.45))));

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        if (a < 24) continue;

        const brightness = (r + g + b) / 3;
        const saturation = Math.max(r, g, b) - Math.min(r, g, b);
        if (brightness > 232 && saturation < 26) continue;

        const contrast = Math.max(0.22, (255 - brightness) / 255 + saturation / 360);
        pixels.push({ x, y, r: r / 255, g: g / 255, b: b / 255, weight: contrast });
      }
    }

    const imgPos = new Float32Array(this.count * 3);
    const imgCol = new Float32Array(this.count * 3);

    for (let i = pixels.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pixels[i], pixels[j]] = [pixels[j], pixels[i]];
    }

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const p = pixels.length > 0 ? pixels[i % pixels.length] : null;
      if (p) {
        const jitter = i >= pixels.length ? 0.018 : 0.006;
        imgPos[i3] = ((p.x / width) - 0.5) * scale + (Math.random() - 0.5) * jitter;
        imgPos[i3 + 1] = (0.5 - (p.y / height)) * yScale + (Math.random() - 0.5) * jitter;
        imgPos[i3 + 2] = (Math.random() - 0.5) * (0.12 + p.weight * 0.16);
        imgCol[i3] = Math.min(1, p.r * 1.12 + 0.04);
        imgCol[i3 + 1] = Math.min(1, p.g * 1.12 + 0.04);
        imgCol[i3 + 2] = Math.min(1, p.b * 1.16 + 0.08);
      } else {
        const angle = i * GOLDEN_ANGLE;
        const radius = Math.sqrt(i / this.count) * 3.0;
        imgPos[i3] = Math.cos(angle) * radius * aspect;
        imgPos[i3 + 1] = Math.sin(angle) * radius;
        imgPos[i3 + 2] = (Math.random() - 0.5) * 0.7;
        setHslColor(imgCol, i3, 0.7 + Math.random() * 0.08, 0.72, 0.42);
      }
    }

    this.imagePositions = imgPos;
    this.imageColors = imgCol;
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private updateParticles(elapsed: number) {
    if (!this.geometry) return;
    const positionAttr = this.geometry.attributes.position;
    const colorAttr = this.geometry.attributes.aColor;
    const pos = positionAttr.array as Float32Array;
    const col = colorAttr.array as Float32Array;
    const { speed, reactivity, damping } = this.params;
    const t = elapsed * speed;
    const audio = this.audioData;
    const low = audio ? audio.lowEnergy : 0.08;
    const mid = audio ? audio.midEnergy : 0.06;
    const high = audio ? audio.highEnergy : 0.04;
    const beat = clamp01(low * 0.58 + mid * 0.3 + high * 0.12);
    const weighted = audio ? beat : 0.16 + Math.sin(t * 0.7) * 0.035;
    const audioBoost = clamp01(weighted * reactivity * 1.15 + (audio ? 0.02 : 0.055));

    if (this.material) this.material.uniforms.uAudioBoost.value = audioBoost;

    const beatRise = Math.max(0, beat - this.previousBeat);
    this.burstEnergy = Math.max(this.burstEnergy * 0.9, beatRise * 5.5);
    if (beat > 0.24 && beatRise > 0.025) this.burstEnergy = Math.max(this.burstEnergy, beat * 1.45);
    this.previousBeat = beat * 0.72 + this.previousBeat * 0.28;

    const hasImage = this.imagePositions !== null;
    const targetTransition = hasImage ? 1 : 0;
    this.transitionT += (targetTransition - this.transitionT) * (hasImage ? 0.045 : 0.06);
    const imageMix = smoothstep(0, 1, this.transitionT);

    const mx = this.mouseX * 4.2;
    const my = -this.mouseY * 2.65;
    const mouseRadius = 1.05 + audioBoost * 0.5;
    const mouseInfluence = 0.72 + audioBoost * 0.7;
    const dampingLerp = Math.max(0.024, (1 - damping) * 0.42 + 0.028 + imageMix * 0.032);

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const bx = this.basePositions[i3];
      const by = this.basePositions[i3 + 1];
      const bz = this.basePositions[i3 + 2];
      const phase = this.phases[i];
      const radial = this.radialFactors[i];
      const angle = Math.atan2(by, bx);
      const dist = Math.sqrt(bx * bx + by * by) || 0.001;
      const localBand = audio?.freqData.length
        ? audio.freqData[(i * 37) % audio.freqData.length] / 255
        : 0.18 + Math.sin(phase + t) * 0.06;
      const reactive = reactivity * (0.26 + localBand * 0.74);

      let tx = bx;
      let ty = by;
      let tz = bz;

      switch (this.mode) {
        case 'flow': {
          const stream = t * (0.32 + low * 1.2) + phase;
          const bend = Math.sin(stream + by * 1.7) * (0.24 + reactive * 0.28);
          const slide = Math.cos(stream * 0.72 + bx * 1.2) * (0.18 + mid * reactivity);
          tx = bx + Math.cos(angle + Math.PI / 2) * bend + slide * 0.28;
          ty = by + Math.sin(angle + Math.PI / 2) * bend * 0.7 + Math.sin(stream * 0.9) * 0.18;
          tz = bz + Math.sin(stream + dist * 1.4) * (0.2 + high * 0.55);
          break;
        }
        case 'pulse': {
          const ripple = Math.sin(dist * 3.6 - t * (3.1 + mid * 5.2) + phase) * 0.5 + 0.5;
          const scale = 1 + (0.08 + beat * 0.9 + ripple * mid * 0.42) * reactivity;
          tx = bx * scale;
          ty = by * scale;
          tz = bz + Math.sin(t * 2.4 + phase) * (0.1 + beat * 0.34);
          break;
        }
        case 'vortex': {
          const spin = t * (0.42 + high * 2.5) * this.spinDirections[i] + (1 - radial) * 1.1;
          const twist = angle + spin + Math.sin(t + phase) * 0.16;
          const vortexRadius = dist * (0.94 + Math.sin(t * 1.2 + radial * 8) * 0.05);
          tx = Math.cos(twist) * vortexRadius;
          ty = Math.sin(twist) * vortexRadius * (0.75 + Math.sin(t * 0.6) * 0.05);
          tz = bz + Math.sin(t * 2.2 + dist * 2.4 + phase) * (0.18 + high * 0.72);
          break;
        }
        case 'wave': {
          const wave = Math.sin(bx * 2.4 + t * (1.7 + low * 3.2) + phase);
          const cross = Math.cos(by * 2.8 - t * (1.2 + high * 2.4));
          tx = bx + cross * 0.16;
          ty = by + wave * (0.22 + weighted * reactivity * 0.85);
          tz = bz + (wave + cross) * (0.18 + mid * 0.6);
          break;
        }
        case 'burst': {
          const force = (this.burstEnergy + beat * 0.5) * reactivity;
          const pulse = Math.sin(t * 5 + phase) * 0.08;
          tx = bx * (1 + force * (0.3 + radial) + pulse);
          ty = by * (1 + force * (0.3 + radial) + pulse);
          tz = bz + (radial - 0.45) * force * 1.2 + Math.sin(t * 3 + phase) * 0.1;
          break;
        }
      }

      if (imageMix > 0 && this.imagePositions) {
        const ix = this.imagePositions[i3];
        const iy = this.imagePositions[i3 + 1];
        const iz = this.imagePositions[i3 + 2];
        const imageBreath = 1 + (beat * 0.18 + localBand * 0.05) * reactivity;
        const imageWave = Math.sin(ix * 2.7 + iy * 1.8 + t * 2.2 + phase) * (0.04 + weighted * 0.12);
        tx = tx * (1 - imageMix) + (ix * imageBreath + imageWave) * imageMix;
        ty = ty * (1 - imageMix) + (iy * imageBreath + imageWave * 0.45) * imageMix;
        tz = tz * (1 - imageMix) + (iz + imageWave + (localBand - 0.5) * reactivity * 0.26) * imageMix;
      }

      if (this.mouseActive) {
        const dx = pos[i3] - mx;
        const dy = pos[i3 + 1] - my;
        const mouseDist = Math.sqrt(dx * dx + dy * dy);
        if (mouseDist < mouseRadius && mouseDist > 0.001) {
          const force = (1 - mouseDist / mouseRadius) * mouseInfluence * (1 - imageMix * 0.45);
          tx += (dx / mouseDist) * force;
          ty += (dy / mouseDist) * force;
          tz += force * 0.16;
        }
      }

      pos[i3] += (tx - pos[i3]) * dampingLerp;
      pos[i3 + 1] += (ty - pos[i3 + 1]) * dampingLerp;
      pos[i3 + 2] += (tz - pos[i3 + 2]) * dampingLerp;

      let tr: number;
      let tg: number;
      let tb: number;
      if (imageMix > 0 && this.imageColors) {
        const h = this.params.hueShift / 360;
        tr = this.imageColors[i3] * (1 + audioBoost * 0.45) + (0.13 + h * 0.08) * (1 - imageMix);
        tg = this.imageColors[i3 + 1] * (1 + mid * reactivity * 0.5) + 0.08 * (1 - imageMix);
        tb = this.imageColors[i3 + 2] * (1 + high * reactivity * 0.58) + 0.18 * (1 - imageMix);
      } else {
        const hue = this.params.hueShift / 360 - radial * 0.18 + high * 0.08 + Math.sin(t * 0.16 + phase) * 0.02;
        const light = 0.5 + (1 - radial) * 0.12 + audioBoost * 0.18;
        setHslColor(col, i3, hue, 0.82, light);
        tr = col[i3];
        tg = col[i3 + 1];
        tb = col[i3 + 2];
      }

      const colorLerp = imageMix > 0 ? 0.1 : 0.045;
      col[i3] += (Math.min(1.4, tr) - col[i3]) * colorLerp;
      col[i3 + 1] += (Math.min(1.4, tg) - col[i3 + 1]) * colorLerp;
      col[i3 + 2] += (Math.min(1.5, tb) - col[i3 + 2]) * colorLerp;
    }

    positionAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
  }

  animate = () => {
    const elapsed = (performance.now() - this.startTime) / 1000;
    this.updateParticles(elapsed);
    this.renderer.render(this.scene, this.camera);
    this.animId = requestAnimationFrame(this.animate);
  };

  start() { this.animId = requestAnimationFrame(this.animate); }
  stop() { cancelAnimationFrame(this.animId); }

  dispose() {
    this.stop();
    this.geometry?.dispose();
    this.material?.dispose();
    this.renderer.dispose();
  }
}
