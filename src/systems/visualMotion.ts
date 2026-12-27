/** Frame-rate independent interpolation factor for visual motion. */
export function dampingFactor(deltaSeconds: number, responsiveness: number): number {
  return 1 - Math.exp(-responsiveness * Math.max(0, deltaSeconds));
}

/** Small, deterministic sway; phase varies by plot so crops do not move in lockstep. */
export function cropSway(seconds: number, plotId: number): number {
  return Math.sin(seconds * 1.2 + plotId * .73) * .035;
}
