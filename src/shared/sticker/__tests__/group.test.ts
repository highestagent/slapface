import { describe, expect, it } from 'vitest';
import {
  clampGroupDelta,
  computeGroupBounds,
  computeGroupRotatePatches,
  computeGroupScalePatches,
  computeLayerAabb,
  findLayersInMarquee,
  removeLayersById,
  renderStickerSvg,
  STARTER_RECIPES,
  type LayerBounds,
} from '../index.js';

describe('group selection geometry and transforms', () => {
  const sampleBoxes: LayerBounds[] = [
    { id: 'a', x: 180, y: 200, width: 100, height: 100, scale: 1, rotation: 0 },
    { id: 'b', x: 320, y: 300, width: 80, height: 60, scale: 1, rotation: 0 },
  ];

  it('computes rotated layer AABB and unified padded group bounds', () => {
    const rotated = computeLayerAabb({
      id: 'rot',
      x: 200,
      y: 200,
      width: 100,
      height: 40,
      scale: 1,
      rotation: 90,
    });
    expect(rotated.minX).toBeCloseTo(180, 3);
    expect(rotated.maxX).toBeCloseTo(220, 3);
    expect(rotated.minY).toBeCloseTo(150, 3);
    expect(rotated.maxY).toBeCloseTo(250, 3);

    const bounds = computeGroupBounds(sampleBoxes, 10);
    expect(bounds).not.toBeNull();
    expect(bounds?.minX).toBe(120); // 180 - 50 - 10
    expect(bounds?.maxX).toBe(370); // 320 + 40 + 10
    expect(bounds?.minY).toBe(140); // 200 - 50 - 10
    expect(bounds?.maxY).toBe(340); // 300 + 30 + 10
    expect(bounds?.cx).toBe(245);
    expect(bounds?.cy).toBe(240);
  });

  it('clamps group delta uniformly so relative spacing never collapses at canvas edges', () => {
    const origins = [
      { id: 'a', x: 100, y: 120 },
      { id: 'b', x: 260, y: 280 },
    ];
    // Push far left beyond canvas edge (36px)
    const clamped = clampGroupDelta(origins, -200, 300);
    // Layer 'a' stops at 36 => dx = -64; layer 'b' stops at 476 => dy = +196
    expect(clamped.dx).toBe(-64);
    expect(clamped.dy).toBe(196);
    // Verify relative spacing preserved identically
    expect(origins[1]!.x + clamped.dx - (origins[0]!.x + clamped.dx)).toBe(160);
    expect(origins[1]!.y + clamped.dy - (origins[0]!.y + clamped.dy)).toBe(160);
  });

  it('snaps group center cleanly to 256px when within snapThreshold', () => {
    const origins = [
      { id: 'a', x: 180, y: 200 },
      { id: 'b', x: 320, y: 300 },
    ];
    // Group center is (250, 250); moving by (+9, +3) puts center at (259, 253) => snaps to (256, 256)
    const snapped = clampGroupDelta(origins, 9, 3, {
      groupCenterX: 250,
      groupCenterY: 250,
      snapThreshold: 7,
    });
    expect(snapped.snapX).toBe(true);
    expect(snapped.snapY).toBe(true);
    expect(snapped.dx).toBe(6);
    expect(snapped.dy).toBe(6);
  });

  it('scales and rotates all group members proportionally around the shared group center', () => {
    const origins = [
      { id: 'a', x: 200, y: 256, scale: 1, rotation: 0 },
      { id: 'b', x: 312, y: 256, scale: 1.1, rotation: 10 },
    ];
    // Scale 2x around (256, 256): 'b' hits 2.2 cap cleanly, so both share ratio 2.0
    const scaled = computeGroupScalePatches(origins, 256, 256, 2.5);
    expect(scaled['a']).toEqual({ x: 144, y: 256, scale: 2 });
    expect(scaled['b']).toEqual({ x: 368, y: 256, scale: 2.2 });

    // Rotate 90deg clockwise around (256, 256)
    const rotated = computeGroupRotatePatches(origins, 256, 256, 90);
    expect(rotated['a']).toEqual({ x: 256, y: 200, rotation: 90 });
    expect(rotated['b']).toEqual({ x: 256, y: 312, rotation: 100 });
  });

  it('detects all layers intersecting a marquee rectangle', () => {
    expect(findLayersInMarquee(sampleBoxes, { x1: 100, y1: 100, x2: 200, y2: 220 })).toEqual(['a']);
    expect(findLayersInMarquee(sampleBoxes, { x1: 350, y1: 350, x2: 140, y2: 160 })).toEqual([
      'a',
      'b',
    ]);
    expect(findLayersInMarquee(sampleBoxes, { x1: 10, y1: 10, x2: 40, y2: 40 })).toEqual([]);
  });

  describe('removeLayersById', () => {
    const spec = STARTER_RECIPES[0]!.spec;
    const allIds = spec.layers.map((layer) => layer.id);

    it('removes every selected layer, leaving an empty canvas that still renders', () => {
      expect(allIds.length).toBeGreaterThan(1);
      const result = removeLayersById(spec, allIds);
      expect(result.removed).toBe(allIds.length);
      expect(result.clearsCanvas).toBe(true);
      expect(result.spec.layers).toEqual([]);
      expect(result.spec.title).toBe(spec.title);
      expect(spec.layers).toHaveLength(allIds.length);
      expect(renderStickerSvg(result.spec, {}, { size: 256 })).toContain('<svg');
    });

    it('keeps unselected layers and leaves the spec untouched for unknown ids', () => {
      const partial = removeLayersById(spec, allIds.slice(1));
      expect(partial.clearsCanvas).toBe(false);
      expect(partial.spec.layers.map((layer) => layer.id)).toEqual([allIds[0]]);

      const noop = removeLayersById(spec, ['missing']);
      expect(noop).toEqual({ spec, removed: 0, clearsCanvas: false });
      expect(noop.spec).toBe(spec);
    });
  });
});
