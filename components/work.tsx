'use client'

import { useEffect, useRef, useState } from 'react'
import { Reveal } from '@/components/reveal'

type Project = {
  index: string
  name: string
  description: string
  tags: string[]
  href: string
  image: string
}

const projects: Project[] = [
  {
    index: '01',
    name: 'Minvo',
    description:
      'AI platform that turns long-form video into short clips and images, on a TypeScript NestJS backend with end-to-end type-safe tRPC contracts.',
    tags: ['NestJS', 'tRPC', 'Drizzle ORM'],
    href: 'https://www.minvo.pro/',
    image: '/work/minvo.png',
  },
  {
    index: '02',
    name: 'Storytime',
    description:
      'Content marketing studio for founders and consultants, turning a single photo into LinkedIn posts, videos, and images.',
    tags: ['Next.js', 'React', 'TypeScript'],
    href: 'https://www.storytime.you/',
    image: '/work/storytime.png',
  },
  {
    index: '03',
    name: 'Lapoire',
    description:
      'E-commerce platform for a dessert and pastry brand. Browse, customize, and order online.',
    tags: ['Next.js', 'TypeScript', 'GraphQL'],
    href: 'https://lapoire.online/',
    image: '/work/lapoire.png',
  },
  {
    index: '04',
    name: 'Etoile',
    description:
      'E-commerce store for an Egyptian patisserie brand, selling oriental and western sweets, gateaux, and kunafa.',
    tags: ['Next.js', 'TypeScript', 'REST APIs'],
    href: 'https://etoileeg.online/',
    image: '/work/etoile.png',
  },
  {
    index: '05',
    name: 'Concrete',
    description:
      'E-commerce storefront for a premium fashion label, built for a fast and fluid browsing experience.',
    tags: ['Next.js', 'TypeScript', 'Redux Toolkit'],
    href: 'https://concrete.store/',
    image: '/work/concrete.png',
  },
  {
    index: '06',
    name: 'Imtenan',
    description:
      'Official e-commerce site for a natural health brand: supplements, organic foods, and wellness products.',
    tags: ['React', 'Next.js'],
    href: 'https://www.imtenan.com/',
    image: '/work/imtenan.png',
  },
  {
    index: '07',
    name: 'Almorshedy',
    description:
      'Multi-category e-commerce store with search, filtering, and full checkout.',
    tags: ['Next.js', 'TypeScript', 'Redux Toolkit'],
    href: 'https://almorshedymarts.net/',
    image: '/work/almorshedy.png',
  },
  {
    index: '08',
    name: 'Poultry Finder',
    description:
      'Two-sided online marketplace connecting poultry buyers and sellers.',
    tags: ['Next.js', 'TypeScript', 'REST APIs'],
    href: 'https://www.poultryfinder.com/',
    image: '/work/poultryfinder.png',
  },
  {
    index: '09',
    name: 'Pico Agriculture',
    description:
      'Corporate site for an agricultural technology company, showcasing farming solutions and sustainable practices.',
    tags: ['React', 'Next.js'],
    href: 'https://picoagriculture.com/',
    image: '/work/pico.png',
  },
  {
    index: '10',
    name: 'F&D Engineering',
    description:
      'Corporate site for an engineering and construction firm, presenting services and completed projects.',
    tags: ['React', 'Next.js'],
    href: 'https://www.fd-eng.net/',
    image: '/work/fd-eng.png',
  },
  {
    index: '11',
    name: 'Mishkat Nour',
    description:
      'Bilingual website for a cultural and educational foundation supporting creative and social initiatives.',
    tags: ['React', 'Next.js'],
    href: 'https://www.mishkatnour.org/ar',
    image: '/work/mishkatnour.png',
  },
]

export function Work() {
  const [hovered, setHovered] = useState<number | null>(null)
  const [last, setLast] = useState(0)
  // Screenshots live in public/work/. Any that aren't there yet fall back to a
  // styled panel instead of a broken-image frame.
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const previewRef = useRef<HTMLDivElement>(null)
  const target = useRef({ x: 0, y: 0 })
  const pos = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    let raf = 0
    const tick = () => {
      const lag = reduce ? 1 : 0.12
      pos.current.x += (target.current.x - pos.current.x) * lag
      pos.current.y += (target.current.y - pos.current.y) * lag
      if (previewRef.current) {
        previewRef.current.style.transform = `translate3d(${pos.current.x}px, ${pos.current.y}px, 0) translate(-50%, -50%)`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const handleMove = (e: React.MouseEvent) => {
    target.current.x = e.clientX
    target.current.y = e.clientY
  }

  const active = hovered !== null
  const preview = projects[last]

  return (
    <section className="py-24 md:py-32" aria-labelledby="work-heading">
      <div className="px-6 md:px-10">
        <Reveal>
          <h2
            id="work-heading"
            className="text-xs uppercase tracking-[0.25em] text-foreground/45"
          >
            Selected Work
          </h2>
        </Reveal>
      </div>

      <ul
        className="mt-12 border-t border-border"
        onMouseMove={handleMove}
        onMouseLeave={() => setHovered(null)}
      >
        {projects.map((project, i) => {
          const isHovered = hovered === i
          const dimmed = active && !isHovered
          return (
            <li
              key={project.index}
              className="relative border-b border-border transition-opacity duration-500 ease-out"
              style={{ opacity: dimmed ? 0.3 : 1 }}
              onMouseEnter={() => {
                setHovered(i)
                setLast(i)
              }}
            >
              {/* accent divider sweep */}
              <span
                aria-hidden="true"
                className="work-sweep absolute bottom-[-1px] left-0 h-px w-full bg-[var(--accent-lime)]"
              />
              <a
                href={project.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group block px-6 py-10 focus:outline-none focus-visible:bg-foreground/[0.03] md:px-10 md:py-14"
              >
                <div className="flex flex-col gap-6 transition-transform duration-500 ease-out group-hover:translate-x-3 md:flex-row md:items-center md:gap-10 md:group-hover:translate-x-6">
                  {/* Index */}
                  <span
                    aria-hidden="true"
                    className="font-display text-4xl font-semibold leading-none text-transparent transition-colors duration-500 ease-out [-webkit-text-stroke:1px_rgba(245,245,240,0.28)] group-hover:[-webkit-text-stroke:1px_var(--accent-lime)] md:w-28 md:shrink-0 md:text-6xl"
                  >
                    {project.index}
                  </span>

                  {/* Name + description */}
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-3xl font-semibold leading-[1.05] tracking-tight text-balance text-foreground/70 transition-colors duration-500 ease-out group-hover:text-foreground md:text-5xl">
                      {project.name}
                    </h3>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/50 text-pretty">
                      {project.description}
                    </p>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2 md:w-40 md:shrink-0">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-border px-3 py-1 text-xs text-foreground/60"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Live */}
                  <div className="flex items-center gap-1.5 text-sm uppercase tracking-widest text-foreground/70 md:w-20 md:shrink-0 md:justify-end">
                    <span>Live</span>
                    <svg
                      aria-hidden="true"
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      fill="none"
                      className="text-[color:var(--accent-lime)] transition-transform duration-500 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    >
                      <path
                        d="M3 11L11 3M11 3H4.5M11 3V9.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="sr-only">
                      {`Visit ${project.name} (opens in a new tab)`}
                    </span>
                  </div>
                </div>
              </a>
            </li>
          )
        })}
      </ul>

      {/* Cursor-following image preview */}
      <div
        ref={previewRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-40 hidden w-[22rem] md:block"
        style={{ willChange: 'transform' }}
      >
        <div
          className="overflow-hidden rounded-lg border border-border bg-card shadow-2xl transition-[opacity,transform] duration-500 ease-out"
          style={{
            opacity: active ? 1 : 0,
            transform: active
              ? 'scale(1) rotate(2deg)'
              : 'scale(0.95) rotate(2deg)',
          }}
        >
          <div className="relative aspect-[16/10] w-full">
            {failed[preview.image] ? (
              <div
                aria-hidden="true"
                className="flex h-full w-full items-center justify-center"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, color-mix(in oklab, var(--accent-lime) 14%, transparent), transparent 70%)',
                }}
              >
                <span className="font-display text-7xl font-semibold leading-none text-foreground/10">
                  {preview.index}
                </span>
              </div>
            ) : (
              <img
                src={preview.image}
                alt=""
                className="h-full w-full object-cover"
                onError={() =>
                  setFailed((prev) => ({ ...prev, [preview.image]: true }))
                }
              />
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-8">
              <span className="font-display text-lg font-semibold text-[#f5f5f0]">
                {preview.name}
              </span>
              <span className="text-xs uppercase tracking-widest text-[#f5f5f0]/70">
                {preview.index}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
