export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  screenPaddingHorizontal: 16,
  screenPaddingVertical: 16,
  sectionGap: 24,
  cardPadding: 16,
  buttonPaddingHorizontal: 16,
  buttonPaddingVertical: 12,
  minTouchTarget: 44,
  tabBarHeight: 56,
} as const;

export type SpacingKey = keyof typeof spacing;

export function space(key: SpacingKey): number {
  return spacing[key];
}
