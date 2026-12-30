const steam = 'M82 6.5 C89 8 93 13 92 19 C92 24 87 28 79 30 C73 32 69 34 66 38 C64 42 63 46 64 50 C64 50 63 49 63 49 C58 45 56 41 58 34 C60 27 65 24 72 21 C79 18 84 15 84 11 C84 9 83 7 82 6.5 C82 6.5 82 6.5 82 6.5 Z'
const center = { x: 64, y: 64 }
const radius = 76
const radians = Math.PI / 180
const segments = 4
const frameCount = 32

type Point = { x: number; y: number }
type Edge = { point: Point; tangent: Point }

function coordinates({ x, y }: Point) {
  return `${x.toFixed(2)} ${y.toFixed(2)}`
}

function shift(point: Point, direction: Point, amount: number) {
  return { x: point.x + direction.x * amount, y: point.y + direction.y * amount }
}

// Follow the ribbon from its leading end to its tail. Its thickness tapers
// without exposing a separate track underneath.
function edge(angle: number, extent: number, progress: number, side: number, tailWidth: number): Edge {
  const theta = angle - extent * progress
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const width = tailWidth + (5.4 - tailWidth) * (1 - progress * progress)
  const widthSlope = -2 * (5.4 - tailWidth) * progress * side
  const distance = radius + width * side
  return {
    point: { x: center.x + cos * distance, y: center.y + sin * distance },
    tangent: {
      x: cos * widthSlope + sin * distance * extent,
      y: sin * widthSlope - cos * distance * extent,
    },
  }
}

function bezier(start: Edge, end: Edge, step: number) {
  return `C${coordinates(shift(start.point, start.tangent, step / 3))} ${coordinates(shift(end.point, end.tangent, -step / 3))} ${coordinates(end.point)}`
}

function cap(start: Point, end: Point, angle: number, depth: number) {
  const direction = { x: -Math.sin(angle), y: Math.cos(angle) }
  return `C${coordinates(shift(start, direction, depth))} ${coordinates(shift(end, direction, depth))} ${coordinates(end)}`
}

// Each pose uses the same cubic command sequence as the original wisp so
// the browser can interpolate the outline continuously.
function ribbon(headDegrees: number, spanDegrees: number, tailWidth: number) {
  const head = headDegrees * radians
  const span = spanDegrees * radians
  const inside = Array.from({ length: segments + 1 }, (_, i) => edge(head, span, i / segments, -1, tailWidth))
  const outside = Array.from({ length: segments + 1 }, (_, i) => edge(head, span, 1 - i / segments, 1, tailWidth))
  return [
    `M${coordinates(inside[0].point)}`,
    ...inside.slice(1).map((end, i) => bezier(inside[i], end, 1 / segments)),
    cap(inside[segments].point, outside[0].point, head - span, -tailWidth * 4 / 3),
    ...outside.slice(1).map((end, i) => bezier(outside[i], end, -1 / segments)),
    cap(outside[segments].point, inside[0].point, head, 5.4 * 4 / 3),
    'Z',
  ].join(' ')
}

const sweep = Array.from({ length: frameCount + 1 }, (_, i) => {
  const progress = i / frameCount
  const travel = progress * progress * (3 - 2 * progress)
  const stretch = Math.sin(Math.PI * progress) ** 2
  return {
    time: (0.24 + progress * 0.5).toFixed(5),
    path: ribbon(-53 + 360 * travel, 78 + 235 * stretch, 3.7 - 3.25 * stretch),
  }
})
const keyTimes = ['0', '0.08', ...sweep.map(frame => frame.time), '0.9', '1'].join(';')
const shapes = [steam, steam, ...sweep.map(frame => frame.path), steam, steam].join(';')

export function SteamSweep() {
  return (
    <svg className="page-transition-sweep" viewBox="0 0 128 125" aria-hidden="true">
      <defs>
        <linearGradient id="happetite-steam-gold" gradientUnits="userSpaceOnUse" x1="4" y1="125" x2="124" y2="5">
          <stop offset="0%" stopColor="#a85317" />
          <stop offset="68%" stopColor="#cc751d" />
          <stop offset="100%" stopColor="#e9a23d" />
        </linearGradient>
      </defs>
      <path d={steam} fill="url(#happetite-steam-gold)">
        <animate attributeName="d" values={shapes} keyTimes={keyTimes} dur="1.5s" fill="freeze" />
      </path>
    </svg>
  )
}
