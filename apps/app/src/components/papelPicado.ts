import { Skia, type SkPath } from '@shopify/react-native-skia'

import patterns from '../../targets/widget/_shared/papel.json'

export const paperTexture = require('../../targets/widget/_shared/paper.png')
export const stencilFont = require('../../targets/widget/_shared/StardosStencil-Bold.ttf')

// Order set by scripts/papel-picado.ts.
export const pattern = patterns[0]!

/** The whole cut sheet; fill it with fillType="evenOdd". */
export function buildPaper(width: number): SkPath {
  const k = width / pattern.w
  return Skia.PathBuilder.Make()
    .addPath(
      Skia.Path.MakeFromSVGString(pattern.path)!,
      Skia.Matrix().scale(k, k),
    )
    .build()
}

/** Flag height for a given width. */
export const FLAG_RATIO = pattern.h / pattern.w

export type ShredSpec = {
  startX: number
  startY: number
  angle: number
  distance: number
  spin: number
  size: number
  color: string
  diamond: boolean
}

/**
 * Deterministic burst of paper shreds for the tear animation. Seeded by index
 * so it is stable across renders without Math.random in the render path.
 */
export function buildShreds(
  count: number,
  colors: readonly string[],
): ShredSpec[] {
  const shreds: ShredSpec[] = []
  for (let i = 0; i < count; i++) {
    // Cheap deterministic pseudo-randomness from the index.
    const a = Math.sin(i * 12.9898) * 43758.5453
    const b = Math.sin(i * 78.233) * 24634.6345
    const ra = a - Math.floor(a)
    const rb = b - Math.floor(b)
    shreds.push({
      startX: 0.5 + (ra - 0.5) * 0.5,
      startY: 0.4 + (rb - 0.5) * 0.4,
      angle: -Math.PI / 2 + (ra - 0.5) * 2.4,
      distance: 160 + rb * 220,
      spin: (ra - 0.5) * 8,
      size: 9 + rb * 12,
      color: colors[i % colors.length]!,
      diamond: i % 2 === 0,
    })
  }
  return shreds
}
