import { useMemo } from 'react'
import {
  Canvas,
  Group,
  ImageShader,
  Path,
  useTexture,
  Vertices,
} from '@shopify/react-native-skia'
import type { SharedValue } from 'react-native-reanimated'

import { COLS, ROWS } from '@/hooks/useClothSim'
import { buildCutouts, buildFlagSilhouette } from './papelPicado'

// Room around the flag so the cloth can sway/flutter without clipping.
export const FLAG_PAD = 44

type Point = { x: number; y: number }

type Props = {
  width: number
  height: number
  color: string
  /** Live cloth mesh positions (flag-local space) from useClothSim. */
  points: SharedValue<Point[]>
}

/**
 * A single papel picado flag drawn as a Skia cloth mesh. The printed paper
 * (color + punched holes + zigzag fringe) is rendered into a GPU texture and
 * mapped onto a COLS×ROWS triangle grid whose vertices are driven by a verlet
 * simulation, so the paper drapes, ripples, and flutters like real papel
 * picado. A second dark texture, drawn a few pixels lower, is the contact
 * shadow and deforms with it.
 */
export function PapelPicadoFlag({ width, height, color, points }: Props) {
  const W = Math.max(1, Math.ceil(width))
  const H = Math.max(1, Math.ceil(height))

  // The colored paper with transparent punched holes (layer isolates the
  // "clear" blend so it cuts holes rather than clearing the whole texture).
  const flagTexture = useTexture(
    <Group layer>
      <Path path={buildFlagSilhouette(width, height)} color={color} />
      <Group blendMode="clear">
        <Path path={buildCutouts(width, height)} color="black" />
      </Group>
    </Group>,
    { width: W, height: H },
    [width, height, color],
  )

  // A matching dark, semi-transparent copy used as the deforming contact shadow.
  const shadowTexture = useTexture(
    <Group layer>
      <Path
        path={buildFlagSilhouette(width, height)}
        color="rgba(36,27,47,0.20)"
      />
      <Group blendMode="clear">
        <Path path={buildCutouts(width, height)} color="black" />
      </Group>
    </Group>,
    { width: W, height: H },
    [width, height],
  )

  // Static texture (UV) coordinates and triangle indices for the grid.
  const { textures, indices } = useMemo(() => {
    const tex: Point[] = []
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        tex.push({ x: (c / (COLS - 1)) * width, y: (r / (ROWS - 1)) * height })
      }
    }
    const idx: number[] = []
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const i = r * COLS + c
        idx.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS)
      }
    }
    return { textures: tex, indices: idx }
  }, [width, height])

  return (
    <Canvas
      style={{ width: width + FLAG_PAD * 2, height: height + FLAG_PAD * 2 }}
    >
      <Group transform={[{ translateX: FLAG_PAD }, { translateY: FLAG_PAD }]}>
        <Group transform={[{ translateY: 9 }]}>
          <Vertices
            vertices={points}
            textures={textures}
            indices={indices}
            mode="triangles"
          >
            <ImageShader image={shadowTexture} tx="clamp" ty="clamp" />
          </Vertices>
        </Group>
        <Vertices
          vertices={points}
          textures={textures}
          indices={indices}
          mode="triangles"
        >
          <ImageShader image={flagTexture} tx="clamp" ty="clamp" />
        </Vertices>
      </Group>
    </Canvas>
  )
}
