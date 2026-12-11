import {ArrowDown} from 'lucide-react';
import './visual.css';

export function Steps({label, items}: {
  label: string;
  items: readonly {id: string; label: string; detail: string}[];
}) {
  return <ol className="visual-steps" aria-label={label} role="list">
    {items.map(({id, label, detail}, index) => <li key={id}>
      {index > 0 && <ArrowDown className="visual-step-arrow" size={16} aria-hidden="true"/>}
      <div className="visual-step">
        <strong>{label}</strong>
        <span>{detail}</span>
      </div>
    </li>)}
  </ol>;
}
