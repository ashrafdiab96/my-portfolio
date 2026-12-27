import type { Metadata } from 'next'
import { ActionLink } from '@/components/action-link'
import { PageHeader } from '@/components/page-header'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page does not exist.',
}

export default function NotFound() {
  return (
    <PageHeader
      title="Page not found"
      lead="This address does not match anything here. It may have moved, or the link may have a typo."
    >
      <div className="mt-10 flex flex-wrap gap-3">
        <ActionLink href="/work">See my work</ActionLink>
        <ActionLink href="/" variant="secondary">
          Go to the homepage
        </ActionLink>
      </div>
    </PageHeader>
  )
}
