import type { ReactNode } from 'react'
import type { CaseStudySlug } from '@/content/types'
import { cn } from '@/lib/utils'

const LINE = 'fill-none stroke-[#5a5a62]'
const BOX = 'fill-background stroke-[#5a5a62]'
const SOFT = 'fill-[#5a5a62]'
const TEXT = 'fill-muted font-sans text-[15px]'

/** Conceptual drawing of what each product does. It shows no real screens or
 *  data, and is decorative: the project's name and summary sit beside it. */
export function ProjectVisual({ slug, className }: { slug: CaseStudySlug; className?: string }) {
  return (
    <svg
      viewBox="0 0 480 300"
      aria-hidden="true"
      className={cn('h-auto w-full rounded-lg border border-border bg-surface', className)}
    >
      {visuals[slug]}
    </svg>
  )
}

const HEX_RADIUS = 48

const hexagon = (cx: number, cy: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30)
    const x = cx + HEX_RADIUS * Math.cos(angle)
    const y = cy + HEX_RADIUS * Math.sin(angle)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')

/** Agents with one job each, packed around the person who approves. */
function HiveVisual() {
  const agents = [
    { label: 'Support', x: 195, y: 72 },
    { label: 'Code', x: 285, y: 72 },
    { label: 'Review', x: 150, y: 150 },
    { label: 'Ads', x: 330, y: 150 },
    { label: 'Deploy', x: 195, y: 228 },
    { label: 'Chat', x: 285, y: 228 },
  ]
  const empty = [
    [60, 150], [105, 72], [105, 228], [375, 72], [375, 228], [420, 150],
  ]
  return (
    <>
      {empty.map(([x, y]) => (
        <polygon key={`${x},${y}`} points={hexagon(x, y)} className="fill-none stroke-border" />
      ))}
      {agents.map(({ label, x, y }) => (
        <g key={label}>
          <polygon points={hexagon(x, y)} className={BOX} />
          <text x={x} y={y + 5} textAnchor="middle" className={TEXT}>
            {label}
          </text>
        </g>
      ))}
      <polygon points={hexagon(240, 150)} className="fill-lime" />
      <text
        x={240}
        y={155}
        textAnchor="middle"
        className="fill-background font-sans text-[15px] font-semibold"
      >
        Approve
      </text>
    </>
  )
}

/** Creative variants, one approved, sent to each platform under a budget cap. */
function AdsManagerVisual() {
  const platforms = ['Google', 'Meta', 'TikTok', 'LinkedIn']
  return (
    <>
      {[36, 60, 84].map((x, i) => (
        <g key={x} transform={`translate(${x} ${54 + i * 14})`}>
          <rect width={96} height={164} rx={8} className={i === 2 ? 'fill-background stroke-lime' : BOX} />
          {i === 2 && (
            <>
              <path d="M40 58l22 14-22 14z" className="fill-lime" />
              <rect x={14} y={118} width={68} height={6} rx={3} className={SOFT} />
              <rect x={14} y={132} width={44} height={6} rx={3} className={SOFT} />
            </>
          )}
        </g>
      ))}
      {platforms.map((name, i) => (
        <path
          key={name}
          d={`M180 164C230 164 230 ${62 + i * 60} 268 ${62 + i * 60}`}
          className={LINE}
        />
      ))}
      <rect x={193} y={153} width={22} height={22} transform="rotate(45 204 164)" className="fill-lime" />
      {platforms.map((name, i) => (
        <g key={name} transform={`translate(268 ${38 + i * 60})`}>
          <rect width={176} height={48} rx={8} className={BOX} />
          <text x={14} y={21} className={TEXT}>
            {name}
          </text>
          <rect x={14} y={32} width={148} height={4} rx={2} className="fill-border" />
          <rect x={14} y={32} width={96} height={4} rx={2} className={SOFT} />
          <rect x={126} y={27} width={2} height={14} className="fill-lime" />
        </g>
      ))}
    </>
  )
}

/** Clips cut from one long recording, then sent to social accounts. */
function MinvoVisual() {
  const clips = [
    { from: 72, x: 60 },
    { from: 208, x: 168 },
    { from: 356, x: 276 },
  ]
  const inClip = (x: number) => clips.some(({ from }) => x >= from && x < from + 48)
  // Two paths instead of 51 bars: the page is lighter and looks the same.
  const wave = (selected: boolean) =>
    Array.from({ length: 51 }, (_, i) => {
      const x = 36 + i * 8
      const half = 4 + Math.abs(Math.sin(i * 1.7) + Math.sin(i * 0.45)) * 9
      return inClip(x) === selected ? `M${x} ${(60 - half).toFixed(1)}V${(60 + half).toFixed(1)}` : ''
    }).join('')
  return (
    <>
      <rect x={24} y={28} width={432} height={64} rx={8} className={BOX} />
      <path d={wave(false)} className="fill-none stroke-[#5a5a62]" strokeWidth={3} strokeLinecap="round" />
      <path d={wave(true)} className="fill-none stroke-lime" strokeWidth={3} strokeLinecap="round" />
      {clips.map(({ from, x }) => (
        <g key={x}>
          <path d={`M${from} 92L${x} 128M${from + 48} 92L${x + 84} 128`} className={LINE} />
          <rect x={x} y={128} width={84} height={144} rx={8} className={BOX} />
          <circle cx={x + 42} cy={178} r={14} className={SOFT} />
          <path d={`M${x + 18} 220a24 24 0 0 1 48 0z`} className={SOFT} />
          <rect x={x + 16} y={240} width={52} height={7} rx={3.5} className="fill-lime" />
        </g>
      ))}
      <path d="M372 200h20" className={LINE} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <path d={`M392 200V${144 + i * 28}h20`} className={LINE} />
          <circle cx={424} cy={144 + i * 28} r={9} className={BOX} />
          <path d={`M420 ${144 + i * 28}l3 3 6-6`} className="fill-none stroke-lime" strokeWidth={1.5} />
        </g>
      ))}
    </>
  )
}

/** A script becomes scenes, and the scenes become one video. */
function StorytimeVisual() {
  const lines = [70, 52, 74, 60, 40, 72, 56]
  return (
    <g transform="translate(0 14)">
      <text x={32} y={52} className={TEXT}>Script</text>
      <path d="M32 68h76l22 22v142H32z" className={BOX} />
      <path d="M108 68v22h22" className={LINE} />
      {lines.map((width, i) => (
        <rect
          key={i}
          x={44}
          y={104 + i * 17}
          width={width}
          height={5}
          rx={2.5}
          className={i === 2 ? 'fill-lime' : SOFT}
        />
      ))}
      <path d="M140 150h16m-6-5l6 5-6 5" className="fill-none stroke-lime" />
      <text x={172} y={52} className={TEXT}>Scenes</text>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(172 ${68 + i * 58})`}>
          <rect width={84} height={48} rx={5} className={BOX} />
          <circle cx={20 + i * 22} cy={15} r={6} className={i === 2 ? 'fill-lime' : SOFT} />
          <path d="M1 47L26 26l18 14 16-18 23 25z" className={SOFT} />
        </g>
      ))}
      <path d="M266 150h16m-6-5l6 5-6 5" className="fill-none stroke-lime" />
      <text x={298} y={52} className={TEXT}>Video</text>
      <rect x={298} y={68} width={152} height={164} rx={8} className={BOX} />
      <circle cx={374} cy={138} r={26} className="fill-lime" />
      <path d="M367 126l19 12-19 12z" className="fill-background" />
      <rect x={314} y={206} width={120} height={4} rx={2} className="fill-border" />
      <rect x={314} y={206} width={72} height={4} rx={2} className="fill-lime" />
    </g>
  )
}

const visuals: Record<CaseStudySlug, ReactNode> = {
  hive: <HiveVisual />,
  'ads-manager': <AdsManagerVisual />,
  minvo: <MinvoVisual />,
  storytime: <StorytimeVisual />,
}
