import type {ReactNode} from 'react';
import './visual.css';

type Point = {x: number; y: number};
type Tick = {value: number; label: string};
type Marker = Point & {tone: 'baseline' | 'current' | 'official'; guide?: boolean; hollow?: boolean; control?: {label: string; selected: boolean; onSelect: () => void}};
type Series = {points: readonly Point[]; estimated?: boolean};

export function Curve({label, summary, xTicks, yTicks, series, markers, children, className = ''}: {
  label: string;
  summary: string;
  xTicks: readonly Tick[];
  yTicks: readonly Tick[];
  series: readonly Series[];
  markers: readonly Marker[];
  children?: ReactNode;
  className?: string;
}) {
  const xMin = xTicks[0].value;
  const xSpan = xTicks[xTicks.length - 1].value - xMin;
  const yMin = yTicks[0].value;
  const ySpan = yTicks[yTicks.length - 1].value - yMin;
  const x = (value: number) => 36 + 284 * (value - xMin) / xSpan;
  const y = (value: number) => 148 - 124 * (value - yMin) / ySpan;

  return <figure className={`visual-curve ${className}`}>
    <figcaption>{label}</figcaption>
    <div className="visual-curve-plot">
    <svg viewBox="0 0 340 178" role="img" aria-label={summary}>
      <title>{label}</title>
      {yTicks.map(({value, label}) => <g key={value}>
        <line x1="36" x2="320" y1={y(value)} y2={y(value)} className="visual-curve-grid"/>
        <text x="30" y={y(value) + 3} textAnchor="end">{label}</text>
      </g>)}
      {xTicks.map(({value, label}) => <text key={value} x={x(value)} y="164" textAnchor="middle">{label}</text>)}
      {series.map(({points, estimated}, index) => <path key={index}
        d={points.map((point, i) => (i === 0 ? 'M' : 'L') + x(point.x).toFixed(2) + ' ' + y(point.y).toFixed(2)).join(' ')}
        className="visual-curve-line" data-estimated={estimated || undefined}/>)}
      {markers.map(({x: value, y: result, tone, guide, hollow}, index) => <g key={index} className="visual-curve-marker" data-tone={tone}>
        {guide && <line x1={x(value)} y1={y(result)} x2={x(value)} y2="148" stroke="currentColor" strokeDasharray="3 3"/>}
        <circle cx={x(value)} cy={y(result)} r={hollow ? 7.5 : 4.5} className={hollow ? 'visual-curve-hollow' : 'visual-curve-dot'}/>
      </g>)}
    </svg>
    {markers.map(({x: value, y: result, control}, index) => control && <button
      type="button" key={index} className="visual-curve-target" aria-label={control.label}
      aria-pressed={control.selected} onClick={control.onSelect}
      style={{left: x(value) / 340 * 100 + '%', top: y(result) / 178 * 100 + '%'}}/>)}
    </div>
    {children}
  </figure>;
}
