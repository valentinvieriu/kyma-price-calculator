// One figure of a summary card, such as Cluster Total or Storage Total.
export interface SummaryStat {
  label: string;
  // The figure alone; the unit is set smaller so the number leads.
  value: string;
  unit?: string;
  detail?: string;
  critical?: boolean;
  // Chart colour of this figure's segment in the card's share bar.
  color?: string;
  // The kind's icon, drawn in its colour instead of a plain swatch, so the
  // tile matches the card of the same kind.
  icon?: string;
  // A resource rather than a kind (nodes, vCPU, RAM, disk): a plain muted
  // icon, so a coloured badge keeps meaning a priced kind with a card.
  glyph?: string;
  // Part of the card's total, 0 to 1, drawn as a segment of the share bar.
  share?: number;
  // The figure split by contributor, drawn as a stacked bar under the value.
  // Shares are parts of the bar's full length, so a remainder stays empty.
  parts?: StatPart[];
}

export interface StatPart {
  label: string;
  color: string;
  share: number;
}

// Names the colours of the tiles' parts, with the figure each stands for.
export interface StatLegendItem {
  label: string;
  color: string;
  detail?: string;
}
