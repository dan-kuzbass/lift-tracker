import { useId } from 'react'

export interface ChartPoint {
  label: string
  value: number
}

interface LineChartProps {
  points: ChartPoint[]
  ariaLabel: string
  formatValue?: (value: number) => string
  className?: string
}

const LINE_WIDTH = 320
const LINE_HEIGHT = 128
const LINE_PAD_TOP = 22
const LINE_PAD_RIGHT = 12
const LINE_PAD_BOTTOM = 20
const LINE_PAD_LEFT = 10

export function LineChart({
  points,
  ariaLabel,
  formatValue = (value) => String(value),
  className = '',
}: LineChartProps) {
  const gradientId = `line-chart-${useId().replace(/:/g, '')}`
  if (points.length === 0) return null

  const values = points.map((point) => Math.max(0, point.value))
  const max = Math.max(...values)
  const min = Math.min(...values)
  const spread = max - min
  const top = spread > 0 ? max + spread * 0.15 : max * 1.1 || 1
  const bottom = spread > 0 ? Math.max(0, min - spread * 0.15) : 0
  const innerWidth = LINE_WIDTH - LINE_PAD_LEFT - LINE_PAD_RIGHT
  const innerHeight = LINE_HEIGHT - LINE_PAD_TOP - LINE_PAD_BOTTOM
  const baseline = LINE_PAD_TOP + innerHeight

  const xAt = (index: number) =>
    points.length === 1
      ? LINE_PAD_LEFT + innerWidth / 2
      : LINE_PAD_LEFT + (index / (points.length - 1)) * innerWidth
  const yAt = (value: number) =>
    LINE_PAD_TOP +
    innerHeight -
    ((value - bottom) / (top - bottom || 1)) * innerHeight

  const coords = points.map((point, index) => ({
    x: xAt(index),
    y: yAt(Math.max(0, point.value)),
    value: point.value,
    label: point.label,
  }))
  const linePath = coords
    .map(
      (coord, index) =>
        `${index === 0 ? 'M' : 'L'}${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`,
    )
    .join(' ')
  const areaPath =
    coords.length > 1
      ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)} ${baseline} L${coords[0].x.toFixed(1)} ${baseline} Z`
      : ''
  const last = coords[coords.length - 1]

  return (
    <svg
      viewBox={`0 0 ${LINE_WIDTH} ${LINE_HEIGHT}`}
      className={`w-full ${className}`}
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d3f95f" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#d3f95f" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((fraction) => (
        <line
          key={fraction}
          x1={LINE_PAD_LEFT}
          x2={LINE_WIDTH - LINE_PAD_RIGHT}
          y1={LINE_PAD_TOP + innerHeight * fraction}
          y2={LINE_PAD_TOP + innerHeight * fraction}
          stroke="rgba(255,255,255,0.055)"
          strokeWidth="1"
          strokeDasharray="2 4"
        />
      ))}

      {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
      <path
        d={linePath}
        fill="none"
        stroke="#d3f95f"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {coords.map((coord, index) => (
        <circle
          key={`${coord.label}-${index}`}
          cx={coord.x}
          cy={coord.y}
          r={index === coords.length - 1 ? 3 : 1.8}
          fill={index === coords.length - 1 ? '#d3f95f' : '#7c8a4a'}
          stroke={index === coords.length - 1 ? '#11161d' : 'none'}
          strokeWidth="2"
        >
          <title>{`${coord.label}: ${formatValue(coord.value)}`}</title>
        </circle>
      ))}

      <text
        x={LINE_PAD_LEFT}
        y={Math.max(9, yAt(max) - 6)}
        fontSize="7"
        fill="#71717a"
      >
        {formatValue(max)}
      </text>
      <text
        x={LINE_PAD_LEFT}
        y={LINE_HEIGHT - 4}
        fontSize="7"
        fill="#52525b"
      >
        {points[0].label}
      </text>
      {points.length > 1 ? (
        <text
          x={LINE_WIDTH - LINE_PAD_RIGHT}
          y={LINE_HEIGHT - 4}
          fontSize="7"
          fill="#52525b"
          textAnchor="end"
        >
          {last.label}
        </text>
      ) : null}
    </svg>
  )
}

interface BarChartProps {
  points: ChartPoint[]
  ariaLabel: string
  formatValue?: (value: number) => string
  highlightIndex?: number
  className?: string
}

const BAR_WIDTH = 320
const BAR_HEIGHT = 140
const BAR_PAD_TOP = 22
const BAR_PAD_RIGHT = 6
const BAR_PAD_BOTTOM = 22
const BAR_PAD_LEFT = 6

export function BarChart({
  points,
  ariaLabel,
  formatValue = (value) => String(value),
  highlightIndex,
  className = '',
}: BarChartProps) {
  if (points.length === 0) return null

  const values = points.map((point) => Math.max(0, point.value))
  const max = Math.max(...values)
  const innerWidth = BAR_WIDTH - BAR_PAD_LEFT - BAR_PAD_RIGHT
  const innerHeight = BAR_HEIGHT - BAR_PAD_TOP - BAR_PAD_BOTTOM
  const baseline = BAR_PAD_TOP + innerHeight
  const slot = innerWidth / points.length
  const barWidth = Math.min(26, slot * 0.56)
  const activeIndex = highlightIndex ?? points.length - 1

  return (
    <svg
      viewBox={`0 0 ${BAR_WIDTH} ${BAR_HEIGHT}`}
      className={`w-full ${className}`}
      role="img"
      aria-label={ariaLabel}
    >
      <line
        x1={BAR_PAD_LEFT}
        x2={BAR_WIDTH - BAR_PAD_RIGHT}
        y1={baseline}
        y2={baseline}
        stroke="rgba(255,255,255,0.07)"
        strokeWidth="1"
      />

      {points.map((point, index) => {
        const value = Math.max(0, point.value)
        const height = max > 0 ? Math.max(value > 0 ? 2 : 0, (value / max) * innerHeight) : 0
        const x = BAR_PAD_LEFT + slot * index + (slot - barWidth) / 2
        const y = baseline - height
        const highlight = index === activeIndex
        return (
          <g key={`${point.label}-${index}`}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={height}
              rx="3"
              fill={highlight ? '#d3f95f' : 'rgba(211,249,95,0.28)'}
            >
              <title>{`${point.label}: ${formatValue(point.value)}`}</title>
            </rect>
            <text
              x={x + barWidth / 2}
              y={BAR_HEIGHT - 6}
              fontSize="6.5"
              fill={highlight ? '#d3f95f' : '#52525b'}
              textAnchor="middle"
            >
              {point.label}
            </text>
          </g>
        )
      })}

      <text x={BAR_PAD_LEFT} y={12} fontSize="7" fill="#71717a">
        {formatValue(max)}
      </text>
    </svg>
  )
}
