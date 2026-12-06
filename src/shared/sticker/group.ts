import type { LayerBounds } from './renderer.js';

export interface AxisBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface GroupBounds extends AxisBounds {
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface LayerOrigin {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface GroupDeltaResult {
  dx: number;
  dy: number;
  snapX: boolean;
  snapY: boolean;
}

function normalizeDegrees(deg: number): number {
  let out = Math.round(deg);
  while (out > 180) out -= 360;
  while (out <= -180) out += 360;
  return out;
}

/**
 * Exact axis-aligned bounding box of a scaled and rotated freeform layer in 512x512 SVG coordinates.
 */
export function computeLayerAabb(box: LayerBounds): AxisBounds {
  const hw = (box.width * box.scale) / 2;
  const hh = (box.height * box.scale) / 2;
  const rad = (box.rotation * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const aabbHw = hw * absCos + hh * absSin;
  const aabbHh = hw * absSin + hh * absCos;
  return {
    minX: box.x - aabbHw,
    minY: box.y - aabbHh,
    maxX: box.x + aabbHw,
    maxY: box.y + aabbHh,
  };
}

/**
 * Unified bounding box enclosing all selected layers with optional visual padding.
 */
export function computeGroupBounds(boxes: LayerBounds[], padding = 10): GroupBounds | null {
  if (boxes.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const box of boxes) {
    const aabb = computeLayerAabb(box);
    if (aabb.minX < minX) minX = aabb.minX;
    if (aabb.minY < minY) minY = aabb.minY;
    if (aabb.maxX > maxX) maxX = aabb.maxX;
    if (aabb.maxY > maxY) maxY = aabb.maxY;
  }

  const paddedMinX = minX - padding;
  const paddedMinY = minY - padding;
  const paddedMaxX = maxX + padding;
  const paddedMaxY = maxY + padding;
  return {
    minX: paddedMinX,
    minY: paddedMinY,
    maxX: paddedMaxX,
    maxY: paddedMaxY,
    width: paddedMaxX - paddedMinX,
    height: paddedMaxY - paddedMinY,
    cx: (paddedMinX + paddedMaxX) / 2,
    cy: (paddedMinY + paddedMaxY) / 2,
  };
}

/**
 * Clamps a group translation delta so every layer stays within canvas bounds without collapsing
 * relative spacing between layers, and optionally snaps the group center to the 256px canvas center.
 */
export function clampGroupDelta(
  origins: Array<Pick<LayerOrigin, 'x' | 'y'>>,
  dx: number,
  dy: number,
  options: {
    minBound?: number;
    maxBound?: number;
    groupCenterX?: number;
    groupCenterY?: number;
    snapThreshold?: number;
  } = {},
): GroupDeltaResult {
  if (origins.length === 0) return { dx: 0, dy: 0, snapX: false, snapY: false };

  const minBound = options.minBound ?? 36;
  const maxBound = options.maxBound ?? 476;
  const snapThreshold = options.snapThreshold ?? 0;

  let minOrigX = Number.POSITIVE_INFINITY;
  let maxOrigX = Number.NEGATIVE_INFINITY;
  let minOrigY = Number.POSITIVE_INFINITY;
  let maxOrigY = Number.NEGATIVE_INFINITY;

  for (const o of origins) {
    if (o.x < minOrigX) minOrigX = o.x;
    if (o.x > maxOrigX) maxOrigX = o.x;
    if (o.y < minOrigY) minOrigY = o.y;
    if (o.y > maxOrigY) maxOrigY = o.y;
  }

  // Allow moving inward even if an element already rests outside [minBound, maxBound]
  const minDx = Math.min(minBound, minOrigX) - minOrigX;
  const maxDx = Math.max(maxBound, maxOrigX) - maxOrigX;
  const minDy = Math.min(minBound, minOrigY) - minOrigY;
  const maxDy = Math.max(maxBound, maxOrigY) - maxOrigY;

  let finalDx = Math.max(minDx, Math.min(maxDx, dx));
  let finalDy = Math.max(minDy, Math.min(maxDy, dy));

  let snapX = false;
  let snapY = false;

  if (snapThreshold > 0 && options.groupCenterX !== undefined) {
    const snapDx = 256 - options.groupCenterX;
    if (Math.abs(finalDx - snapDx) < snapThreshold && snapDx >= minDx && snapDx <= maxDx) {
      finalDx = snapDx;
      snapX = true;
    }
  }

  if (snapThreshold > 0 && options.groupCenterY !== undefined) {
    const snapDy = 256 - options.groupCenterY;
    if (Math.abs(finalDy - snapDy) < snapThreshold && snapDy >= minDy && snapDy <= maxDy) {
      finalDy = snapDy;
      snapY = true;
    }
  }

  return {
    dx: Math.round(finalDx),
    dy: Math.round(finalDy),
    snapX,
    snapY,
  };
}

/**
 * Scales a group proportionally around (centerX, centerY) while clamping the shared ratio so
 * member scales stay within [0.4, 2.2] without distorting relative proportions.
 */
export function computeGroupScalePatches(
  origins: LayerOrigin[],
  centerX: number,
  centerY: number,
  rawRatio: number,
): Record<string, { x: number; y: number; scale: number }> {
  if (origins.length === 0) return {};

  let minRatio = 0.1;
  let maxRatio = 10;
  for (const o of origins) {
    const base = Math.max(0.1, o.scale);
    minRatio = Math.max(minRatio, 0.4 / base);
    maxRatio = Math.min(maxRatio, 2.2 / base);
  }
  const ratio =
    minRatio <= maxRatio
      ? Math.max(minRatio, Math.min(maxRatio, rawRatio))
      : Math.max(0.25, Math.min(3, rawRatio));

  const patches: Record<string, { x: number; y: number; scale: number }> = {};
  for (const o of origins) {
    patches[o.id] = {
      x: Math.max(24, Math.min(488, Math.round(centerX + (o.x - centerX) * ratio))),
      y: Math.max(24, Math.min(488, Math.round(centerY + (o.y - centerY) * ratio))),
      scale: Math.max(0.4, Math.min(2.2, Number((o.scale * ratio).toFixed(2)))),
    };
  }
  return patches;
}

/**
 * Rotates all layers in a group around (centerX, centerY) by rawDeltaDeg (with ±5° snap to 0°).
 */
export function computeGroupRotatePatches(
  origins: LayerOrigin[],
  centerX: number,
  centerY: number,
  rawDeltaDeg: number,
): Record<string, { x: number; y: number; rotation: number }> {
  if (origins.length === 0) return {};

  const deltaDeg = Math.abs(rawDeltaDeg) <= 5 ? 0 : Math.round(rawDeltaDeg);
  const rad = (deltaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const patches: Record<string, { x: number; y: number; rotation: number }> = {};
  for (const o of origins) {
    const rx = o.x - centerX;
    const ry = o.y - centerY;
    patches[o.id] = {
      x: Math.max(24, Math.min(488, Math.round(centerX + rx * cos - ry * sin))),
      y: Math.max(24, Math.min(488, Math.round(centerY + rx * sin + ry * cos))),
      rotation: normalizeDegrees(o.rotation + deltaDeg),
    };
  }
  return patches;
}

/**
 * Returns IDs of all layers whose axis-aligned bounding box intersects the given marquee rectangle.
 */
export function findLayersInMarquee(
  boxes: LayerBounds[],
  marquee: { x1: number; y1: number; x2: number; y2: number },
): string[] {
  const minX = Math.min(marquee.x1, marquee.x2);
  const maxX = Math.max(marquee.x1, marquee.x2);
  const minY = Math.min(marquee.y1, marquee.y2);
  const maxY = Math.max(marquee.y1, marquee.y2);

  const hits: string[] = [];
  for (const box of boxes) {
    const aabb = computeLayerAabb(box);
    if (aabb.maxX >= minX && aabb.minX <= maxX && aabb.maxY >= minY && aabb.minY <= maxY) {
      hits.push(box.id);
    }
  }
  return hits;
}

/**
 * Removes the given layers from a spec. Removing every layer is allowed and leaves an empty
 * canvas in the studio (the API still needs at least one layer to render, share or pack).
 */
export function removeLayersById<T extends { layers: readonly { id: string }[] }>(
  spec: T,
  ids: Iterable<string>,
): { spec: T; removed: number; clearsCanvas: boolean } {
  const idSet = new Set(ids);
  const layers = spec.layers.filter((layer) => !idSet.has(layer.id));
  const removed = spec.layers.length - layers.length;
  if (removed === 0) return { spec, removed, clearsCanvas: false };
  return { spec: { ...spec, layers }, removed, clearsCanvas: layers.length === 0 };
}
