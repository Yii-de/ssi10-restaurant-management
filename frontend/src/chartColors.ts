/**
 * Chart palette for Recharts, which needs literal colour strings. The values mirror the design
 * tokens in index.css (brand, gold, success, info, plum, ...); keep the two in step.
 */
export const CHART_COLORS = ['#c82027', '#e5a52d', '#3c8a58', '#2f6585', '#6b2a4a', '#971b1e', '#a99c92', '#d9733b'];

export const CHART_BAR = '#c82027';
export const CHART_GRID = '#f0e4d8';
export const CHART_AXIS = '#6f645d';
export const CHART_CURSOR = '#f8ebdd';

export const CHART_TOOLTIP_STYLE = {
  background: '#fffcf8',
  border: '1px solid #e2d1c0',
  borderRadius: 14,
  boxShadow: '0 8px 24px rgba(74, 16, 16, 0.12)',
  color: '#211c1a',
  fontSize: 13,
} as const;
