import type { Flow } from '@/content/types'

const WIDTH = 480
const HEIGHT = 260
const NODE = { width: 46, height: 26 }

/** The same workflow as FlowDiagram, drawn without labels. Decorative: always
 *  shown next to the project's name and summary. */
export function FlowThumbnail({ stages }: Pick<Flow, 'stages'>) {
  const columns = stages.map(({ nodes }, col) =>
    nodes.map(({ gate }, row) => ({
      gate,
      x: ((col + 0.5) * WIDTH) / stages.length,
      y: HEIGHT / 2 + (row - (nodes.length - 1) / 2) * 52,
    })),
  )
  const edges = columns.slice(1).flatMap((to, i) =>
    columns[i].flatMap((a) => to.map((b) => ({ a, b }))),
  )

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" aria-hidden="true">
      <g fill="none" className="stroke-[#4a4a50] transition-colors duration-500 group-hover:stroke-subtle">
        {edges.map(({ a, b }) => {
          const mid = (a.x + b.x) / 2
          return (
            <path
              key={`${a.x},${a.y},${b.x},${b.y}`}
              d={`M${a.x} ${a.y}C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`}
            />
          )
        })}
      </g>
      {columns.flat().map(({ x, y, gate }) => (
        <rect
          key={`${x},${y}`}
          {...(gate
            ? { x: x - 11, y: y - 11, width: 22, height: 22, transform: `rotate(45 ${x} ${y})` }
            : { x: x - NODE.width / 2, y: y - NODE.height / 2, rx: 5, ...NODE })}
          className={gate ? 'fill-lime' : 'fill-background stroke-subtle'}
        />
      ))}
    </svg>
  )
}
