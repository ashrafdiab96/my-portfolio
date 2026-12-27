import { ActionLink } from '@/components/action-link'
import { CopyButton } from '@/components/copy-button'
import { CvLink } from '@/components/cv-link'
import { ExternalLink } from '@/components/external-link'
import { PageHeader } from '@/components/page-header'
import { Section } from '@/components/section'
import { profile } from '@/content/profile'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  title: 'Contact',
  description: `Contact ${profile.name} about senior full stack and applied AI engineering roles. Open to international remote work and relocation.`,
  path: '/contact',
})

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Let’s build something."
        lead="Hiring for a senior full stack or applied AI role, or working on something involving agents, MCP or a difficult migration? Send me an email."
      />

      <Section id="email" title="Email">
        <a
          href={`mailto:${profile.email}`}
          className="font-display text-[clamp(1.25rem,3.6vw,2.75rem)] font-semibold tracking-tight underline decoration-lime decoration-2 underline-offset-8 transition-colors wrap-anywhere hover:text-lime"
        >
          {profile.email}
        </a>
        <p className="mt-8 flex flex-wrap gap-3">
          <ActionLink href={`mailto:${profile.email}`}>Write an email</ActionLink>
          <CopyButton
            text={profile.email}
            label="Copy email address"
            className="min-h-12 rounded-full border border-subtle px-6 text-sm"
          />
        </p>
      </Section>

      <Section id="availability" title="Availability">
        <dl className="divide-y divide-border border-y border-border text-lg leading-relaxed">
          {[
            { term: 'Looking for', detail: 'Senior full stack and applied AI engineering roles' },
            { term: 'Remote', detail: 'Yes, internationally. I already work remotely with a US-based team' },
            { term: 'Relocation', detail: 'Open to it' },
            { term: 'Based in', detail: `${profile.location} (${profile.timeZone})` },
            { term: 'Languages', detail: profile.languages },
          ].map(({ term, detail }) => (
            <div key={term} className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-8">
              <dt className="text-subtle">{term}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <CvLink className="mt-6" />
      </Section>

      <Section id="profiles" title="Profiles">
        <ul className="divide-y divide-border border-y border-border">
          {profile.socials.map(({ label, href }) => (
            <li key={label}>
              <ExternalLink
                href={href}
                className="flex min-h-16 items-center justify-between font-display text-2xl font-semibold tracking-tight transition-colors hover:text-lime"
              >
                {label}
              </ExternalLink>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}
