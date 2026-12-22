const clamp = value => Math.max(0, Math.min(1, value));

// Clear the outgoing section before the next title enters at 78% of the viewport.
export function getStoryDeparture(bottom, viewportHeight) {
  return clamp((viewportHeight * 0.94 - bottom) / Math.max(1, viewportHeight * 0.16));
}

export function getOutgoingContentOpacity(bottom, viewportHeight) {
  const fade = clamp(getStoryDeparture(bottom, viewportHeight) / 0.65);
  return 1 - fade * fade * (3 - 2 * fade);
}
