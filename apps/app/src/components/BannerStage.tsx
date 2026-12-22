import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, Share, Text, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import * as Haptics from 'expo-haptics'
import { StyleSheet } from 'react-native-unistyles'

import { useClothSim } from '@/hooks/useClothSim'
import type { RefranDeck } from '@/hooks/useRefranDeck'
import { toggleFavorite, useIsFavorite } from '@/state/favorites'
import { flagPalette } from '@/theme/unistyles'
import { CascadeText } from './CascadeText'
import { Garland, GARLAND_HEIGHT } from './Garland'
import { MeaningScroll } from './MeaningScroll'
import { FLAG_PAD, PapelPicadoFlag } from './PapelPicadoFlag'
import { TearShreds } from './TearShreds'

const SWIPE_THRESHOLD = 90
const SWING_IN_KICK = 70 // sideways seed (px) when a new banner lands
const STRING_LEN = 22

type Props = {
  deck: RefranDeck
}

export function BannerStage({ deck }: Props) {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const isFavorite = useIsFavorite(deck.current.id)

  const flagW = Math.min(300, width * 0.74)
  const flagH = flagW * 0.82
  const flagColor = flagPalette[deck.step % flagPalette.length]!
  const flagCenterY =
    insets.top + GARLAND_HEIGHT + 18 + STRING_LEN + flagH / 2 + FLAG_PAD

  const exitOpacity = useSharedValue(1)
  const exitY = useSharedValue(0)
  const exitRot = useSharedValue(0)
  const tear = useSharedValue(0)

  // Verlet cloth simulation for the hanging paper.
  const cloth = useClothSim(flagW, flagH)

  // Run the cloth only while the banner is idle on screen.
  useEffect(() => {
    cloth.setActive(!(reduced || open))
  }, [open, reduced]) // eslint-disable-line react-hooks/exhaustive-deps

  // Entrance whenever the deck advances — the incoming banner lands with a
  // sideways swing the cloth settles out.
  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    exitOpacity.value = 0
    exitOpacity.value = withTiming(1, { duration: 240 })
    if (reduced || open) return
    cloth.reset(deck.direction * SWING_IN_KICK)
  }, [deck.step]) // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback(
    (dir: 1 | -1) => {
      exitOpacity.value = 1
      exitY.value = 0
      exitRot.value = 0
      tear.value = 0
      cloth.dragForce.value = 0
      if (dir === 1) deck.next()
      else deck.prev()
    },
    [deck], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const triggerSwipe = useCallback(
    (dir: 1 | -1) => {
      if (open) setOpen(false)
      if (reduced) {
        exitOpacity.value = withTiming(0, { duration: 150 }, (f) => {
          if (f) runOnJS(advance)(dir)
        })
        return
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      tear.value = withTiming(1, { duration: 460 })
      exitOpacity.value = withTiming(0, { duration: 320 })
      exitY.value = withTiming(80, { duration: 380 })
      exitRot.value = withTiming(dir * 0.25, { duration: 380 }, (f) => {
        if (f) runOnJS(advance)(dir)
      })
    },
    [open, reduced, advance], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const pan = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .onUpdate((e) => {
      // Push the cloth toward the finger; the lower rows lag and trail.
      cloth.dragForce.value = e.translationX
    })
    .onEnd((e) => {
      if (e.translationX < -SWIPE_THRESHOLD || e.velocityX < -850) {
        runOnJS(triggerSwipe)(1)
      } else if (e.translationX > SWIPE_THRESHOLD || e.velocityX > 850) {
        runOnJS(triggerSwipe)(-1)
      } else {
        // Released mid-drag: let go of the push and let the cloth billow back.
        cloth.dragForce.value = withTiming(0, { duration: 200 })
      }
    })

  // The exit transform (tear-away) applies to the whole flag; the cloth handles
  // sway/flutter internally via the mesh.
  const flagStyle = useAnimatedStyle(() => ({
    opacity: exitOpacity.value,
    transform: [
      { translateY: exitY.value },
      { rotateZ: `${exitRot.value}rad` },
    ],
  }))

  // The flat text overlay follows the cloth's gross centre offset + tilt.
  const textStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: cloth.centerDX.value },
      { translateY: cloth.centerDY.value },
      { rotateZ: `${cloth.tilt.value * 0.5}rad` },
    ],
  }))

  const onShare = useCallback(() => {
    Share.share({
      message: `«${deck.current.refran}» — ${deck.current.significado}`,
    })
  }, [deck])

  const onToggleFavorite = useCallback(() => {
    Haptics.selectionAsync()
    toggleFavorite(deck.current.id)
  }, [deck])

  const accent = flagPalette[0]

  const refranLength = deck.current.refran.length
  const refranFontSize = refranLength > 78 ? 17 : refranLength > 48 ? 19 : 22

  return (
    <View style={styles.root}>
      <TearShreds
        progress={tear}
        centerX={width / 2}
        centerY={flagCenterY}
        flagW={flagW}
        flagH={flagH}
      />

      <View style={[styles.garland, { marginTop: insets.top }]}>
        <Garland width={width} />
      </View>

      <GestureDetector gesture={pan}>
        <View style={styles.stage}>
          <View style={styles.string} />
          <Animated.View style={[styles.flagWrap, flagStyle]}>
            <PapelPicadoFlag
              width={flagW}
              height={flagH}
              color={flagColor}
              points={cloth.points}
            />
            <Animated.View
              style={[
                styles.textOverlay,
                textStyle,
                {
                  width: flagW,
                  height: flagH,
                  top: FLAG_PAD,
                  left: FLAG_PAD,
                  paddingBottom: flagH * 0.16,
                },
              ]}
              pointerEvents="none"
            >
              <CascadeText
                text={deck.current.refran}
                triggerKey={deck.step}
                reducedMotion={reduced}
                style={[
                  styles.refranText,
                  {
                    fontSize: refranFontSize,
                    lineHeight: refranFontSize * 1.27,
                  },
                ]}
              />
            </Animated.View>
          </Animated.View>
        </View>
      </GestureDetector>

      <View style={[styles.controls, { paddingBottom: insets.bottom + 100 }]}>
        {open ? (
          <MeaningScroll
            meaning={deck.current.significado}
            tipo={deck.current.tipo}
            reducedMotion={reduced}
          />
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={onToggleFavorite}
            hitSlop={12}
            style={styles.iconButton}
          >
            <SymbolView
              name={isFavorite ? 'star.fill' : 'star'}
              tintColor={accent}
              size={26}
            />
          </Pressable>

          <Pressable
            onPress={() => setOpen((v) => !v)}
            style={styles.meaningButton}
          >
            <Text style={styles.meaningButtonText}>
              {open ? 'Ocultar' : 'Significado'}
            </Text>
          </Pressable>

          <Pressable onPress={onShare} hitSlop={12} style={styles.iconButton}>
            <SymbolView
              name="square.and.arrow.up"
              tintColor={accent}
              size={26}
            />
          </Pressable>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  garland: {
    alignItems: 'center',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 18,
  },
  string: {
    // Runs from the middle pennant's tip, through the canvas padding, to the paper.
    marginTop: -16,
    height: 16 + STRING_LEN + FLAG_PAD,
    marginBottom: -FLAG_PAD,
    width: 2,
    backgroundColor: 'rgba(36,27,47,0.4)',
  },
  flagWrap: {
    alignItems: 'center',
    transformOrigin: 'top',
  },
  textOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  refranText: {
    color: theme.colors.flagInk,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    textShadowColor: 'rgba(36,27,47,0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  controls: {
    paddingHorizontal: theme.space(5),
    gap: theme.space(4),
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space(4),
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meaningButton: {
    flex: 1,
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.chip,
    paddingVertical: theme.space(3.5),
    alignItems: 'center',
  },
  meaningButtonText: {
    color: theme.colors.white,
    fontWeight: '800',
    fontSize: 16,
    letterSpacing: 0.3,
  },
}))
