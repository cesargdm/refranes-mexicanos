import { useMemo } from 'react'
import { PixelRatio } from 'react-native'
import {
  Blur,
  Canvas,
  Fill,
  Group,
  Image,
  ImageShader,
  LinearGradient,
  Paint,
  Paragraph,
  Path,
  Rect,
  Skia,
  TextAlign,
  useFonts,
  useImage,
  useTexture,
  vec,
  Vertices,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'

import { COLS, ROWS } from '@/hooks/useClothSim'
import { flagPalette } from '@/theme/unistyles'
import { Cord } from './Cord'
import {
  buildPaper,
  FLAG_RATIO,
  paperTexture,
  pattern,
  stencilFont,
} from './papelPicado'

// Room around the flag so the cloth can sway/flutter without clipping.
export const FLAG_PAD = 44

const GAP = 12 // cord showing between two flags
const FINE = 3 // drawn vertices per simulated one
const FCOLS = (COLS - 1) * FINE + 1
const FROWS = (ROWS - 1) * FINE + 1

type Point = { x: number; y: number }

function fitText(text: string, fonts: SkTypefaceFontProvider, scale: number) {
  const width = pattern.text.w * scale
  const height = pattern.text.h * scale
  for (let fontSize = 40 * scale; ; fontSize -= 1) {
    const paragraph = Skia.ParagraphBuilder.Make(
      { textAlign: TextAlign.Center },
      fonts,
    )
      .pushStyle({
        fontFamilies: ['Stencil'],
        fontSize,
        heightMultiplier: 1.12,
        color: Skia.Color('black'),
      })
      .addText(text)
      .build()
    paragraph.layout(width)
    const fits =
      paragraph.getHeight() <= height &&
      paragraph.getMinIntrinsicWidth() <= width
    if (fits || fontSize < 12) {
      return {
        paragraph,
        x: pattern.text.x * scale,
        y: pattern.text.y * scale + (height - paragraph.getHeight()) / 2,
        width,
      }
    }
  }
}

type SheetProps = {
  width: number
  color: string
  saying?: ReturnType<typeof fitText> | null
}

/** Letters are cut through the paper, not printed on it. */
function Letters({ saying }: Pick<SheetProps, 'saying'>) {
  if (!saying) return null
  return (
    <Group layer={<Paint blendMode="dstOut" />}>
      <Paragraph {...saying} />
    </Group>
  )
}

function Sheet({
  width,
  color,
  saying,
  tissue,
}: SheetProps & { tissue: ReturnType<typeof useImage> }) {
  const height = width * FLAG_RATIO
  const path = useMemo(() => buildPaper(width), [width])
  const hem = width * 0.028
  return (
    <Group layer>
      <Path path={path} fillType="evenOdd" color={color} />
      <Group layer={<Paint blendMode="srcATop" />}>
        <Fill>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(width, height)}
            colors={[
              'rgba(255,255,255,0.16)',
              'rgba(255,255,255,0)',
              'rgba(0,0,0,0.12)',
            ]}
          />
        </Fill>
        <Image
          image={tissue}
          x={0}
          y={0}
          width={width}
          height={height}
          fit="fill"
        />
        <Rect x={0} y={0} width={width} height={hem}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, hem)}
            colors={['rgba(0,0,0,0.02)', 'rgba(0,0,0,0.2)']}
          />
        </Rect>
        <Rect
          x={0}
          y={hem}
          width={width}
          height={0.7}
          color="rgba(255,255,255,0.3)"
        />
        <Path
          path={path}
          style="stroke"
          strokeWidth={0.6}
          color="rgba(255,255,255,0.3)"
        />
      </Group>
      <Letters saying={saying} />
    </Group>
  )
}

/** Light passes through tissue, so its shadow is tinted. */
function Shadow({ width, color, saying }: SheetProps) {
  const path = useMemo(() => buildPaper(width), [width])
  return (
    <Group
      layer={
        <Paint opacity={0.26}>
          <Blur blur={1.6} />
        </Paint>
      }
      // Leaves the blur some room inside the texture.
      transform={[{ scale: 0.98 }]}
      origin={vec(width / 2, 0)}
    >
      <Path path={path} fillType="evenOdd" color={color} />
      <Path path={path} fillType="evenOdd" color="rgba(0,0,0,0.45)" />
      <Letters saying={saying} />
    </Group>
  )
}

type Props = {
  width: number
  /** Position in flagPalette. */
  step: number
  text: string
  /** Live cloth mesh positions (flag-local space) from useClothSim. */
  points: SharedValue<Point[]>
}

/**
 * Papel picado drawn as a cloth mesh: the cut sheet is rendered once into a
 * texture and mapped onto the simulated grid, smoothed to a finer one so bends
 * stay round, with light that follows the folds.
 */
export function PapelPicadoFlag({ width, step, text, points }: Props) {
  const height = width * FLAG_RATIO
  const color = colorAt(step)
  const tissue = useImage(paperTexture)
  const fonts = useFonts({ Stencil: [stencilFont] })
  const saying = useMemo(
    () => fonts && fitText(text, fonts, width / pattern.w),
    [fonts, text, width],
  )

  const density = PixelRatio.get()
  const size = {
    width: Math.ceil(width * density),
    height: Math.ceil(height * density),
  }
  const paper = useTexture(
    <Group transform={[{ scale: density }]}>
      <Sheet width={width} color={color} saying={saying} tissue={tissue} />
    </Group>,
    size,
    [width, color, saying, tissue],
  )
  const shadow = useTexture(
    <Group transform={[{ scale: density }]}>
      <Shadow width={width} color={color} saying={saying} />
    </Group>,
    size,
    [width, color, saying],
  )

  const { textures, indices } = useMemo(() => {
    const textures: Point[] = []
    const indices: number[] = []
    for (let r = 0; r < FROWS; r++)
      for (let c = 0; c < FCOLS; c++) {
        textures.push({
          x: (c / (FCOLS - 1)) * width * density,
          y: (r / (FROWS - 1)) * height * density,
        })
        if (r === FROWS - 1 || c === FCOLS - 1) continue
        const i = r * FCOLS + c
        indices.push(i, i + 1, i + FCOLS, i + 1, i + FCOLS + 1, i + FCOLS)
      }
    return { textures, indices }
  }, [width, height, density])

  const mesh = useDerivedValue(() => smooth(points.value))
  const folds = useDerivedValue(() => shade(mesh.value))

  return (
    <Canvas
      style={{ width: width + FLAG_PAD * 2, height: height + FLAG_PAD * 2 }}
    >
      <Group transform={[{ translateX: FLAG_PAD }, { translateY: FLAG_PAD }]}>
        <Group transform={[{ translateX: 3 }, { translateY: 9 }]}>
          <Vertices
            vertices={mesh}
            textures={textures}
            indices={indices}
            mode="triangles"
          >
            <ImageShader image={shadow} tx="decal" ty="decal" />
          </Vertices>
        </Group>
        <Group layer>
          <Vertices
            vertices={mesh}
            textures={textures}
            indices={indices}
            mode="triangles"
          >
            <ImageShader image={paper} tx="decal" ty="decal" />
          </Vertices>
          <Group blendMode="srcATop">
            <Vertices
              vertices={mesh}
              colors={folds}
              indices={indices}
              mode="triangles"
              blendMode="dst"
            />
          </Group>
        </Group>
      </Group>
    </Canvas>
  )
}

type StrandProps = {
  width: number
  /** How far the cord runs, edge to edge. */
  stageWidth: number
  step: number
  opacity: SharedValue<number>
}

/** The cord and the flags hanging on either side of the current one. */
export function Strand({ width, stageWidth, step, opacity }: StrandProps) {
  const tissue = useImage(paperTexture)
  const cord = useMemo(() => {
    const p = Skia.PathBuilder.Make()
    p.moveTo(-4, FLAG_PAD - 5)
    p.quadTo(stageWidth / 2, FLAG_PAD + 7, stageWidth + 4, FLAG_PAD - 5)
    return p.build()
  }, [stageWidth])

  return (
    <Canvas
      style={{ width: stageWidth, height: width * FLAG_RATIO + FLAG_PAD * 2 }}
    >
      <Cord path={cord} width={2.4} />
      <Group opacity={opacity}>
        {([-1, 1] as const).map((side) => (
          <Group
            key={side}
            transform={[
              { translateX: (stageWidth - width) / 2 + side * (width + GAP) },
              { translateY: FLAG_PAD - 3 },
              { rotate: side * -0.022 },
            ]}
          >
            <Group transform={[{ translateX: 3 }, { translateY: 8 }]}>
              <Shadow width={width} color={colorAt(step + side)} />
            </Group>
            <Sheet width={width} color={colorAt(step + side)} tissue={tissue} />
          </Group>
        ))}
      </Group>
    </Canvas>
  )
}

function colorAt(step: number) {
  const n = flagPalette.length
  return flagPalette[((step % n) + n) % n]!
}

function spline(a: number, b: number, c: number, d: number, t: number) {
  'worklet'
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  )
}

/** Catmull-Rom from the simulated grid to the drawn one. */
function smooth(p: Point[]): Point[] {
  'worklet'
  const wide: Point[] = []
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < FCOLS; c++) {
      const i = Math.min(COLS - 2, Math.floor(c / FINE))
      const t = c / FINE - i
      const row = r * COLS
      const b = p[row + i]!
      const d = p[row + i + 1]!
      // Past the edge, extend the line instead of repeating the point.
      const a = i > 0 ? p[row + i - 1]! : { x: 2 * b.x - d.x, y: 2 * b.y - d.y }
      const e =
        i < COLS - 2 ? p[row + i + 2]! : { x: 2 * d.x - b.x, y: 2 * d.y - b.y }
      wide.push({
        x: spline(a.x, b.x, d.x, e.x, t),
        y: spline(a.y, b.y, d.y, e.y, t),
      })
    }
  const out: Point[] = []
  for (let r = 0; r < FROWS; r++) {
    const i = Math.min(ROWS - 2, Math.floor(r / FINE))
    const t = r / FINE - i
    for (let c = 0; c < FCOLS; c++) {
      const b = wide[i * FCOLS + c]!
      const d = wide[(i + 1) * FCOLS + c]!
      const a =
        i > 0
          ? wide[(i - 1) * FCOLS + c]!
          : { x: 2 * b.x - d.x, y: 2 * b.y - d.y }
      const e =
        i < ROWS - 2
          ? wide[(i + 2) * FCOLS + c]!
          : { x: 2 * d.x - b.x, y: 2 * d.y - b.y }
      out.push({
        x: spline(a.x, b.x, d.x, e.x, t),
        y: spline(a.y, b.y, d.y, e.y, t),
      })
    }
  }
  return out
}

/** Where the sheet bends sideways it turns from the light. */
function shade(p: Point[]): string[] {
  'worklet'
  const out: string[] = []
  for (let r = 0; r < FROWS; r++)
    for (let c = 0; c < FCOLS; c++) {
      const up = p[Math.max(0, r - 1) * FCOLS + c]!
      const down = p[Math.min(FROWS - 1, r + 1) * FCOLS + c]!
      const lean = (down.x - up.x) / Math.max(1, down.y - up.y)
      const v = Math.max(-0.22, Math.min(0.22, lean * 0.9))
      out.push(v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`)
    }
  return out
}
