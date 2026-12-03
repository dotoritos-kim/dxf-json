/**
 * Module-wide counter for generated handles (see ensureHandle.ts).
 * Internal: not exported from the package entry.
 */
let lastHandle = 0

/** Returns the next generated handle and advances the counter. */
export function nextHandle(): number {
  return lastHandle++
}

/** Current value of the generated-handle counter. */
export function getHandleCounter(): number {
  return lastHandle
}

/** Restores the generated-handle counter (used when a parse attempt is discarded). */
export function setHandleCounter(value: number): void {
  lastHandle = value
}
