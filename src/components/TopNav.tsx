import { EFFECT_PRESETS, type EffectMode } from '../types';

interface Props {
  active: EffectMode;
  onChange: (mode: EffectMode) => void;
}

export default function TopNav({ active, onChange }: Props) {
  return (
    <nav className="top-nav">
      <ul className="top-nav__list">
        {EFFECT_PRESETS.map((preset) => (
          <li key={preset.id}>
            <button
              className={`top-nav__button${
                active === preset.id ? ' top-nav__button--active' : ''
              }`}
              onClick={() => onChange(preset.id)}
            >
              {preset.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
