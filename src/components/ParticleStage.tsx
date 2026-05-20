import { useRef, useEffect, useCallback } from 'react';
import { ParticleEngine } from '../particles/ParticleEngine';
import type { EffectMode, ParticleParams } from '../types';
import type { AudioData } from '../hooks/useAudioAnalyser';

interface Props {
  mode: EffectMode;
  params: ParticleParams;
  audioData: AudioData | null;
  imageData: ImageData | null;
  engineRef: React.MutableRefObject<ParticleEngine | null>;
}

export default function ParticleStage({ mode, params, audioData, imageData, engineRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const initializedRef = useRef(false);

  const handleResize = useCallback(() => {
    engineRef.current?.resize(window.innerWidth, window.innerHeight);
  }, [engineRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || initializedRef.current) return;

    const engine = new ParticleEngine(canvas);
    engineRef.current = engine;
    initializedRef.current = true;
    engine.start();

    // Mouse tracking
    const onMouseMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      engine.setMouse(nx, ny);
    };
    const onMouseLeave = () => engine.clearMouse();
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('resize', handleResize);
      engine.dispose();
      engineRef.current = null;
      initializedRef.current = false;
    };
  }, [engineRef, handleResize]);

  useEffect(() => { engineRef.current?.setMode(mode); }, [mode, engineRef]);
  useEffect(() => { engineRef.current?.setParams(params); }, [params, engineRef]);
  useEffect(() => { engineRef.current?.setAudioData(audioData); }, [audioData, engineRef]);
  useEffect(() => { engineRef.current?.setImageData(imageData); }, [imageData, engineRef]);

  return <canvas ref={canvasRef} className="particle-stage" />;
}
