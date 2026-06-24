import { rs, rf, verticalScale, SCREEN } from './responsive';

export const Colors = {
  primary: '#2d8f6f',
  primaryLight: '#e8f5f0',
  primaryDark: '#1a6b52',
  secondary: '#f4a261',
  background: '#f5f3ef',
  surface: '#ffffff',
  card: '#ffffff',
  border: '#e8e4dc',
  text: '#1a1a2e',
  textSecondary: '#6b7280',
  textMuted: '#9ca3af',
  error: '#ef4444',
  warning: '#f59e0b',
  success: '#10b981',
  asd: '#8b5cf6',
};

/**
 * Spacing values scale with screen width so layouts breathe
 * naturally on compact phones but aren't cramped on tablets.
 */
export const Spacing = {
  xs: rs(4),
  sm: rs(8),
  md: rs(16),
  lg: rs(24),
  xl: rs(32),
  xxl: rs(48),
};

export const Radius = {
  sm: rs(8),
  md: rs(12),
  lg: rs(16),
  xl: rs(24),
  full: 999,
};

/**
 * Font sizes use moderateScale so they grow proportionally but
 * never balloon on large tablets.
 */
export const FontSize = {
  xs: rf(11),
  sm: rf(12),
  md: rf(14),
  base: rf(15),
  lg: rf(16),
  xl: rf(18),
  xxl: rf(22),
  h3: rf(20),
  h2: rf(24),
  h1: rf(28),
  hero: rf(32),
};

export const IconSize = {
  sm: rs(16),
  md: rs(20),
  lg: rs(24),
  xl: rs(32),
};

/** Touch target — never smaller than 44 (Apple HIG) */
export const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
export const MIN_TOUCH = rs(44);

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
};

/** Tab bar height varies by platform and screen size */
export const TAB_BAR_HEIGHT = SCREEN.isTablet ? rs(64) : rs(58);
