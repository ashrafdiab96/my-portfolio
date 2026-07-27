import { Reveal } from '@/components/reveal'

const groups = [
  {
    label: 'Frontend',
    items: [
      'React.js',
      'Next.js',
      'TypeScript',
      'JavaScript (ES6+)',
      'HTML5',
      'CSS3',
      'SASS',
      'Tailwind CSS',
    ],
  },
  {
    label: 'Backend',
    items: ['Node.js', 'NestJS', 'Express.js', 'PHP', 'Laravel'],
  },
  {
    label: 'Databases',
    items: ['PostgreSQL', 'MySQL', 'MongoDB'],
  },
  {
    label: 'ORMs',
    items: ['Prisma', 'Drizzle ORM', 'Mongoose'],
  },
  {
    label: 'Architecture',
    items: [
      'REST APIs',
      'GraphQL',
      'tRPC',
      'Microservices',
      'Monorepos (Turborepo)',
      'OpenTelemetry',
    ],
  },
  {
    label: 'Testing',
    items: ['Vitest', 'Jest', 'Integration Testing'],
  },
  {
    label: 'DevOps',
    items: ['Docker', 'Kubernetes', 'CI/CD', 'GitHub Actions', 'GCP', 'Vercel'],
  },
  {
    label: 'Observability & Automation',
    items: ['PostHog', 'Axiom', 'Trigger.dev'],
  },
]

export function Stack() {
  return (
    <section
      id="stack"
      aria-labelledby="stack-heading"
      className="w-full px-6 py-24 md:px-10 md:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2
            id="stack-heading"
            className="text-xs uppercase tracking-[0.25em] text-foreground/50"
          >
            Stack
          </h2>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {groups.map((group, i) => (
            <Reveal
              key={group.label}
              /* stagger within each row of 4, not across the whole grid */
              delay={(i % 4) * 0.08}
              className="border-t border-border pt-6"
            >
              <h3 className="font-display text-sm uppercase tracking-[0.18em] text-[var(--color-accent-lime)]">
                {group.label}
              </h3>
              <ul className="mt-5 flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-border px-3 py-1 text-xs text-foreground/60"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
