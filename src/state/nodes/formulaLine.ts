// One row of a "how this cost is derived" block; rendered by common/Formula.
export interface FormulaLine {
  label?: string;
  expression: string;
  // Omitted for descriptive lines, e.g. what a node provides.
  result?: number;
  note?: string;
}
