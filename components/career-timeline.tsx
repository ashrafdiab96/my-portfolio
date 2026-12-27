import { experience, tenure } from '@/content/experience'
import { formatPeriod } from '@/lib/format'
import { cn } from '@/lib/utils'
import { TagList } from './tag-list'

export function CareerTimeline() {
  return (
    <ol className="relative space-y-16 border-l border-border pl-6 md:pl-10">
      {experience.map((employer) => {
        const { company, context, roles, highlights, stack } = employer
        const { start, end } = tenure(employer)
        const promoted = roles.length > 1
        return (
          <li key={company}>
            <h3 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {company}
            </h3>
            <p className="mt-2 text-muted">{context}</p>
            {promoted && (
              <p className="mt-1 text-sm text-subtle">
                {roles.length} roles, {formatPeriod(start, end)}
              </p>
            )}

            <ol className="mt-6 space-y-6">
              {roles.map(({ title, start, end, highlights }, i) => (
                <li key={title} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-6 top-2 size-2.5 -translate-x-1/2 rounded-full border border-subtle md:-left-10 ${
                      end ? 'bg-background' : 'border-lime bg-lime'
                    }`}
                  />
                  <p className="text-lg font-medium leading-snug">{title}</p>
                  <p className="mt-1 text-sm text-subtle">
                    {formatPeriod(start, end)}
                    {i < roles.length - 1 && <span className="ml-3 text-lime">Promoted</span>}
                  </p>
                  {highlights && <Highlights items={highlights} className="mt-4" />}
                </li>
              ))}
            </ol>

            {promoted && <p className="mt-8 font-medium">Across my time at {company}</p>}
            <Highlights items={highlights} className={promoted ? 'mt-3' : 'mt-6'} />
            <TagList items={stack} className="mt-6" />
          </li>
        )
      })}
    </ol>
  )
}

function Highlights({ items, className }: { items: string[]; className: string }) {
  return (
    <ul
      className={cn(
        'max-w-2xl list-disc space-y-3 pl-5 leading-relaxed text-muted marker:text-subtle',
        className,
      )}
    >
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}
