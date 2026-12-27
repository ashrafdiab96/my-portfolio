import Link from 'next/link'
import { ActionLink } from '@/components/action-link'
import { ArticleList } from '@/components/article-list'
import { CaseStudyList } from '@/components/case-study-list'
import { CvLink } from '@/components/cv-link'
import { Marquee } from '@/components/marquee'
import { Reveal } from '@/components/reveal'
import { container, Section } from '@/components/section'
import { experience } from '@/content/experience'
import { achievements, capabilities, profile } from '@/content/profile'
import { caseStudies } from '@/content/projects'
import { getArticleSummaries } from '@/lib/articles'
import { formatPeriod } from '@/lib/format'
import { absoluteUrl, JsonLd, personId } from '@/lib/json-ld'
import { pageMetadata } from '@/lib/metadata'
import { cn } from '@/lib/utils'

export const metadata = {
  ...pageMetadata({
    title: `${profile.name} | ${profile.title}`,
    description: profile.description,
    path: '/',
  }),
  title: { absolute: `${profile.name} | ${profile.title}` },
}

const LATEST_ARTICLES = 3

export default function HomePage() {
  const articles = getArticleSummaries().slice(0, LATEST_ARTICLES)

  return (
    <>
      <JsonLd
        data={{
          '@graph': [
            {
              '@type': 'Person',
              '@id': personId,
              name: profile.name,
              jobTitle: profile.title,
              description: profile.description,
              url: absoluteUrl('/'),
              sameAs: profile.socials.map(({ href }) => href),
            },
            { '@type': 'WebSite', name: profile.name, url: absoluteUrl('/') },
          ],
        }}
      />
      <Hero />
      <Marquee />

      <section id="proof" aria-labelledby="proof-heading" className={cn(container, 'py-16 md:py-24')}>
        <h2 id="proof-heading" className="sr-only">
          Selected results
        </h2>
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-x-8">
          {achievements.map(({ figure, label }) => (
            <li key={figure}>
              <p className="font-display text-6xl font-semibold leading-none tracking-[-0.03em] md:text-7xl">
                {figure}
              </p>
              <p className="mt-4 max-w-60 text-sm leading-relaxed text-muted">{label}</p>
            </li>
          ))}
        </ul>
      </section>

      <Section
        id="work"
        title="Featured work"
        wide
        aside={<MoreLink href="/work">All projects</MoreLink>}
      >
        <CaseStudyList items={caseStudies} />
      </Section>

      <Section id="stack" title="What I do" aside={<MoreLink href="/about#skills">All skills</MoreLink>}>
        <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {capabilities.map(({ title, body }) => (
            <li key={title}>
              <h3 className="font-display text-xl font-semibold">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </Section>

      {articles.length > 0 && (
        <Section
          id="writing"
          title="Recent writing"
          aside={<MoreLink href="/writing">All articles</MoreLink>}
        >
          <ArticleList articles={articles} />
        </Section>
      )}

      <Section id="about" title="Career" aside={<MoreLink href="/about">Full experience</MoreLink>}>
        <ol className="divide-y divide-border border-y border-border">
          {experience.map(({ company, roles }) => (
            <li key={company} className="grid gap-1 py-6 md:grid-cols-[14rem_1fr] md:gap-8">
              <h3 className="font-display text-xl font-semibold">{company}</h3>
              <div>
                <p className="leading-relaxed">{roles[0].title}</p>
                <p className="mt-1 text-sm text-subtle">
                  {formatPeriod(roles[roles.length - 1].start, roles[0].end)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <section
        id="contact"
        aria-labelledby="contact-heading"
        className={cn(container, 'pb-24 pt-20 md:pb-36 md:pt-32')}
      >
        <Reveal>
          <h2
            id="contact-heading"
            className="font-display text-[clamp(3rem,11vw,10rem)] font-semibold leading-[0.88] tracking-[-0.035em]"
          >
            Let’s build something.
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <ActionLink href="/contact">Get in touch</ActionLink>
            <p className="text-muted">{profile.availability}</p>
          </div>
        </Reveal>
      </section>
    </>
  )
}

function Hero() {
  const [first, last] = profile.name.split(' ')
  return (
    <section
      id="hero"
      className="relative flex min-h-[calc(100svh-4.5rem)] flex-col justify-end overflow-hidden"
    >
      <div className="grain-overlay" aria-hidden="true" />
      <div className={cn(container, 'relative flex flex-1 flex-col justify-between gap-12 pb-10 pt-12 md:pb-14')}>
        <h1 className="font-display text-[clamp(4.25rem,19.5vw,min(17rem,31svh))] font-semibold uppercase leading-[0.82] tracking-[-0.035em]">
          <span className="reveal-line">
            <span>{first}</span>
          </span>{' '}
          <span className="reveal-line">
            <span style={{ animationDelay: '0.1s' }}>{last}</span>
          </span>
        </h1>
        <div className="settle grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <p className="font-display text-2xl font-semibold leading-tight tracking-tight text-balance md:text-4xl">
              {profile.title}
            </p>
            <p className="mt-4 max-w-xl leading-relaxed text-muted text-pretty md:text-lg">
              {profile.intro}
            </p>
          </div>
          <div className="lg:justify-self-end">
            <div className="flex flex-wrap items-center gap-3">
              <ActionLink href="/work">See my work</ActionLink>
              <ActionLink href="/contact" variant="secondary">
                Contact me
              </ActionLink>
            </div>
            <CvLink className="mt-2" />
          </div>
        </div>
      </div>
    </section>
  )
}

function MoreLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-sm text-muted transition-colors hover:text-lime"
    >
      {children} <span aria-hidden="true">&nbsp;→</span>
    </Link>
  )
}
