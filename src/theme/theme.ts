import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

/** Токены из DESIGN.md — единый источник правды для цвета. */
export const INK = '#3F3028'
export const PRIMARY = '#654638'
export const CREAM = '#FBF6EE'
export const SURFACE = '#FFFDF9'
export const SURFACE_VARIANT = '#E9DED3'
export const MUTED = '#85766C'
export const DANGER = '#B3261E'

const forest: MantineColorsTuple = [
  '#F8F0E9',
  '#F1E2D6',
  '#E3CDBB',
  '#D0B29E',
  '#BA9580',
  '#A67B65',
  '#805D4D',
  PRIMARY,
  '#553A2F',
  '#452F26',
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

const fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif'

export const DISPLAY_FONT = `Cakra, ${fontFamily}`
export const DISPLAY_TITLE = { fontFamily: DISPLAY_FONT, fontWeight: 400, lineHeight: 1.12, overflowWrap: 'anywhere' } as const
export const SCREEN_TITLE = { ...DISPLAY_TITLE, fontSize: 'clamp(1.65rem, 4vw, 2.25rem)' } as const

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
    '--mantine-color-dimmed': '#75665C',
    '--mantine-color-placeholder': '#75665C',
    '--mantine-color-default-border': SURFACE_VARIANT,
    '--mantine-color-anchor': PRIMARY,
  },
  dark: {},
})
