import { colors, type ThemeColors } from './colors';
import { spacing, space } from './spacing';

export interface Theme {
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: {
    button: number;
    card: number;
    full: number;
  };
}

export const theme: Theme = {
  colors,
  spacing,
  radius: {
    button: 8,
    card: 12,
    full: 9999,
  },
};

export { colors, type ThemeColors } from './colors';
export { spacing, space, type SpacingKey } from './spacing';
