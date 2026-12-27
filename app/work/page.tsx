import { CaseStudyList } from '@/components/case-study-list'
import { ExternalLink } from '@/components/external-link'
import { PageHeader } from '@/components/page-header'
import { Section } from '@/components/section'
import { TagList } from '@/components/tag-list'
import { caseStudies, projects } from '@/content/projects'
import type { Project } from '@/content/types'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  title: 'Work',
  description:
    'Case studies in AI agents, advertising automation and SaaS engineering, plus e-commerce, ERP and corporate projects by Ashraf Diab.',
  path: '/work',
})

const kinds: Project['kind'][] = [
  'E-commerce',
  'Marketplace',
  'Business systems',
  'Corporate and non-profit',
]

export default function WorkPage() {
  return (
    <>
      <PageHeader
        title="Work"
        lead="Four products in depth, followed by the e-commerce, ERP and corporate projects that came before them."
      />
      <Section id="case-studies" title="Case studies" wide>
        <CaseStudyList items={caseStudies} />
      </Section>
      {kinds.map((kind) => (
        <Section key={kind} id={kind.toLowerCase().replaceAll(' ', '-')} title={kind}>
          <ul className="space-y-10">
            {projects
              .filter((project) => project.kind === kind)
              .map((project) => (
                <li key={project.name} className="grid gap-4 md:grid-cols-[1fr_13rem] md:gap-10">
                  <div>
                    <h3 className="font-display text-2xl font-semibold tracking-tight">
                      {project.href ? (
                        <ExternalLink
                          href={project.href}
                          className="transition-colors hover:text-lime"
                        >
                          {project.name}
                        </ExternalLink>
                      ) : (
                        project.name
                      )}
                    </h3>
                    <p className="mt-2 max-w-xl leading-relaxed text-muted">
                      {project.description}
                    </p>
                  </div>
                  <TagList items={project.tags} className="content-start" />
                </li>
              ))}
          </ul>
        </Section>
      ))}
    </>
  )
}
