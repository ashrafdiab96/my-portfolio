import { ArticleExplorer } from '@/components/article-explorer'
import { PageHeader } from '@/components/page-header'
import { container } from '@/components/section'
import { cn } from '@/lib/utils'
import { getArticleSummaries } from '@/lib/articles'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  title: 'Writing',
  description:
    'Technical articles by Ashraf Diab on AI agents, MCP servers, SaaS architecture and production engineering.',
  path: '/writing',
})

export default function WritingPage() {
  const articles = getArticleSummaries()

  return (
    <>
      <PageHeader
        title="Writing"
        lead="Notes on building AI agents, MCP servers and SaaS systems, with the trade-offs left in."
      />
      <div className={cn(container, 'pb-24')}>
        {articles.length > 0 ? (
          <>
            <p className="max-w-2xl pb-8 text-sm text-subtle">
              Articles are ordered by editorial date, their place in the timeline. Each article also
              shows the day it was published.
            </p>
            <ArticleExplorer articles={articles} />
          </>
        ) : (
          <p className="border-y border-border py-16 font-display text-2xl font-semibold text-balance">
            The first articles are in technical review and will be published here.
          </p>
        )}
      </div>
    </>
  )
}
