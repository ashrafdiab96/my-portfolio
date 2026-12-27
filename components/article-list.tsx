import Link from 'next/link'
import type { ArticleSummary } from '@/lib/articles'
import { ArticleMeta } from './article-meta'

export function ArticleList({
  articles,
  headingLevel: Heading = 'h3',
}: {
  articles: ArticleSummary[]
  headingLevel?: 'h2' | 'h3'
}) {
  return (
    <ul className="border-b border-border">
      {articles.map((article) => (
        <li key={article.slug} className="group relative border-t border-border py-8">
          <ArticleMeta article={article} />
          <Heading className="mt-3 font-display text-2xl font-semibold leading-tight tracking-tight text-balance md:text-3xl">
            <Link
              href={`/writing/${article.slug}`}
              className="transition-colors after:absolute after:inset-0 group-hover:text-lime"
            >
              {article.title}
            </Link>
          </Heading>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted text-pretty">{article.summary}</p>
        </li>
      ))}
    </ul>
  )
}
