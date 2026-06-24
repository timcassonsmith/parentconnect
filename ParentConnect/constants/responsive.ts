/**
 * Responsive scaling utilities for ParentConnect.
 *
 * Design base: 375 × 812 (iPhone 14 / SE3 – most common RN baseline).
 * - scale()         → linear width-based scaling (use for spacing/layout)
 * - moderateScale() → softer scaling (use for font sizes – prevents giant text on tablets)
 * - verticalScale() → height-based scaling (use for vertical spacing)
 * - isTablet()      → true when screen width ≥ 768 (iPad / large Android)
 * - isSmallPhone()  → true when screen width < 360 (older/compact devices)
 *
 * Usage in a component:
 *   import { rs, rf, isTablet } from '@/constants/responsive';
 *   fontSize: rf(16)          // responsive font
 *   paddingHorizontal: rs(16) // responsive spacing
 *   numColumns={isTablet() ? 2 : 1}
 */

import { Dimensions, PixelRatio } from 'react-native';

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/** Linear scale based on screen width */
export function scale(size: number): number {
  return Math.round(PixelRatio.roundToNearestPixel(size * (SCREEN_WIDTH / BASE_WIDTH)));
}

/** Linear scale based on screen height */
export function verticalScale(size: number): number {
  return Math.round(PixelRatio.roundToNearestPixel(size * (SCREEN_HEIGHT / BASE_HEIGHT)));
}

/**
 * Moderate scale — scales less aggressively.
 * factor 0.5 means halfway between original and linearly scaled value.
 * Best for font sizes: prevents text from becoming enormous on tablets.
 */
export function moderateScale(size: number, factor = 0.45): number {
  return Math.round(size + (scale(size) - size) * factor);
}

/** Shorthand: responsive spacing / layout size */
export const rs = scale;

/** Shorthand: responsive font size */
export const rf = (size: number) => moderateScale(size);

/** true when device is a tablet (width ≥ 768) */
export function isTablet(): boolean {
  return SCREEN_WIDTH >= 768;
}

/** true on very compact phones (width < 360, e.g. iPhone SE 1st gen) */
export function isSmallPhone(): boolean {
  return SCREEN_WIDTH < 360;
}

/** Actual screen dimensions (cached at app start) */
export const SCREEN = {
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  isTablet: SCREEN_WIDTH >= 768,
  isSmallPhone: SCREEN_WIDTH < 360,
};

/**
 * Returns a value from a set of breakpoint-based options.
 * Usage: bp({ small: 12, default: 14, tablet: 18 })
 */
export function bp<T>(options: { small?: T; default: T; tablet?: T }): T {
  if (isTablet() && options.tablet !== undefined) return options.tablet;
  if (isSmallPhone() && options.small !== undefined) return options.small;
  return options.default;
}

/**
 * Column count helper.
 * Usage: numColumns={cols(1, 2)} → 1 col on phone, 2 on tablet
 */
export function cols(phone: number, tablet: number): number {
  return isTablet() ? tablet : phone;
}
