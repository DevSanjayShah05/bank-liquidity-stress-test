const PRESETS = [0, 100, 200, 300, 400];

export function RateShockSlider({
  bps,
  onChange,
  min = 0,
  max = 400,
}: {
  bps: number;
  onChange: (bps: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="shock-slider-wrap">
      <div className="shock-slider-row">
        <input
          type="range"
          min={min}
          max={max}
          step={25}
          value={bps}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Parallel interest-rate shock in basis points"
        />
        <span className="shock-value num">+{bps} bps</span>
      </div>
      <div className="shock-ticks">
        <span>{min}</span>
        <span>+100</span>
        <span>+200</span>
        <span>+300</span>
        <span>{max}</span>
      </div>
      <div className="shock-presets">
        {PRESETS.map((p) => (
          <button key={p} type="button" className={p === bps ? "on" : ""} onClick={() => onChange(p)}>
            +{p}
          </button>
        ))}
      </div>
    </div>
  );
}
