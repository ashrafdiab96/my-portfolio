import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink } from '@/components/external-link'
import { FlowDiagram } from '@/components/flow-diagram'
import { PageHeader } from '@/components/page-header'
import { ProjectVisual } from '@/components/project-visual'
import { SectionNav } from '@/components/section-nav'
import { container, Section } from '@/components/section'
import { TagList } from '@/components/tag-list'
import { profile } from '@/content/profile'
import { caseStudies } from '@/content/projects'
import type { TitledText } from '@/content/types'
import { absoluteUrl, JsonLd, personId } from '@/lib/json-ld'
import { pageMetadata } from '@/lib/metadata'

const DIAGRAM_NOTE = 'Conceptual diagram, simplified from the real system.'

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'role', label: 'My role' },
  { id: 'challenges', label: 'Challenges' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'deep-dive', label: 'In depth' },
  { id: 'decisions', label: 'Decisions' },
  { id: 'reliability', label: 'Reliability' },
  { id: 'results', label: 'Results' },
]

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export const generateStaticParams = () => caseStudies.map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const study = caseStudies.find((item) => item.slug === slug)
  if (!study) notFound()
  return pageMetadata({
    title: `${study.name} case study`,
    description: study.summary,
    path: `/work/${slug}`,
    image: `/work/${slug}/opengraph-image`,
  })
}

export default async function CaseStudyPage({ params }: Props) {
  const { slug } = await params
  const index = caseStudies.findIndex((item) => item.slug === slug)
  if (index === -1) notFound()
  const study = caseStudies[index]
  const next = caseStudies[(index + 1) % caseStudies.length]

  return (
    <article>
      <JsonLd
        data={{
          '@type': 'TechArticle',
          headline: `${study.name}: ${study.kind}`,
          description: study.summary,
          url: absoluteUrl(`/work/${slug}`),
          author: { '@id': personId, '@type': 'Person', name: profile.name },
        }}
      />
      <PageHeader
        title={study.name}
        lead={study.summary}
        visual={<ProjectVisual slug={study.slug} />}
      >
        <ul className="mt-12 grid gap-8 sm:grid-cols-3">
          {study.highlights.map(({ figure, label }) => (
            <li key={label}>
              <p className="font-display text-3xl font-semibold tracking-tight text-lime lg:text-4xl">
                {figure}
              </p>
              <p className="mt-2 max-w-72 text-sm leading-relaxed text-muted">{label}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-10 grid gap-6 text-sm sm:grid-cols-3">
          <Fact term="Product" detail={study.kind} />
          <Fact term="What I did" detail={study.role} />
          <Fact term="Period" detail={study.period} />
        </dl>
        {study.link && (
          <p className="mt-8">
            <ExternalLink
              href={study.link.href}
              className="inline-flex min-h-11 items-center gap-1 font-medium underline decoration-subtle underline-offset-8 hover:text-lime"
            >
              {study.link.label}
            </ExternalLink>
          </p>
        )}
      </PageHeader>

      <SectionNav label="Case study sections" items={sections} />

      <Section id="overview" title="Overview">
        <Prose paragraphs={study.overview} />
        <h3 className="mb-4 mt-10 font-display text-xl font-semibold">The problem</h3>
        <Prose paragraphs={study.problem} />
      </Section>
      <Section id="role" title="My role">
        <BulletList items={study.responsibilities} />
        <p className="mt-8 max-w-2xl border-l-2 border-lime pl-5 leading-relaxed text-muted">
          {study.scope}
        </p>
      </Section>
      <Section id="challenges" title="What made it hard">
        <TitledList items={study.challenges} />
      </Section>
      <Section id="architecture" title="How it works" wide>
        <FlowDiagram {...study.flow} note={DIAGRAM_NOTE} />
        <div className="mt-10 grid gap-6 text-lg leading-relaxed text-pretty md:grid-cols-2 md:gap-16">
          {study.approach.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </Section>
      <Section id="deep-dive" title={study.deepDive.title}>
        <Prose paragraphs={study.deepDive.body} />
        {study.deepDive.flow && (
          <div className="mt-10">
            <FlowDiagram {...study.deepDive.flow} note={DIAGRAM_NOTE} />
          </div>
        )}
        <div className="mt-10">
          <TitledList items={study.deepDive.points} />
        </div>
      </Section>
      <Section id="decisions" title="Decisions and trade-offs">
        <ul className="space-y-4">
          {study.decisions.map(({ title, choice, alternative, tradeOff }) => (
            <li key={title} className="rounded-lg border border-border p-5 md:p-6">
              <h3 className="font-display text-xl font-semibold">{title}</h3>
              <dl className="mt-4 grid gap-x-8 gap-y-4 leading-relaxed md:grid-cols-3">
                <div>
                  <dt className="text-sm text-lime">Choice</dt>
                  <dd className="mt-1">{choice}</dd>
                </div>
                <div>
                  <dt className="text-sm text-subtle">Alternative</dt>
                  <dd className="mt-1 text-muted">{alternative}</dd>
                </div>
                <div>
                  <dt className="text-sm text-subtle">Trade-off</dt>
                  <dd className="mt-1 text-muted">{tradeOff}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="reliability" title="Security, reliability and testing">
        <TitledList items={study.safeguards} />
      </Section>
      <Section id="results" title="Results">
        <BulletList items={study.results} />
        {study.availability && (
          <>
            <h3 className="mt-10 font-display text-xl font-semibold">Where each part stands</h3>
            <dl className="mt-4 max-w-2xl divide-y divide-border border-y border-border leading-relaxed">
              {study.availability.map(({ status, detail }) => (
                <div key={status} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <dt className="font-medium">{status}</dt>
                  <dd className="text-muted">{detail}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </Section>
      <Section id="stack" title="Technology">
        <TagList items={study.stack} />
      </Section>

      <nav aria-label="Case studies" className={container}>
        <div className="flex flex-col gap-6 border-t border-border py-14 sm:flex-row sm:items-end sm:justify-between">
          <p>
            <span className="text-sm text-subtle">Next case study</span>
            <Link
              href={`/work/${next.slug}`}
              className="mt-1 block font-display text-3xl font-semibold tracking-tight transition-colors hover:text-lime md:text-5xl"
            >
              {next.name} <span aria-hidden="true">→</span>
            </Link>
          </p>
          <Link
            href="/work"
            className="inline-flex min-h-11 items-center text-muted transition-colors hover:text-lime"
          >
            All work
          </Link>
        </div>
      </nav>
    </article>
  )
}

function Fact({ term, detail }: { term: string; detail: string }) {
  return (
    <div className="border-t border-border pt-4">
      <dt className="text-subtle">{term}</dt>
      <dd className="mt-1 leading-relaxed">{detail}</dd>
    </div>
  )
}

function Prose({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="max-w-2xl space-y-5 text-lg leading-relaxed text-pretty">
      {paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  )
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="max-w-2xl divide-y divide-border border-y border-border text-lg leading-relaxed">
      {items.map((item) => (
        <li key={item} className="py-4">
          {item}
        </li>
      ))}
    </ul>
  )
}

function TitledList({ items }: { items: TitledText[] }) {
  return (
    <ul className="grid gap-10 sm:grid-cols-2">
      {items.map(({ title, body }) => (
        <li key={title}>
          <h3 className="font-display text-xl font-semibold text-balance">{title}</h3>
          <p className="mt-3 leading-relaxed text-muted">{body}</p>
        </li>
      ))}
    </ul>
  )
}
