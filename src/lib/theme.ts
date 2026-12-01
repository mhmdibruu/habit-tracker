/** "Limestone & Olive" tokens. See DESIGN.md. */
const palette = {
  light: {
    bgTop: '#F7F4EE',
    bgBottom: '#ECE8DD',
    blob: '#D9E0C6',
    background: '#F2EFE7',
    card: '#FFFFFF',
    cardSoft: '#FBFAF6',
    text: '#232A17',
    textMuted: '#7D7A6B',
    border: '#E4E0D4',
    empty: '#EFECE3',
    accent: '#4E6126',
    accentEnd: '#6B7F38',
    accentSoft: '#E3E8D2',
    /** Olive fill that always carries light text (buttons, active tab). */
    accentStrong: '#4E6126',
    onAccent: '#F7F4EE',
    ink: '#1E2414',
    warning: '#C26A2E',
    danger: '#B8413A',
    shadow: '#3A3520',
  },
};

export type AppColors = typeof palette.light;

/** The app always uses the light limestone palette, whatever the phone's dark-mode setting. */
export function useAppColors(): AppColors {
  return palette.light;
}

export const COLORS: AppColors = palette.light;

/** Single-hue olive ramp (light → dark) for activity heatmaps. */
export const HEAT_RAMP = ['#DCE3C6', '#B4C38A', '#7F9448', '#4E6126'];

/** Soft, warm card shadow. */
export function softShadow(c: AppColors) {
  return {
    shadowColor: c.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  } as const;
}

export const RADIUS = { card: 28, tile: 22, row: 20, pill: 999 } as const;
