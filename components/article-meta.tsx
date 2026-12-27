import type { ArticleSummary } from '@/lib/articles'
import { formatDate } from '@/lib/format'

export function ArticleMeta({ article }: { article: ArticleSummary }) {
  const { visibility, category, published, updated, readingMinutes } = article
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-subtle">
      {visibility !== 'public' && (
        <strong className="font-medium capitalize text-lime">{visibility}</strong>
      )}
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
