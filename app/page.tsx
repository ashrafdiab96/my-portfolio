import Link from 'next/link'
import { ActionLink } from '@/components/action-link'
import { ArticleList } from '@/components/article-list'
import { CaseStudyList } from '@/components/case-study-list'
import { CvLink } from '@/components/cv-link'
import { Marquee } from '@/components/marquee'
import { Reveal } from '@/components/reveal'
import { container, Section } from '@/components/section'
import { experience, tenure } from '@/content/experience'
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

      <section id="proof" aria-labelledby="proof-heading" className={cn(container, 'py-10 md:py-20')}>
        <h2 id="proof-heading" className="sr-only">
          Selected results
        </h2>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-5 lg:gap-x-8">
          {achievements.map(({ figure, label }) => (
            <li key={figure} className="last:col-span-2 lg:last:col-span-1">
              <p className="font-display text-5xl font-semibold leading-none tracking-[-0.03em] md:text-6xl">
                {figure}
              </p>
              <p className="mt-3 max-w-60 text-sm leading-relaxed text-muted">{label}</p>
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
          {experience.map((employer) => {
            const { start, end } = tenure(employer)
            return (
              <li key={employer.company} className="grid gap-4 py-6 md:grid-cols-[14rem_1fr] md:gap-8">
                <div>
                  <h3 className="font-display text-xl font-semibold">{employer.company}</h3>
                  {employer.roles.length > 1 && (
                    <p className="mt-1 text-sm text-subtle">{formatPeriod(start, end)}</p>
                  )}
                </div>
                <ol className="space-y-4">
                  {employer.roles.map((role, i) => (
                    <li key={role.title}>
                      <p className="leading-relaxed">{role.title}</p>
                      <p className="mt-1 text-sm text-subtle">
                        {formatPeriod(role.start, role.end)}
                        {i < employer.roles.length - 1 && (
                          <span className="ml-3 text-lime">Promoted</span>
                        )}
                      </p>
                    </li>
                  ))}
                </ol>
              </li>
            )
          })}
        </ol>
      </Section>

      <section
        id="contact"
        aria-labelledby="contact-heading"
        className={cn(container, 'pb-20 pt-16 md:pb-32 md:pt-28')}
      >
        <Reveal>
          <h2
            id="contact-heading"
            className="font-display text-[clamp(3rem,9vw,8rem)] font-semibold leading-[0.88] tracking-[-0.035em]"
          >
            Let’s build something.
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <ActionLink href="/contact">Contact me</ActionLink>
            <p className="text-muted">{profile.availability}</p>
          </div>
        </Reveal>
      </section>
    </>
  )
}

function Hero() {
  const [first, last] = profile.name.split(' ')
  const [discipline, specialism] = profile.title.split(' & ')
  return (
    <section
      id="hero"
      className="relative flex flex-col overflow-hidden md:min-h-[min(calc(100svh-4.5rem),54rem)]"
    >
      <div className="grain-overlay" aria-hidden="true" />
      <div
        className={cn(
          container,
          'relative flex flex-1 flex-col justify-between gap-8 pb-10 pt-10 md:gap-12 md:pb-14 md:pt-14',
        )}
      >
        <h1 className="font-display font-semibold">
          <span className="block text-[clamp(3.25rem,15vw,min(13rem,23svh))] uppercase leading-[0.84] tracking-[-0.035em]">
            <span className="reveal-line">
              <span>{first}</span>
            </span>{' '}
            <span className="reveal-line">
              <span style={{ animationDelay: '0.1s' }}>{last}</span>
            </span>
          </span>{' '}
          <span className="settle mt-6 block text-[clamp(1.625rem,4.4vw,3.75rem)] leading-[1.05] tracking-[-0.025em] md:mt-8">
            <span className="block">{discipline}</span>{' '}
            <span className="block text-lime">
              <span className="text-foreground">&amp;</span> {specialism}
            </span>
          </span>
        </h1>
        <div className="settle grid gap-6 lg:grid-cols-[7fr_5fr] lg:items-end lg:gap-16">
          <p className="max-w-2xl leading-relaxed text-muted text-pretty md:text-xl md:leading-relaxed">
            {profile.intro}
          </p>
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
