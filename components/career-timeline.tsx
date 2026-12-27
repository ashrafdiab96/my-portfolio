import { experience } from '@/content/experience'
import { formatPeriod } from '@/lib/format'
import { TagList } from './tag-list'

export function CareerTimeline() {
  return (
    <ol className="relative space-y-16 border-l border-border pl-6 md:pl-10">
      {experience.map(({ company, context, roles, highlights, stack }) => (
        <li key={company}>
          <h3 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            {company}
          </h3>
          <p className="mt-2 text-muted">{context}</p>

          <ol className="mt-6 space-y-4">
            {roles.map(({ title, start, end }) => (
              <li key={title} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-6 top-2 size-2.5 -translate-x-1/2 rounded-full border border-subtle md:-left-10 ${
                    end ? 'bg-background' : 'border-lime bg-lime'
                  }`}
                />
                <p className="text-lg font-medium leading-snug">{title}</p>
                <p className="mt-1 text-sm text-subtle">{formatPeriod(start, end)}</p>
              </li>
            ))}
          </ol>

          <ul className="mt-6 max-w-2xl list-disc space-y-3 pl-5 leading-relaxed text-muted marker:text-subtle">
            {highlights.map((highlight) => (
              <li key={highlight}>{highlight}</li>
            ))}
          </ul>
          <TagList items={stack} className="mt-6" />
        </li>
      ))}
    </ol>
  )
}
