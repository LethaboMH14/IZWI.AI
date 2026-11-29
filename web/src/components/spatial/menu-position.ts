export type MenuPosition = { x: number; y: number };

export function clampMenuPosition(
  x: number,
  y: number,
  menuWidth: number,
  menuHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  inset = 8,
): MenuPosition {
  return {
    x: Math.max(inset, Math.min(viewportWidth - menuWidth - inset, x)),
    y: Math.max(inset, Math.min(viewportHeight - menuHeight - inset, y)),
  };
}
