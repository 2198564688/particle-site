import { useState, useRef, useEffect, useCallback } from 'react';
import type { AudioData } from '../hooks/useAudioAnalyser';

interface Props {
  audioData: AudioData | null;
  fps: number;
  particleCount: number;
}

export default function DebugPanel({ audioData, fps, particleCount }: Props) {
  const [open, setOpen] = useState(false);
  const [renderTime, setRenderTime] = useState(0);
  const [lowAvg, setLowAvg] = useState(0);
  const [midAvg, setMidAvg] = useState(0);
  const [highAvg, setHighAvg] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);

  // Rolling averages
  const lowHistory = useRef<number[]>(Array(20).fill(0));
  const midHistory = useRef<number[]>(Array(20).fill(0));
  const highHistory = useRef<number[]>(Array(20).fill(0));

  useEffect(() => {
    if (!audioData) return;
    lowHistory.current.push(audioData.lowEnergy);
    lowHistory.current.shift();
    midHistory.current.push(audioData.midEnergy);
    midHistory.current.shift();
    highHistory.current.push(audioData.highEnergy);
    highHistory.current.shift();

    setLowAvg(lowHistory.current.reduce((a, b) => a + b, 0) / 20);
    setMidAvg(midHistory.current.reduce((a, b) => a + b, 0) / 20);
    setHighAvg(highHistory.current.reduce((a, b) => a + b, 0) / 20);

    // Draw waveform
    const svg = svgRef.current;
    if (svg) {
      const path = svg.querySelector('path');
      if (path) {
        const data = audioData.timeData;
        const w = 280; const h = 150;
        const points: string[] = [];
        const step = Math.floor(data.length / 200);
        for (let i = 0; i < data.length; i += step) {
          const x = (i / data.length) * w;
          const y = (data[i] / 255) * h;
          points.push(`${x},${y}`);
        }
        path.setAttribute('d', `M${points.join(' L')}`);
      }
    }
  }, [audioData]);

  // Render spectrum bars
  useEffect(() => {
    if (!open) return;
    let running = true;
    let lastTime = performance.now();
    let lastUiTime = lastTime;

    const loop = () => {
      if (!running) return;
      const now = performance.now();
      const frameMs = now - lastTime;
      lastTime = now;
      if (now - lastUiTime > 120) {
        setRenderTime(frameMs);
        lastUiTime = now;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return () => { running = false; };
  }, [open]);

  const bars = useCallback(() => {
    if (!audioData) {
      return Array.from({ length: 32 }, (_, i) => (
        <span key={i} className="debug-spectrum__bar debug-spectrum__bar--low" style={{ height: 4 }} />
      ));
    }
    const { freqData } = audioData;
    const step = Math.floor(freqData.length / 32);
    return Array.from({ length: 32 }, (_, i) => {
      let sum = 0;
      const start = i * step;
      const end = start + step;
      for (let j = start; j < end && j < freqData.length; j++) {
        sum += freqData[j];
      }
      const avg = sum / step;
      const height = Math.max(4, (avg / 255) * 110);
      const tier = i < 4 ? 'low' : i < 12 ? 'mid' : 'high';
      return (
        <span
          key={i}
          className={`debug-spectrum__bar debug-spectrum__bar--${tier}`}
          style={{ height }}
        />
      );
    });
  }, [audioData]);

  return (
    <div className="debug-dock">
      <div className={`debug-panel${open ? ' debug-panel--open' : ''}`}>
        <div className="debug-panel__header">
          <div>
            <p className="debug-panel__eyebrow">Diagnostics</p>
            <h2>Debug</h2>
          </div>
          <button className="debug-panel__close" onClick={() => setOpen(false)}>
            CLOSE
          </button>
        </div>

        <div className="debug-grid">
          <div className="debug-card">
            <span>FPS</span>
            <strong>{fps}</strong>
          </div>
          <div className="debug-card">
            <span>Particles</span>
            <strong>{particleCount.toLocaleString()}</strong>
          </div>
          <div className="debug-card">
            <span>Render Time</span>
            <strong>{renderTime.toFixed(1)} ms</strong>
          </div>
          <div className="debug-card">
            <span>Audio Level</span>
            <strong>
              {audioData ? ((audioData.lowEnergy + audioData.midEnergy + audioData.highEnergy) / 3).toFixed(4) : '0.0000'}
            </strong>
          </div>
        </div>

        <div className="debug-panel__block">
          <div className="debug-row">
            <span>Spectrum</span>
            <strong>{audioData?.fftSize ?? '--'} bins</strong>
          </div>
          <div className="debug-spectrum">
            {bars()}
          </div>
          <div className="debug-legend">
            <span className="debug-legend__item debug-legend__item--low">LOW</span>
            <span className="debug-legend__item debug-legend__item--mid">MID</span>
            <span className="debug-legend__item debug-legend__item--high">HIGH</span>
          </div>
        </div>

        <div className="debug-panel__block">
          <div className="debug-row">
            <span>Waveform</span>
            <strong>{audioData?.sampleRate ?? '--'} Hz</strong>
          </div>
          <div className="debug-curve">
            <svg ref={svgRef} viewBox="0 0 280 150" preserveAspectRatio="none">
              <line x1="0" y1="75" x2="280" y2="75" className="debug-curve__axis" />
              <line x1="140" y1="0" x2="140" y2="150" className="debug-curve__axis" />
              <path d="" className="debug-curve__line" />
            </svg>
          </div>
        </div>

        <div className="debug-panel__block">
          <div className="debug-row">
            <span>Energy Bands</span>
          </div>
          <div className="debug-params">
            <div className="debug-params__item">
              <span>Low</span>
              <strong>{lowAvg.toFixed(4)}</strong>
            </div>
            <div className="debug-params__item">
              <span>Mid</span>
              <strong>{midAvg.toFixed(4)}</strong>
            </div>
            <div className="debug-params__item">
              <span>High</span>
              <strong>{highAvg.toFixed(4)}</strong>
            </div>
            <div className="debug-params__item">
              <span>Sample Rate</span>
              <strong>{audioData?.sampleRate ?? '--'}</strong>
            </div>
          </div>
        </div>
      </div>

      <button
        className={`debug-trigger${open ? ' debug-trigger--active' : ''}`}
        onClick={() => setOpen(!open)}
      >
        {open ? 'HIDE DEBUG' : 'DEBUG'}
      </button>
    </div>
  );
}
