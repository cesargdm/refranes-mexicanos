import { writeFileSync } from 'node:fs'

// Brand palette (from src/theme/unistyles.ts)
const MAGENTA = '#EB00AF'
const TEAL = '#1FA6A6'
const GOLD = '#F5B722'
const PAPER = '#FFF7F0'
const PAPER_DEEP = '#FBE8DA'
const INK = '#241B2F'

const SIZE = 1024

// Papel picado flag silhouette — same construction as apps/website/app/components/papel.tsx
function silhouettePath(w, h) {
  const notch = h * 0.13
  const teeth = 6
  const tw = w / teeth
  let d = `M0 0 L${w} 0 L${w} ${h - notch}`
  for (let i = 0; i < teeth; i++) {
    const point = w - (i + 0.5) * tw
    const valley = w - (i + 1) * tw
    d += ` L${point} ${h} L${valley} ${h - notch}`
  }
  return d + ' Z'
}

// One flag as an SVG <g>, decorations are paper-colored cut-outs.
function flag(color, w, h) {
  const unit = Math.min(w, h)
  const r = unit * 0.04
  const dd = unit * 0.06
  const dots = 5
  let parts = `<path d="${silhouettePath(w, h)}" fill="${color}"/>`
  // top row of punched dots
  for (let i = 0; i < dots; i++) {
    const x = (w / (dots + 1)) * (i + 1)
    const y = h * 0.2
    parts += `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAPER}"/>`
  }
  // diamonds between the dots
  for (let i = 0; i < dots - 1; i++) {
    const x = (w / (dots + 1)) * (i + 1.5)
    const y = h * 0.2
    parts += `<polygon points="${x},${y - dd} ${x + dd},${y} ${x},${y + dd} ${x - dd},${y}" fill="${PAPER}"/>`
  }
  // a central larger diamond — the "decorative heart" of the flag
  parts += `<polygon points="${w / 2},${h * 0.38} ${w / 2 + dd * 1.7},${h * 0.5} ${w / 2},${h * 0.62} ${w / 2 - dd * 1.7},${h * 0.5}" fill="${PAPER}"/>`
  // bottom row of small dots near the fringe
  const teeth = 6
  const tw = w / teeth
  for (let i = 0; i < teeth; i++) {
    const x = (i + 0.5) * tw
    const y = h * 0.78
    parts += `<circle cx="${x}" cy="${y}" r="${r * 0.6}" fill="${PAPER}"/>`
  }
  return parts
}

// Layout: 3 flags hanging from a gently arced string = a mini garland.
const fw = 300
const fh = 372
const cx = SIZE / 2
const positions = [
  { color: TEAL, x: cx - fw - 4, scale: 0.84 },
  { color: MAGENTA, x: cx, scale: 1.1 },
  { color: GOLD, x: cx + fw + 4, scale: 0.84 },
]

// String arc passes through the top anchor of each flag.
const stringY = SIZE * 0.305
const flagsSvg = positions
  .map((p) => {
    const w = fw * p.scale
    const h = fh * p.scale
    const tx = p.x - w / 2
    const ty = stringY
    return `<g transform="translate(${tx} ${ty})" filter="url(#shadow)">${flag(p.color, w, h)}</g>`
  })
  .join('')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${PAPER}"/>
      <stop offset="1" stop-color="${PAPER_DEEP}"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%">
      <feDropShadow dx="0" dy="${SIZE * 0.012}" stdDeviation="${SIZE * 0.012}" flood-color="${INK}" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
  <path d="M${SIZE * 0.07} ${stringY + 6} Q${cx} ${stringY - 38} ${SIZE * 0.93} ${stringY + 6}" stroke="${INK}" stroke-opacity="0.55" stroke-width="7" fill="none" stroke-linecap="round"/>
  ${flagsSvg}
</svg>`

writeFileSync(process.argv[2] || 'icon.svg', svg)
const html = `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0;padding:0}html,body{width:${SIZE}px;height:${SIZE}px;overflow:hidden}</style></head><body>${svg}</body></html>`
writeFileSync((process.argv[2] || 'icon.svg').replace(/\.svg$/, '.html'), html)
console.log('wrote icon')
