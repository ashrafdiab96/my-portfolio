import type { ArticleSummary } from '@/lib/articles'
import { formatDate } from '@/lib/format'

/** `showPublished` adds the day the article really went public. */
export function ArticleMeta({
  article,
  showPublished = false,
}: {
  article: ArticleSummary
  showPublished?: boolean
}) {
  const { visibility, category, editorial, published, updated, readingMinutes } = article
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-subtle">
      {visibility !== 'public' && (
        <strong className="font-medium capitalize text-lime">{visibility}</strong>
      )}
      <span>{category}</span>
      <span>
        Editorial date <time dateTime={editorial}>{formatDate(editorial)}</time>
      </span>
      {showPublished && (
        <span>
          Published <time dateTime={published}>{formatDate(published)}</time>
        </span>
      )}
      {updated && (
        <span>
          Updated <time dateTime={updated}>{formatDate(updated)}</time>
        </span>
      )}
      <span>{readingMinutes} min read</span>
    </p>
  )
}
