export const colors = {
  bg: '#f6f7f9',
  surface: '#ffffff',
  surfaceAlt: '#f1f3f5',
  border: '#d9dde3',
  borderStrong: '#b8bec8',
  text: '#1f2933',
  muted: '#6b7280',
  faint: '#9ca3af',
  primary: '#334155',
  primaryHover: '#1f2937',
  activeBg: '#e9edf3',
  track: '#e5e7eb',
  danger: '#b42318',
  success: '#16794c',
}

export const fontFamily =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif'

export const card = {
  backgroundColor: colors.surface,
  border: `1px solid ${colors.border}`,
  borderRadius: 10,
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
} as const

export const button = {
  padding: '8px 12px',
  border: `1px solid ${colors.borderStrong}`,
  borderRadius: 8,
  backgroundColor: colors.surface,
  color: colors.text,
  fontFamily,
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
} as const

export const select = {
  width: '100%',
  padding: '8px 10px',
  fontSize: 12,
  color: colors.text,
  backgroundColor: colors.surface,
  border: `1px solid ${colors.borderStrong}`,
  borderRadius: 6,
  outline: 'none',
} as const
