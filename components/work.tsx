
type Project = {
  index: string
  name: string
  description: string
  tags: string[]
  /** Omitted when the site is no longer online. */
  href?: string
}

const projects: Project[] = [
  {
    index: '01',
    name: 'Minvo',
    description:
      'AI platform that turns long-form video into short clips and images, on a TypeScript NestJS backend with end-to-end type-safe tRPC contracts.',
    tags: ['NestJS', 'tRPC', 'Drizzle ORM'],
    href: 'https://www.minvo.pro/',
  },
  {
    index: '02',
    name: 'Storytime',
    description:
      'Content marketing studio for founders and consultants, turning a single photo into LinkedIn posts, videos, and images.',
    tags: ['Next.js', 'React', 'TypeScript'],
    href: 'https://www.storytime.you/',
  },
  {
    index: '03',
    name: 'Lapoire',
    description:
      'E-commerce platform for a dessert and pastry brand. Browse, customize, and order online.',
    tags: ['Next.js', 'TypeScript', 'GraphQL'],
    href: 'https://lapoire.online/',
  },
  {
    index: '04',
    name: 'Etoile',
    description:
      'E-commerce store for an Egyptian patisserie brand, selling oriental and western sweets, gateaux, and kunafa.',
    tags: ['Next.js', 'TypeScript', 'REST APIs'],
    href: 'https://etoileeg.online/',
  },
  {
    index: '05',
    name: 'Concrete',
    description:
      'E-commerce storefront for a premium fashion label, built for a fast and fluid browsing experience.',
    tags: ['Next.js', 'TypeScript', 'Redux Toolkit'],
    href: 'https://concrete.store/',
  },
  {
    index: '06',
    name: 'Imtenan',
    description:
      'Official e-commerce site for a natural health brand: supplements, organic foods, and wellness products.',
    tags: ['React', 'Next.js'],
    href: 'https://www.imtenan.com/',
  },
  {
    index: '07',
    name: 'Almorshedy',
    description:
      'Multi-category e-commerce store with search, filtering, and full checkout.',
    tags: ['Next.js', 'TypeScript', 'Redux Toolkit'],
    href: 'https://almorshedymarts.net/',
  },
  {
    index: '08',
    name: 'Poultry Finder',
    description:
      'Two-sided online marketplace connecting poultry buyers and sellers.',
    tags: ['Next.js', 'TypeScript', 'REST APIs'],
    href: 'https://www.poultryfinder.com/',
  },
  {
    index: '09',
    name: 'Pico Agriculture',
    description:
      'Corporate site for an agricultural technology company, showcasing farming solutions and sustainable practices.',
    tags: ['React', 'Next.js'],
    href: 'https://picoagriculture.com/',
  },
  {
    index: '10',
    name: 'F&D Engineering',
    description:
      'Corporate site for an engineering and construction firm, presenting services and completed projects.',
    tags: ['React', 'Next.js'],
      },
  {
    index: '11',
    name: 'Mishkat Nour',
    description:
      'Bilingual website for a cultural and educational foundation supporting creative and social initiatives.',
    tags: ['React', 'Next.js'],
    href: 'https://www.mishkatnour.org/ar',
  },
]

export function Work() {
  return (
    <section className="py-24 md:py-32" aria-labelledby="work-heading">
      <h2
        id="work-heading"
        className="px-6 text-xs uppercase tracking-[0.25em] text-subtle md:px-10"
      >
        Selected Work
      </h2>

      <ul className="mt-12 border-t border-border">
        {projects.map((project) => (
          <li
            key={project.index}
            className="flex flex-col gap-6 border-b border-border px-6 py-10 md:flex-row md:items-center md:gap-10 md:px-10 md:py-14"
          >
            <span
              aria-hidden="true"
              className="font-display text-4xl font-semibold leading-none text-subtle md:w-28 md:shrink-0 md:text-6xl"
            >
              {project.index}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-3xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
                {project.href ? (
                  <a
                    href={project.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-lime"
                  >
                    {project.name}
                    <span aria-hidden="true"> ↗</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  project.name
                )}
              </h3>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-subtle">
                {project.description}
              </p>
            </div>
            <ul className="flex flex-wrap gap-2 md:w-40 md:shrink-0">
              {project.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full border border-border px-3 py-1 text-xs text-muted"
                >
                  {tag}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
