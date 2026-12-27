import type { Flow, FlowNode } from '@/content/types'
import { cn } from '@/lib/utils'

/** Workflow diagram built from a list, so it reads in order with a screen
 *  reader and stacks vertically when its container is narrow. */
export function FlowDiagram({ caption, stages, note }: Flow & { note?: string }) {
  const hasGate = stages.some(({ nodes }) => nodes.some(({ gate }) => gate))

  return (
    <figure className="@container">
      <ol className="flex flex-col gap-10 rounded-lg border border-border bg-surface p-5 @4xl:flex-row @4xl:gap-0 @4xl:p-8">
        {stages.map(({ title, nodes }, i) => (
          <li
            key={title}
            className={cn(
              'relative grid flex-1 grid-cols-[6rem_1fr] items-center gap-x-4 gap-y-3 @4xl:flex @4xl:flex-col @4xl:items-stretch',
              i > 0 && '@4xl:pl-9',
            )}
          >
            {i > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-8 left-8 text-lime @4xl:left-0 @4xl:bottom-0 @4xl:top-9 @4xl:flex @4xl:w-9 @4xl:items-center @4xl:justify-center"
              >
                <span className="@4xl:hidden">↓</span>
                <span className="hidden @4xl:inline">→</span>
              </span>
            )}
            <p className="text-sm text-subtle @4xl:mb-4">{title}</p>
            <ul className="flex flex-col gap-2 @4xl:flex-1 @4xl:justify-center">
              {nodes.map((node) => (
                <Node key={node.label} {...node} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <figcaption className="mt-4 text-sm leading-relaxed text-subtle">
        {caption} {hasGate && <span>Boxes marked ◆ are checkpoints. </span>}
        {note}
      </figcaption>
    </figure>
  )
}

function Node({ label, gate }: FlowNode) {
  return (
    <li
      className={cn(
        'rounded-md border px-3 py-2.5 text-sm leading-snug',
        gate ? 'border-lime text-lime' : 'border-[#3a3a40] text-foreground',
      )}
    >
      {gate && (
        <>
          <span aria-hidden="true">◆ </span>
          <span className="sr-only">Checkpoint: </span>
        </>
      )}
      {label}
    </li>
  )
}
