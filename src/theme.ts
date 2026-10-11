import { createTheme, rem, type MantineColorsTuple } from '@mantine/core';

// Electric-violet brand ramp (light -> dark). Index 6 drives the light scheme,
// index 7 the dark scheme, so the accent reads vivid on the dark-first surface.
const brand: MantineColorsTuple = [
  '#f2eefe',
  '#e3d9fc',
  '#c6b1f6',
  '#a886f1',
  '#8f63ec',
  '#7f4dea',
  '#7742e9',
  '#6634cf',
  '#5a2db9',
  '#4d24a3',
];

const systemFontStack =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, ' +
  '"Apple Color Emoji", "Segoe UI Emoji", sans-serif';

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: { light: 6, dark: 7 },
  colors: { brand },
  defaultRadius: 'md',
  fontFamily: systemFontStack,
  fontFamilyMonospace:
    'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  headings: {
    fontFamily: systemFontStack,
    fontWeight: '700',
    sizes: {
      h1: { fontSize: rem(42), lineHeight: '1.08', fontWeight: '800' },
      h2: { fontSize: rem(30), lineHeight: '1.15', fontWeight: '700' },
      h3: { fontSize: rem(22), lineHeight: '1.25', fontWeight: '700' },
      h4: { fontSize: rem(18), lineHeight: '1.3', fontWeight: '650' },
      h5: { fontSize: rem(15), lineHeight: '1.35', fontWeight: '600' },
    },
  },
  radius: {
    xs: rem(6),
    sm: rem(8),
    md: rem(12),
    lg: rem(16),
    xl: rem(22),
  },
  shadows: {
    md: '0 8px 30px -12px rgba(9, 6, 24, 0.55)',
    lg: '0 20px 60px -20px rgba(9, 6, 24, 0.65)',
  },
  components: {
    Card: {
      defaultProps: { radius: 'lg' },
    },
    Paper: {
      defaultProps: { radius: 'lg' },
    },
    Button: {
      defaultProps: { radius: 'md' },
    },
    Badge: {
      defaultProps: { radius: 'sm' },
    },
    TextInput: {
      defaultProps: { radius: 'md' },
    },
  },
});
