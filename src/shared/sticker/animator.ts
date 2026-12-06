import type { StickerAnimation, StickerLayer, StickerSpec } from './schema.js';

export interface AnimationPresetMeta {
  id: StickerAnimation;
  label: string;
}

export const ANIMATION_PRESETS: AnimationPresetMeta[] = [
  { id: 'none', label: 'Still' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'laser', label: 'Laser Zap' },
  { id: 'wobble', label: 'Wobble' },
  { id: 'holo-shine', label: 'Holo Float' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Produces a deterministic animated frame of a StickerSpec at normalized loop phase [0, 1).
 * Shared by the live canvas preview and the server GIF/animated-WebP exporter.
 */
export function applyAnimationFrame(
  spec: StickerSpec,
  phase: number,
  fallbackAnimation: StickerAnimation = 'bounce',
): StickerSpec {
  const mode: StickerAnimation =
    spec.shell.animation && spec.shell.animation !== 'none'
      ? spec.shell.animation
      : fallbackAnimation;

  if (mode === 'none') return spec;

  const t = phase * Math.PI * 2;
  const sin1 = Math.sin(t);
  const cos1 = Math.cos(t);
  const sin2 = Math.sin(t * 2);

  const animatedLayers: StickerLayer[] = spec.layers.map((layer, idx) => {
    const baseX = layer.x ?? 256;
    const baseY = layer.y ?? 256;
    const baseScale = layer.scale ?? 1;
    const baseRot = layer.rotation ?? 0;

    let dx = 0;
    let dy = 0;
    let scaleMult = 1;
    let drot = 0;

    if (mode === 'bounce') {
      if (layer.type === 'asset-image') {
        dy = -Math.abs(sin1) * 10;
        scaleMult = 1 + Math.abs(sin1) * 0.045;
        drot = sin1 * 3.2;
      } else if (layer.type === 'caption' || layer.type === 'stamp') {
        scaleMult = 1 + Math.sin(t + 0.5) * 0.075;
        drot = cos1 * 4;
      } else if (layer.type === 'doodle') {
        if (layer.kind === 'tears' || layer.kind === 'sweat') {
          dy = ((phase + 0.15 * idx) % 1) * 14 - 5;
        } else if (layer.kind === 'laser-eyes') {
          scaleMult = 1 + Math.abs(sin2) * 0.14;
        } else {
          dy = Math.sin(t + idx * 0.9) * 8;
          drot = Math.cos(t + idx) * 8;
        }
      } else {
        dy = Math.sin(t + 1.1) * 4;
      }
    } else if (mode === 'laser') {
      if (layer.type === 'doodle' && layer.kind === 'laser-eyes') {
        scaleMult = 1 + Math.abs(sin2) * 0.2;
        dx = Math.sin(t * 4) * 2.5;
        dy = Math.cos(t * 4) * 2.5;
      } else if (layer.type === 'doodle' && (layer.kind === 'rocket' || layer.kind === 'flame')) {
        dy = -Math.abs(sin2) * 12;
        drot = sin2 * 9;
      } else if (layer.type === 'asset-image') {
        dx = Math.sin(t * 4) * 2;
        dy = Math.cos(t * 4) * 2;
        scaleMult = 1 + Math.abs(sin2) * 0.04;
      } else if (layer.type === 'caption' || layer.type === 'stamp') {
        scaleMult = 1 + Math.abs(sin2) * 0.09;
        drot = sin2 * 5;
      } else {
        dy = sin2 * 4;
      }
    } else if (mode === 'wobble') {
      if (layer.type === 'asset-image') {
        drot = sin1 * 7.5;
        dx = sin1 * 4;
      } else if (layer.type === 'doodle') {
        if (layer.kind === 'tears' || layer.kind === 'sweat') {
          dy = ((phase + 0.2 * idx) % 1) * 16 - 6;
          drot = sin1 * 4;
        } else if (layer.kind === 'anger' || layer.kind === 'question') {
          scaleMult = 1 + Math.abs(sin2) * 0.16;
          drot = sin1 * 10;
        } else {
          drot = sin1 * 11;
          dy = cos1 * 6;
        }
      } else if (layer.type === 'caption' || layer.type === 'stamp') {
        drot = -sin1 * 5.5;
      } else {
        drot = sin1 * 3;
      }
    } else if (mode === 'holo-shine') {
      dy = Math.sin(t + idx * 0.55) * 7;
      drot = Math.cos(t + idx * 0.4) * 3.5;
      if (layer.type === 'doodle') {
        scaleMult = 1 + Math.sin(t * 2 + idx) * 0.14;
      }
    }

    return {
      ...layer,
      x: layer.x !== undefined ? Number(clamp(baseX + dx, 24, 488).toFixed(1)) : undefined,
      y: layer.y !== undefined ? Number(clamp(baseY + dy, 24, 488).toFixed(1)) : undefined,
      scale: Number(clamp(baseScale * scaleMult, 0.35, 2.4).toFixed(3)),
      rotation: Number(clamp(baseRot + drot, -180, 180).toFixed(1)),
    } as StickerLayer;
  });

  return {
    ...spec,
    layers: animatedLayers,
  };
}
