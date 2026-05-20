import { useState, useRef, useCallback, useEffect } from 'react';
import ParticleStage from './components/ParticleStage';
import TopNav from './components/TopNav';
import SettingsPanel from './components/SettingsPanel';
import DebugPanel from './components/DebugPanel';
import OrbCursor from './components/OrbCursor';
import { useAudioAnalyser } from './hooks/useAudioAnalyser';
import type { AudioData } from './hooks/useAudioAnalyser';
import { ParticleEngine } from './particles/ParticleEngine';
import { DEFAULT_PARAMS, type EffectMode, type ParticleParams } from './types';

function fileToImageData(file: File): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 512;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.floor(w * ratio);
        h = Math.floor(h * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      resolve(ctx.getImageData(0, 0, w, h));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

export default function App() {
  const [mode, setMode] = useState<EffectMode>('flow');
  const [params, setParams] = useState<ParticleParams>(DEFAULT_PARAMS);
  const [audioData, setAudioData] = useState<AudioData | null>(null);
  const [imageData, setImageData] = useState<ImageData | null>(null);
  const [leftLevel, setLeftLevel] = useState(0);
  const [rightLevel, setRightLevel] = useState(0);
  const [fps, setFps] = useState(0);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const { getData, loadAudio, fileName: audioFileName } = useAudioAnalyser();
  const frameCount = useRef(0);
  const lastFpsTime = useRef(0);
  const lastAudioUiTime = useRef(0);

  // Audio polling
  useEffect(() => {
    let running = true;
    const poll = () => {
      if (!running) return;
      const data = getData();
      if (data) {
        engineRef.current?.setAudioData(data);
        const now = performance.now();
        if (now - lastAudioUiTime.current > 80) {
          setAudioData(data);
          setLeftLevel(data.leftLevel);
          setRightLevel(data.rightLevel);
          lastAudioUiTime.current = now;
        }
      }
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
    return () => { running = false; };
  }, [getData]);

  // FPS counter
  useEffect(() => {
    let running = true;
    lastFpsTime.current = performance.now();
    const tick = () => {
      if (!running) return;
      frameCount.current++;
      const now = performance.now();
      if (now - lastFpsTime.current >= 500) {
        setFps(Math.round(frameCount.current / ((now - lastFpsTime.current) / 1000)));
        frameCount.current = 0;
        lastFpsTime.current = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return () => { running = false; };
  }, []);

  const handleAudioLoad = useCallback(async (file: File) => {
    await loadAudio(file);
  }, [loadAudio]);

  const handleImageLoad = useCallback(async (file: File) => {
    try {
      const data = await fileToImageData(file);
      setImageFileName(file.name);
      setImageData(data);
    } catch {
      // silently fail
    }
  }, []);

  return (
    <div className="app-shell">
      <ParticleStage
        mode={mode}
        params={params}
        audioData={audioData}
        imageData={imageData}
        engineRef={engineRef}
      />
      <TopNav active={mode} onChange={setMode} />
      <SettingsPanel
        params={params}
        onParamsChange={setParams}
        onAudioLoad={handleAudioLoad}
        onImageLoad={handleImageLoad}
        audioFileName={audioFileName}
        imageFileName={imageFileName}
        leftLevel={leftLevel}
        rightLevel={rightLevel}
      />
      <DebugPanel
        audioData={audioData}
        fps={fps}
        particleCount={params.count}
      />
      <OrbCursor />
    </div>
  );
}
