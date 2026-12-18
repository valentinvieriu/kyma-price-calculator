import type { ReactNode } from 'react';
import './Equation.css';

export interface EquationTerm {
  operator?: string;
  label: string;
  value: ReactNode;
  result?: boolean;
}

const SPOKEN: Record<string, string> = { '×': 'times', '=': 'equals' };

// A calculation read left to right, each figure above what it stands for, so
// it takes a line or two instead of a row per figure. Wraps between terms on
// a narrow screen; the result stays last and stands out.
export default function Equation({
  terms,
  label,
}: {
  terms: EquationTerm[];
  label?: string;
}) {
  return (
    <div className="equation" role="group" aria-label={label}>
      {terms.map(({ operator, label: termLabel, value, result }) => (
        <span
          key={termLabel}
          className={`equation-step${result ? ' equation-step--result' : ''}`}
        >
          {operator && (
            <span className="equation-operator">
              <span aria-hidden="true">{operator}</span>
              <span className="visually-hidden">
                {SPOKEN[operator] ?? operator}
              </span>
            </span>
          )}
          <span className="equation-term">
            <span className="equation-value">{value}</span>{' '}
            <span className="equation-label">{termLabel}</span>
          </span>
        </span>
      ))}
    </div>
  );
}
