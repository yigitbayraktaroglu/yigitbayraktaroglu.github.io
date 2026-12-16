// Plain helpers with no three.js dependency, so the main bundle can use them.
export const DEG = Math.PI / 180
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
export const clamp01 = (t) => Math.min(1, Math.max(0, t))
