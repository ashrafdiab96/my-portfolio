import { ActionLink } from '@/components/action-link'
import { CareerTimeline } from '@/components/career-timeline'
import { CvLink } from '@/components/cv-link'
import { PageHeader } from '@/components/page-header'
import { Section } from '@/components/section'
import { TagList } from '@/components/tag-list'
import { education, journey } from '@/content/experience'
import { profile } from '@/content/profile'
import { learning, skillGroups } from '@/content/skills'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  title: 'About',
  description: `Career, skills and education of ${profile.name}, ${profile.title} based in Cairo and working with international teams.`,
  path: '/about',
})

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="Full stack first, then AI inside it"
        lead="I trained as an electrical engineer, moved into software, and now build SaaS products and the AI features and agent workflows inside them."
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-2">
          <ActionLink href="/contact">Contact me</ActionLink>
          <CvLink />
        </div>
      </PageHeader>

      <Section id="journey" title="How I got here">
        <ol className="divide-y divide-border border-y border-border">
          {journey.map(({ period, title, body }) => (
            <li key={title} className="grid gap-2 py-6 sm:grid-cols-[9rem_1fr] sm:gap-8">
              <p className="text-subtle sm:pt-0.5">{period}</p>
              <div>
                <h3 className="font-display text-xl font-semibold">{title}</h3>
                <p className="mt-2 max-w-xl leading-relaxed text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="approach" title="How I work">
        <div className="max-w-2xl space-y-5 text-lg leading-relaxed">
          <p>
            I take features from the first technical decision to production: schema and API design,
            type-safe contracts, the interface, tests against a real database, and the tracing that
            shows how it behaves once people use it.
          </p>
          <p>
            I treat AI the same way. A model can propose; the system around it validates, asks a
            person when it matters, and records what happened. That is the difference between a demo
            and a feature someone can rely on.
          </p>
          <p>
            I work remotely from {profile.location}, for a US-based company with customers in the
            United States, Canada and Europe. {profile.availability}.
          </p>
        </div>
      </Section>

      <Section id="experience" title="Experience">
        <CareerTimeline />
      </Section>

      <Section id="skills" title="Skills used in production">
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
          {skillGroups.map(({ label, items }) => (
            <li key={label}>
              <h3 className="font-display text-lg font-semibold">{label}</h3>
              <TagList items={items} className="mt-4" />
            </li>
          ))}
        </ul>
      </Section>

      <Section id="learning" title="Currently learning">
        <p className="max-w-2xl text-lg leading-relaxed">
          I am studying these now. I list them separately because I have not yet used them in
          production, or not enough to claim them.
        </p>
        <TagList items={learning.items} className="mt-6" />
      </Section>

      <Section id="education" title="Education">
        <ul className="divide-y divide-border border-y border-border">
          {[
            { title: learning.programme, place: 'Professional development', period: 'In progress' },
            ...education,
          ].map(({ title, place, period }) => (
            <li key={title} className="flex flex-col gap-1 py-5 sm:flex-row sm:justify-between sm:gap-8">
              <div>
                <h3 className="font-medium">{title}</h3>
                <p className="mt-1 text-muted">{place}</p>
              </div>
              <p className="shrink-0 text-subtle">{period}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-muted">Languages: {profile.languages}.</p>
      </Section>
    </>
  )
}
