import './visual.css';

type Domain = readonly [min: number, max: number];
type Tone = 'baseline' | 'current' | 'increase' | 'decrease';
type Row = {label: string; value: number; baseline?: number; tone?: Tone};

export function BarTrack({value, domain: [min, max], tone = 'current', diverging = false, combat = false}: {
  value: number;
  domain: Domain;
  tone?: Tone;
  diverging?: boolean;
  combat?: boolean;
}) {
  const position = (n: number) => Math.max(0, Math.min(100, (n - min) / (max - min) * 100));
  const start = position(0);
  const end = position(value);

  if (combat) {
    return <div className="combat-bar-track" aria-hidden="true">
      <span className={tone === 'current' ? 'is-result' : undefined} style={{width: end + '%'}}/>
    </div>;
  }

  return <div className="visual-bar-track" aria-hidden="true">
    <span className="visual-bar-fill" data-tone={tone} style={{left: Math.min(start, end) + '%', width: Math.abs(end - start) + '%'}}/>
    {diverging && <span className="visual-bar-zero" style={{left: start + '%'}}/>}
  </div>;
}

export function Bars({label, rows, domain, formatValue, combat = false}: {
  label?: string;
  rows: readonly Row[];
  domain: Domain;
  formatValue: (value: number) => string;
  combat?: boolean;
}) {
  return <div className={combat ? 'combat-bars' : 'visual-bars'} role={label ? 'group' : undefined} aria-label={label}>
    {rows.map(({label, value, baseline, tone}) => <div key={label}>
      <div className={combat ? undefined : 'visual-bars-label'}>
        {combat ? <><span>{label}</span><strong>{formatValue(value)}</strong></> : <>
          <strong>{label}</strong>
          <span>{baseline !== undefined && <span className="visual-baseline-value"><span className="visual-sr-only">基準 </span>{formatValue(baseline)}</span>}
            <strong>{baseline !== undefined && <span className="visual-sr-only">，目前 </span>}{formatValue(value)}</strong>
          </span>
        </>}
      </div>
      {baseline !== undefined && <BarTrack value={baseline} domain={domain} tone="baseline"/>}
      <BarTrack value={value} domain={domain} tone={tone} combat={combat}/>
    </div>)}
  </div>;
}
