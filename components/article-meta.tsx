import type { ArticleSummary } from '@/lib/articles'
import { formatDate } from '@/lib/format'

export function ArticleMeta({ article }: { article: ArticleSummary }) {
  const { status, category, published, updated, readingMinutes } = article
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-subtle">
      {status === 'draft' && <strong className="font-medium text-lime">Draft</strong>}
      <span>{category}</span>
      <time dateTime={published}>{formatDate(published)}</time>
      {updated && (
        <span>
          Updated <time dateTime={updated}>{formatDate(updated)}</time>
        </span>
      )}
      <span>{readingMinutes} min read</span>
    </p>
  )
}
