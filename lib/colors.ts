export type ColorOption = {
  id: string;
  stroke: string;
  fill: string;
};

export const ANNOTATION_COLORS: ColorOption[] = [
  { id: 'amber', stroke: '#d97706', fill: 'rgba(217, 119, 6, 0.3)' },
  { id: 'rose', stroke: '#e11d48', fill: 'rgba(225, 29, 72, 0.28)' },
  { id: 'sky', stroke: '#0284c7', fill: 'rgba(2, 132, 199, 0.28)' },
  { id: 'violet', stroke: '#7c3aed', fill: 'rgba(124, 58, 237, 0.28)' },
  { id: 'emerald', stroke: '#059669', fill: 'rgba(5, 150, 105, 0.28)' },
  { id: 'slate', stroke: '#475569', fill: 'rgba(71, 85, 105, 0.26)' },
];

export const DEFAULT_COLOR_ID = 'amber';

export function getColorOption(id: string): ColorOption {
  return ANNOTATION_COLORS.find((c) => c.id === id) ?? ANNOTATION_COLORS[0];
}
