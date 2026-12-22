import { useMemo } from 'react'
import {
  Canvas,
  Group,
  LinearGradient,
  Path,
  Skia,
  vec,
} from '@shopify/react-native-skia'

import { flagPalette } from '@/theme/unistyles'
import { Cord } from './Cord'
import { buildPaper, FLAG_RATIO } from './papelPicado'

type Props = {
  width: number
}

const HEIGHT = 62
const FLAGS = 7
const DIP = 12
const TOP = 4

/** A strand of small papel picado hung across the top of the screen. */
export function Garland({ width }: Props) {
  const span = width / FLAGS
  const flagW = span * 0.86
  const flagH = flagW * FLAG_RATIO

  const { cord, paper, flags } = useMemo(() => {
    const cord = Skia.PathBuilder.Make()
    cord.moveTo(-4, TOP)
    cord.quadTo(width / 2, TOP + DIP * 2, width + 4, TOP)
    const flags = Array.from({ length: FLAGS }, (_, i) => {
      const t = (i + 0.5) / FLAGS
      return {
        x: span * (i + 0.5),
        y: TOP + DIP * 4 * t * (1 - t) - 1.5,
        // Follows the cord, then swings a little on its own.
        turn: Math.atan((DIP * 4 * (1 - 2 * t)) / width) + Math.sin(i * 5) / 40,
        color: flagPalette[(i * 2 + 1) % flagPalette.length]!,
      }
    })
    return { cord: cord.build(), paper: buildPaper(flagW), flags }
  }, [width, span, flagW])

  return (
    <Canvas style={{ width, height: HEIGHT }}>
      <Cord path={cord} width={1.5} />
      {flags.map((flag, i) => (
        <Group
          key={i}
          transform={[
            { translateX: flag.x },
            { translateY: flag.y },
            { rotate: flag.turn },
            { translateX: -flagW / 2 },
          ]}
        >
          <Group transform={[{ translateX: 1 }, { translateY: 2.5 }]}>
            <Path
              path={paper}
              fillType="evenOdd"
              color={flag.color}
              opacity={0.22}
            />
          </Group>
          <Path path={paper} fillType="evenOdd" color={flag.color} />
          <Path path={paper} fillType="evenOdd">
            <LinearGradient
              start={vec(0, 0)}
              end={vec(flagW, flagH)}
              colors={['rgba(255,255,255,0.26)', 'rgba(0,0,0,0.16)']}
            />
          </Path>
        </Group>
      ))}
    </Canvas>
  )
}

export const GARLAND_HEIGHT = HEIGHT
