// Generates the cut pattern and tissue texture shared by the app and the widgets.
// Run: bun apps/app/scripts/papel-picado.ts
import { deflateSync } from 'node:zlib'

const OUT = `${import.meta.dir}/../targets/widget/_shared`

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Layout = {
  w: number
  h: number
  /** Solid area for the saying. */
  text: { x: number; y: number; w: number; h: number }
  pitch: number
  flower: number
  /** Two more flowers centered above and below the saying. */
  middle?: number
}

const HEM = 9

function cut({ w, h, text, pitch, flower, middle }: Layout) {
  const rand = rng(w * 31 + h)
  const near = (n: number, by: number) => n + (rand() - 0.5) * by
  const f = (n: number) => String(Math.round(n * 10) / 10)
  const out: string[] = []

  const poly = (points: number[][]) =>
    out.push(`M${points.map(([x, y]) => `${f(x!)} ${f(y!)}`).join('L')}Z`)

  // Chiselled by hand: no two cuts are exactly the same size or angle.
  const diamond = (x: number, y: number, rx: number, ry = rx) => {
    const a = near(0, 0.14)
    const k = near(1, 0.12)
    poly(
      [
        [0, -ry],
        [rx, 0],
        [0, ry],
        [-rx, 0],
      ].map(([px, py]) => [
        x + (px! * Math.cos(a) - py! * Math.sin(a)) * k,
        y + (px! * Math.sin(a) + py! * Math.cos(a)) * k,
      ]),
    )
  }

  const petal = (
    x: number,
    y: number,
    angle: number,
    r0: number,
    r1: number,
    width: number,
  ) => {
    const a = angle + near(0, 0.05)
    const at = (r: number, side: number) => {
      const px = x + Math.cos(a) * r - Math.sin(a) * side
      const py = y + Math.sin(a) * r + Math.cos(a) * side
      return `${f(px)} ${f(py)}`
    }
    const belly = r0 + (r1 - r0) * 0.7
    out.push(
      `M${at(r0, 0)}Q${at(belly, width)} ${at(r1, 0)}Q${at(belly, -width)} ${at(r0, 0)}Z`,
    )
  }

  const dot = (x: number, y: number, r: number) =>
    poly(
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        const k = near(r, r * 0.12)
        return [x + Math.cos(a) * k, y + Math.sin(a) * k]
      }),
    )

  // Outline: straight top, scalloped and pinked bottom.
  const scallops = Math.max(5, Math.round(w / 30))
  const sw = w / scallops
  const drop = Math.min(16, sw * 0.52)
  const base = h - drop
  const outline: number[][] = [
    [0, 0],
    [w, 0],
  ]
  for (let y = 24; y < base; y += 24) outline.push([near(w, 0.7), y])
  const PINKS = 7
  for (let i = scallops - 1; i >= 0; i--) {
    const cx = (i + 0.5) * sw
    for (let j = 0; j < PINKS; j++) {
      const at = (t: number, r: number) => [
        cx + Math.cos(t * Math.PI) * (sw / 2) * r,
        base + Math.sin(t * Math.PI) * drop * r,
      ]
      outline.push(at(j / PINKS, j === 0 ? 1 : 0.9))
      outline.push(at((j + 0.5) / PINKS, 1))
    }
  }
  outline.push([0, base])
  for (let y = Math.floor(base / 24) * 24; y > 0; y -= 24)
    outline.push([near(0, 0.7), y])
  poly(outline)

  // A fan in every scallop, and a tulip where two scallops meet.
  for (let i = 0; i < scallops; i++) {
    const cx = (i + 0.5) * sw
    for (let k = -2; k <= 2; k++)
      petal(
        cx,
        base - 5,
        Math.PI / 2 + k * 0.56,
        4,
        drop * (k === 0 ? 1.02 : 0.96),
        sw * 0.075,
      )
    dot(cx, base - 5, 1.7)
    if (i > 0) petal(i * sw, base - 11, Math.PI / 2, 0, 10, 2.6)
  }

  // Borders: a chain of diamonds and slits between two solid threads.
  const chain = (y: number, size: number) => {
    const n = Math.round(w / (size * 3.1))
    const step = (w - 8) / n
    for (let i = 0; i < n; i++) {
      const x = 4 + (i + 0.5) * step
      diamond(x, y, size * 0.78, size)
      if (i > 0) {
        const mid = x - step / 2
        petal(mid, y, -Math.PI / 2, 0.9, size, 1.5)
        petal(mid, y, Math.PI / 2, 0.9, size, 1.5)
      }
    }
  }
  const top = HEM + 7
  const bottom = base - 17
  chain(top, 4.2)
  chain(bottom, 4.2)
  const innerTop = top + 6.5
  const innerBottom = bottom - 6.5

  const cx = text.x + text.w / 2
  const cy = text.y + text.h / 2
  const inPanel = (x: number, y: number, grow: number) =>
    (Math.abs(x - cx) / (text.w / 2 + grow)) ** 5 +
      (Math.abs(y - cy) / (text.h / 2 + grow)) ** 5 <
    1

  // Flowers: concentric rings of petals.
  const flowers: { x: number; y: number; r: number }[] = []
  if (flower) {
    const inset = flower + 5
    for (const x of [inset, w - inset])
      for (const y of [innerTop + flower, innerBottom - flower])
        flowers.push({ x, y, r: flower })
  }
  if (middle)
    for (const y of [innerTop + middle + 1, innerBottom - middle - 1])
      flowers.push({ x: cx, y, r: middle })
  // Without flowers, a fan opens from each corner instead.
  else if (!flower)
    for (const [x, y, a] of [
      [4, innerTop, 0],
      [w - 4, innerTop, 1],
      [w - 4, innerBottom, 2],
      [4, innerBottom, 3],
    ] as const)
      for (let k = 0; k < 4; k++)
        petal(x, y, ((a + (k + 0.5) / 4) * Math.PI) / 2, 3, 12, 1.7)
  for (const { x, y, r } of flowers) {
    dot(x, y, r * 0.11)
    for (let i = 0; i < 8; i++)
      petal(x, y, (i / 8) * Math.PI * 2, r * 0.2, r * 0.52, r * 0.13)
    for (let i = 0; i < 14; i++)
      petal(x, y, ((i + 0.5) / 14) * Math.PI * 2, r * 0.54, r * 0.93, r * 0.12)
  }
  const inFlower = (x: number, y: number, grow: number) =>
    flowers.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + grow)

  // A ring of petals frames the saying.
  const ring: number[][] = []
  const RIM = 6
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const rx = text.w / 2 + RIM
    const ry = text.h / 2 + RIM
    const k = (Math.abs(c / rx) ** 5 + Math.abs(s / ry) ** 5) ** -0.2
    ring.push([cx + c * k, cy + s * k])
  }
  let walked = 0
  for (let i = 1; i < ring.length; i++) {
    const [px, py] = ring[i - 1]!
    const [x, y] = ring[i]!
    walked += Math.hypot(x! - px!, y! - py!)
    if (walked < 6.2) continue
    walked = 0
    if (inFlower(x!, y!, 4)) continue
    if (!flower && Math.min(x!, w - x!) < 18) continue
    if (y! < innerTop + 2 || y! > innerBottom - 2 || x! < 7 || x! > w - 7)
      continue
    const normal = Math.atan2(y! - py!, x! - px!) - Math.PI / 2
    petal(x!, y!, normal, -3.4, 3.4, 2.1)
  }

  // The rejilla: a lattice that leaves only thin threads of paper.
  const rows = Math.floor((innerBottom - innerTop) / (pitch / 2))
  const dy = (innerBottom - innerTop) / rows
  const cols = Math.round((w - 8) / pitch)
  const dx = (w - 8) / cols
  for (let r = 1; r < rows; r++)
    for (let c = 0; c <= cols; c++) {
      const x = 4 + (c + (r % 2 ? 0.5 : 0)) * dx
      const y = innerTop + r * dy
      if (x < 4 + dx * 0.45 || x > w - 4 - dx * 0.45) continue
      if (inPanel(x, y, RIM + 6.5) || inFlower(x, y, pitch * 0.42)) continue
      if (
        !flower &&
        Math.hypot(
          Math.min(x, w - x),
          Math.min(y - innerTop, innerBottom - y),
        ) < 17
      )
        continue
      diamond(x, y, dx * 0.37, dy * 0.74)
    }

  return out.join('')
}

const layouts: Record<string, Layout> = {
  app: {
    w: 300,
    h: 290,
    text: { x: 45, y: 76, w: 210, h: 118 },
    pitch: 8.6,
    flower: 25,
    middle: 18,
  },
  small: {
    w: 146,
    h: 138,
    text: { x: 12, y: 27, w: 122, h: 66 },
    pitch: 7,
    flower: 0,
  },
  medium: {
    w: 290,
    h: 134,
    text: { x: 38, y: 27, w: 214, h: 62 },
    pitch: 7.5,
    flower: 0,
  },
  large: {
    w: 314,
    h: 200,
    text: { x: 44, y: 38, w: 226, h: 100 },
    pitch: 8.5,
    flower: 18,
  },
}

await Bun.write(
  `${OUT}/papel.json`,
  JSON.stringify(
    Object.values(layouts).map((l) => ({
      w: l.w,
      h: l.h,
      text: l.text,
      path: cut(l),
    })),
    null,
    2,
  ) + '\n',
)

// Tissue: facets from old wrinkles, the creases of the folded stack, and fibers.
const W = 900
const H = 780
const light = new Float32Array(W * H)
{
  const rand = rng(7)
  for (let i = 0; i < 90; i++) {
    const angle = rand() * Math.PI
    const nx = Math.cos(angle)
    const ny = Math.sin(angle)
    const ox = rand() * W
    const oy = rand() * H
    const long = 60 + rand() * 230
    const wide = 12 + rand() * 60
    const slope = (rand() - 0.5) * 0.17 + (nx * -0.6 + ny * -0.8) * 0.045
    const bend = (rand() - 0.5) * 0.003
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const along = -(x - ox) * ny + (y - oy) * nx
        const d = (x - ox) * nx + (y - oy) * ny + bend * along * along
        const fade =
          Math.exp(-Math.abs(d) / wide) * Math.exp(-((along / long) ** 2))
        if (fade < 0.01) continue
        light[y * W + x]! += slope * Math.tanh(d / 1.3) * fade
      }
  }
  const crease = (at: number, vertical: boolean, up: number) => {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d =
          (vertical ? x : y) - at + Math.sin((vertical ? y : x) / 47) * 0.7
        if (Math.abs(d) > 110) continue
        const side = d < 0 ? 1 : -1
        light[y * W + x]! +=
          up *
          (side * 0.075 * Math.exp(-Math.abs(d) / 34) +
            0.16 * Math.exp(-((d / 1.5) ** 2)))
      }
  }
  crease(W / 4, true, 1)
  crease(W / 2, true, -1)
  crease((W * 3) / 4, true, 1)
  crease(H / 3, false, -1)
  crease((H * 2) / 3, false, 1)
  for (let i = 0; i < 2600; i++) {
    let x = rand() * W
    let y = rand() * H
    let a = rand() * Math.PI * 2
    const v = (rand() - 0.42) * 0.07
    for (let s = 0; s < 14 + rand() * 40; s++) {
      a += (rand() - 0.5) * 0.25
      x += Math.cos(a)
      y += Math.sin(a)
      if (x >= 0 && y >= 0 && x < W && y < H)
        light[Math.floor(y) * W + Math.floor(x)]! += v
    }
  }
  for (let i = 0; i < light.length; i++) light[i]! += (rand() - 0.5) * 0.025
}

// Black or white with alpha, so it composites without blend modes.
const raw = Buffer.alloc(H * (W * 2 + 1))
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const v = Math.max(-0.42, Math.min(0.42, light[y * W + x]!))
    const at = y * (W * 2 + 1) + 1 + x * 2
    raw[at] = v > 0 ? 255 : 0
    raw[at + 1] = Math.round(Math.abs(v) * 63) * 4
  }
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const size = Buffer.alloc(4)
  size.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(Bun.hash.crc32(body))
  return Buffer.concat([size, body, crc])
}
const head = Buffer.alloc(13)
head.writeUInt32BE(W, 0)
head.writeUInt32BE(H, 4)
head.set([8, 4, 0, 0, 0], 8)
await Bun.write(
  `${OUT}/paper.png`,
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]),
)
