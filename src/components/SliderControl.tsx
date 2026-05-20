interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}

export default function SliderControl({ label, value, min, max, step, unit = '', onChange }: Props) {
  return (
    <div className="slider-control">
      <div className="slider-control__meta">
        <span>{label}</span>
        <strong>{value}{unit}</strong>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}
