import { useEffect } from 'react'
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated'

/**
 * A small verlet cloth simulation for the papel picado banner.
 *
 * The flag is a COLS×ROWS grid of point masses. The top row is pinned to the
 * string; every other point falls under gravity, is rippled by a wind field and
 * pushed by horizontal drag, and is pulled back into shape by distance
 * constraints between neighbours. Integration runs on the UI thread via
 * `useFrameCallback`; the live positions are exposed as a Skia `SkPoint[]` for
 * a `<Vertices>` mesh.
 *
 * Positions live in the flag's local pixel space (0..width, 0..height).
 */

export const COLS = 8
export const ROWS = 7

const GRAVITY = 1250 // px/s² downward drape
const DAMP = 0.975 // verlet velocity retention
const WIND_AMP = 115 // px/s² horizontal flutter
const WIND_F1 = 2.3 // primary wind frequency
const WIND_F2 = 4.1 // gust frequency
const DRAG_ACCEL = 13 // drag translation (px) → horizontal accel
const DRAG_MAX = 220 // clamp drag push
const STIFF = 0.52 // constraint correction strength (<1 = softer cloth)
const MAX_CORR = 0.4 // clamp per-constraint correction (stability)
const MAX_STEP = 14 // clamp per-frame point displacement (stability)
const ITER = 2 // constraint relaxation passes
const MAX_DT = 1 / 30

type Point = { x: number; y: number }

function makeFlat(width: number, height: number, kick: number): number[] {
  const a: number[] = []
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      a.push(
        (c / (COLS - 1)) * width - kick * (r / (ROWS - 1)),
        (r / (ROWS - 1)) * height,
      )
    }
  }
  return a
}

export type ClothSim = {
  points: ReturnType<typeof useDerivedValue<Point[]>>
  centerDX: ReturnType<typeof useSharedValue<number>>
  centerDY: ReturnType<typeof useSharedValue<number>>
  tilt: ReturnType<typeof useSharedValue<number>>
  dragForce: ReturnType<typeof useSharedValue<number>>
  setActive: (active: boolean) => void
  reset: (kick: number) => void
}

export function useClothSim(width: number, height: number): ClothSim {
  const px = useSharedValue<number[]>(makeFlat(width, height, 0))
  const pv = useSharedValue<number[]>(makeFlat(width, height, 0))
  const dragForce = useSharedValue(0)
  const centerDX = useSharedValue(0)
  const centerDY = useSharedValue(0)
  const tilt = useSharedValue(0)
  const lastTs = useSharedValue(0)

  // Re-seed if the flag is resized.
  useEffect(() => {
    px.value = makeFlat(width, height, 0)
    pv.value = makeFlat(width, height, 0)
  }, [width, height]) // eslint-disable-line react-hooks/exhaustive-deps

  const frame = useFrameCallback((info) => {
    'worklet'
    const elapsed = info.timeSinceFirstFrame
    let dt = lastTs.value ? (elapsed - lastTs.value) / 1000 : 0
    lastTs.value = elapsed
    if (dt <= 0) return
    if (dt > MAX_DT) dt = MAX_DT
    const dt2 = dt * dt
    const t = elapsed / 1000

    const cur = px.value.slice()
    const prev = pv.value.slice()
    const n = COLS * ROWS
    let drag = dragForce.value
    if (drag > DRAG_MAX) drag = DRAG_MAX
    else if (drag < -DRAG_MAX) drag = -DRAG_MAX

    // Integrate (verlet) every non-pinned point.
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / COLS)
      if (r === 0) continue
      const c = i % COLS
      const xi = i * 2
      const yi = xi + 1
      const rowW = r / (ROWS - 1)
      // Wind ripples across columns + rows so the sheet waves, not just sways.
      const wind =
        WIND_AMP *
        rowW *
        (Math.sin(t * WIND_F1 + r * 0.6 + c * 0.5) +
          0.4 * Math.sin(t * WIND_F2 - c * 0.7))
      const ax = wind + drag * DRAG_ACCEL * rowW
      const ay = GRAVITY
      let dx = (cur[xi]! - prev[xi]!) * DAMP + ax * dt2
      let dy = (cur[yi]! - prev[yi]!) * DAMP + ay * dt2
      if (dx > MAX_STEP) dx = MAX_STEP
      else if (dx < -MAX_STEP) dx = -MAX_STEP
      if (dy > MAX_STEP) dy = MAX_STEP
      else if (dy < -MAX_STEP) dy = -MAX_STEP
      prev[xi] = cur[xi]!
      prev[yi] = cur[yi]!
      cur[xi] = cur[xi]! + dx
      cur[yi] = cur[yi]! + dy
    }

    // Relax distance constraints (structural + shear), pinning the top row.
    const hx = width / (COLS - 1)
    const hy = height / (ROWS - 1)
    const diag = Math.sqrt(hx * hx + hy * hy)
    for (let pass = 0; pass < ITER; pass++) {
      for (let c = 0; c < COLS; c++) {
        cur[c * 2] = (c / (COLS - 1)) * width
        cur[c * 2 + 1] = 0
      }
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c
          if (c < COLS - 1) solve(cur, i, i + 1, hx, r === 0)
          if (r < ROWS - 1) solve(cur, i, i + COLS, hy, r === 0)
          if (c < COLS - 1 && r < ROWS - 1)
            solve(cur, i, i + COLS + 1, diag, r === 0)
        }
      }
    }

    // Keep the top edge exactly on the string.
    for (let c = 0; c < COLS; c++) {
      cur[c * 2] = (c / (COLS - 1)) * width
      cur[c * 2 + 1] = 0
    }

    // NaN guard: if the sim blew up, snap back to a flat sheet.
    if (!isFinite(cur[(n - 1) * 2]!)) {
      for (let i = 0; i < n; i++) {
        const c = i % COLS
        const r = Math.floor(i / COLS)
        cur[i * 2] = (c / (COLS - 1)) * width
        cur[i * 2 + 1] = (r / (ROWS - 1)) * height
        prev[i * 2] = cur[i * 2]!
        prev[i * 2 + 1] = cur[i * 2 + 1]!
      }
    }

    px.value = cur
    pv.value = prev

    const midC = Math.floor(COLS / 2)
    const midR = Math.floor(ROWS / 2)
    const ci = (midR * COLS + midC) * 2
    centerDX.value = cur[ci]! - (midC / (COLS - 1)) * width
    centerDY.value = cur[ci + 1]! - (midR / (ROWS - 1)) * height
    const topI = midC * 2
    const botI = ((ROWS - 1) * COLS + midC) * 2
    tilt.value = Math.atan2(
      cur[botI]! - cur[topI]!,
      cur[botI + 1]! - cur[topI + 1]!,
    )
  }, false)

  const points = useDerivedValue<Point[]>(() => {
    'worklet'
    const a = px.value
    const out: Point[] = []
    for (let i = 0; i < COLS * ROWS; i++) {
      out.push({ x: a[i * 2]!, y: a[i * 2 + 1]! })
    }
    return out
  })

  const setActive = (active: boolean) => {
    frame.setActive(active)
    lastTs.value = 0
    if (!active) {
      px.value = makeFlat(width, height, 0)
      pv.value = makeFlat(width, height, 0)
      centerDX.value = 0
      centerDY.value = 0
      tilt.value = 0
    }
  }

  const reset = (kick: number) => {
    px.value = makeFlat(width, height, 0)
    pv.value = makeFlat(width, height, kick)
    lastTs.value = 0
  }

  return { points, centerDX, centerDY, tilt, dragForce, setActive, reset }
}

/** Move two grid points back toward their rest distance (verlet relaxation). */
function solve(
  cur: number[],
  a: number,
  b: number,
  rest: number,
  aPinned: boolean,
) {
  'worklet'
  const ax = a * 2
  const ay = ax + 1
  const bx = b * 2
  const by = bx + 1
  const dx = cur[bx]! - cur[ax]!
  const dy = cur[by]! - cur[ay]!
  const d = Math.sqrt(dx * dx + dy * dy) || 0.0001
  let diff = (STIFF * (d - rest)) / d
  if (diff > MAX_CORR) diff = MAX_CORR
  else if (diff < -MAX_CORR) diff = -MAX_CORR
  if (aPinned) {
    cur[bx] = cur[bx]! - dx * diff
    cur[by] = cur[by]! - dy * diff
    return
  }
  const ox = dx * diff * 0.5
  const oy = dy * diff * 0.5
  cur[ax] = cur[ax]! + ox
  cur[ay] = cur[ay]! + oy
  cur[bx] = cur[bx]! - ox
  cur[by] = cur[by]! - oy
}
