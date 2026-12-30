import { FEEL, type Feel } from './input/tilt.ts';

const KEY = 'go-crew.feel';
const DEFAULT: Feel = 'gentle';

/** The steering choice saved on this device. */
export function loadFeel(): Feel {
  try {
    const saved = localStorage.getItem(KEY);
    return saved !== null && Object.hasOwn(FEEL, saved) ? (saved as Feel) : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function saveFeel(feel: Feel): void {
  try {
    localStorage.setItem(KEY, feel);
  } catch {
    // Private browsing can refuse. The choice then lasts until the page closes.
  }
}
