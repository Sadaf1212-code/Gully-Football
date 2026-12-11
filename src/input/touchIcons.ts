export type TouchIconKey =
  | 'pass'
  | 'through'
  | 'shoot'
  | 'sprint'
  | 'pressure'
  | 'slide'
  | 'tackle'
  | 'switch'
  | 'shield';

const ICON_PATHS: Record<TouchIconKey, string> = {
  pass: '<path d="M5 12h12m0 0-4-4m4 4-4 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  through: '<path d="M5 17 17 5m0 0h-6m6 0v6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  shoot: '<circle cx="12" cy="12" r="6" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  sprint: '<path d="M13 3 6 13h5l-1 8 8-11h-5l0-7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.25"/>',
  pressure: '<path d="M4 12h5m6 0h5M12 4v5m0 6v5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
  slide: '<path d="M4 16h11l4-4M6 12l4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  tackle: '<path d="M6 18 18 6M8 6h10v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  switch: '<path d="M7 8h10l-3-3M17 16H7l3 3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  shield: '<path d="M12 4 6 7v5c0 4 2.6 6.8 6 8 3.4-1.2 6-4 6-8V7l-6-3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
};

/** Returns an original inline SVG icon string. */
export function renderTouchIcon(key: TouchIconKey): string {
  return `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[key]}</svg>`;
}
