/**
 * Categorical chart slots (validated for CVD separation, in fixed order).
 * Each site keeps the slot stored on it, so a filter never repaints a site.
 * CSS variables --series-1..8 are defined per theme in globals.css.
 */
export const SERIES_SLOTS = 8

export function seriesVar(slot: number) {
  const s = ((Math.max(1, slot) - 1) % SERIES_SLOTS) + 1
  return `var(--series-${s})`
}

/** Static hex values for the PDF (light surface). */
export const SERIES_HEX_LIGHT = [
  "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647",
]

export function seriesHex(slot: number) {
  return SERIES_HEX_LIGHT[((Math.max(1, slot) - 1) % SERIES_SLOTS)]
}
