import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

/** Токены из DESIGN.md — единый источник правды для цвета. */
export const INK = '#1B1B1B'
export const PRIMARY = '#526A5F'
export const CREAM = '#F3F0E8'
export const SURFACE = '#FFFFFF'
export const SURFACE_VARIANT = '#E9E5DA'
export const MUTED = '#6A665D'
export const DANGER = '#B3261E'

const forest: MantineColorsTuple = [
  '#F0F4F1',
  '#E3EBE6',
  '#C9D8D0',
  '#AFC5B9',
  '#95AFA1',
  '#7E9B8C',
  '#678477',
  PRIMARY,
  '#455A50',
  '#384A41',
]

const danger: MantineColorsTuple = [
  '#FBEBE9',
  '#F6D5D0',
  '#EBADA6',
  '#DF857C',
  '#D45F55',
  '#C64339',
  DANGER,
  '#9C201A',
  '#841A15',
  '#6C1410',
]

const sand: MantineColorsTuple = [
  '#FBF9F5',
  '#F6F3EC',
  '#EFEBE1',
  SURFACE_VARIANT,
  '#DDD8CB',
  '#CEC8B8',
  '#B7B0A0',
  '#8E8879',
  MUTED,
  '#494640',
]

const fontFamily = 'Manrope, "Segoe UI", system-ui, -apple-system, sans-serif'

export const theme = createTheme({
  fontFamily,
  headings: {
    fontFamily,
    fontWeight: '800',
    sizes: {
      h1: { fontSize: '1.75rem', lineHeight: '1.2', fontWeight: '800' },
      h2: { fontSize: '1.25rem', lineHeight: '1.3', fontWeight: '700' },
      h3: { fontSize: '1.125rem', lineHeight: '1.2', fontWeight: '800' },
      h4: { fontSize: '1rem', lineHeight: '1.3', fontWeight: '700' },
      h5: { fontSize: '0.875rem', lineHeight: '1.3', fontWeight: '600' },
      h6: { fontSize: '0.75rem', lineHeight: '1.3', fontWeight: '500' },
    },
  },
  colors: { forest, danger, sand },
  primaryColor: 'forest',
  primaryShade: 7,
  defaultRadius: 'md',
  radius: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '24px' },
  spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '32px' },
  black: INK,
  white: SURFACE,
  other: {
    cream: CREAM,
    muted: MUTED,
    surfaceVariant: SURFACE_VARIANT,
    danger: DANGER,
  },
  components: {
    Button: {
      defaultProps: { radius: 'md' },
    },
    Badge: {
      // в дизайне бейджи не капсом
      defaultProps: { radius: 'sm', tt: 'none' },
    },
    Card: {
      defaultProps: { radius: 'lg', bg: 'white' },
    },
    Modal: {
      styles: {
        content: { backgroundColor: CREAM },
        header: { backgroundColor: CREAM },
      },
    },
    InputWrapper: {
      styles: {
        label: { fontSize: '0.875rem', fontWeight: 600, color: INK, marginBottom: 4 },
      },
    },
  },
})

/**
 * Кремовый фон живёт на уровне приложения и модалок, а поля и карточки
 * остаются белыми (surface), поэтому `--mantine-color-body` не переопределяем.
 */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-text': INK,
    '--mantine-color-dimmed': MUTED,
    '--mantine-color-placeholder': MUTED,
    '--mantine-color-default-border': SURFACE_VARIANT,
    '--mantine-color-anchor': PRIMARY,
  },
  dark: {},
})
