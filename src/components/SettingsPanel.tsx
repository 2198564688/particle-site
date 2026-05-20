import { useState, useRef } from 'react';
import SliderControl from './SliderControl';
import type { ParticleParams } from '../types';

interface Props {
  params: ParticleParams;
  onParamsChange: (params: ParticleParams) => void;
  onAudioLoad: (file: File) => void;
  onImageLoad: (file: File) => void;
  audioFileName: string | null;
  imageFileName: string | null;
  leftLevel: number;
  rightLevel: number;
}

export default function SettingsPanel({
  params, onParamsChange, onAudioLoad, onImageLoad,
  audioFileName, imageFileName, leftLevel, rightLevel,
}: Props) {
  const [open, setOpen] = useState(false);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const update = (key: keyof ParticleParams, value: number) => {
    onParamsChange({ ...params, [key]: value });
  };

  return (
    <div className="settings-dock">
      <div className={`settings-panel${open ? ' settings-panel--open' : ''}`}>
        <div className="settings-panel__header">
          <div>
            <p className="settings-panel__eyebrow">Settings</p>
            <h2>Controls</h2>
          </div>
          <button className="settings-panel__close" onClick={() => setOpen(false)}>
            CLOSE
          </button>
        </div>

        {/* Audio upload */}
        <div className="upload-row">
          <label className="upload-button">
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onAudioLoad(file);
              }}
            />
            AUDIO
          </label>
          <label className="upload-button">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImageLoad(file);
              }}
            />
            IMAGE
          </label>
        </div>

        {(audioFileName || imageFileName) && (
          <div className="settings-panel__file">
            {audioFileName && <span>AUDIO: {audioFileName}</span>}
            {audioFileName && imageFileName && <br />}
            {imageFileName && <span>IMAGE: {imageFileName}</span>}
          </div>
        )}

        <div className="audio-section">
          <div className="audio-section__header">
            <span>Levels</span>
            <strong>{audioFileName ?? 'No audio loaded'}</strong>
          </div>
          <div className="audio-meters">
            <div className="audio-meter">
              <span>Left</span>
              <strong>{leftLevel.toFixed(3)}</strong>
            </div>
            <div className="audio-meter">
              <span>Right</span>
              <strong>{rightLevel.toFixed(3)}</strong>
            </div>
          </div>
        </div>

        <div className="slider-list">
          <SliderControl label="Particles" value={params.count} min={1000} max={50000} step={1000}
            onChange={(v) => update('count', v)} />
          <SliderControl label="Size" value={params.size} min={0.5} max={8} step={0.1}
            onChange={(v) => update('size', v)} />
          <SliderControl label="Speed" value={params.speed} min={0.1} max={3} step={0.1}
            onChange={(v) => update('speed', v)} />
          <SliderControl label="Reactivity" value={params.reactivity} min={0} max={1} step={0.01}
            onChange={(v) => update('reactivity', v)} />
          <SliderControl label="Hue Shift" value={params.hueShift} min={0} max={360} step={1} unit="°"
            onChange={(v) => update('hueShift', v)} />
          <SliderControl label="Damping" value={params.damping} min={0.8} max={0.99} step={0.01}
            onChange={(v) => update('damping', v)} />
        </div>
      </div>

      <button
        className={`settings-trigger${open ? ' settings-trigger--active' : ''}`}
        onClick={() => setOpen(!open)}
      >
        {open ? 'HIDE CONTROLS' : 'CONTROLS'}
      </button>
    </div>
  );
}
