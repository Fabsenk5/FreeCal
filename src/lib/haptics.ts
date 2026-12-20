/**
 * Lightweight haptic micro-feedback helper for touch-capable devices.
 * Safely no-ops on unsupported browsers (e.g. desktop / iOS Safari).
 */
export function triggerHaptic(durationMs = 10): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // ignore unsupported vibration errors
  }
}
