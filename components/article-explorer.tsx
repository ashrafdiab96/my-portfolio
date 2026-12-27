'use client'

import { useId, useState } from 'react'
import type { ArticleSummary, Category } from '@/lib/articles'
import { ArticleList } from './article-list'

function matches(article: ArticleSummary, words: string[]) {
  const text = [article.title, article.summary, article.category, ...article.tags]
    .join(' ')
    .toLowerCase()
  return words.every((word) => text.includes(word))
}

export function ArticleExplorer({ articles }: { articles: ArticleSummary[] }) {
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | null>(null)

  const available = [...new Set(articles.map((article) => article.category))].sort()
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const results = articles.filter(
    (article) => (!category || article.category === category) && matches(article, words),
  )
  const reset = () => {
    setQuery('')
    setCategory(null)
  }

  return (
    <>
      <div role="search" className="flex flex-col gap-6 pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full max-w-md">
          <label htmlFor={searchId} className="text-sm text-muted">
            Search articles
          </label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-2 h-12 w-full rounded-lg border border-subtle bg-surface px-4 text-base"
          />
        </div>
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          {[null, ...available].map((option) => (
            <button
              key={option ?? 'all'}
              type="button"
              aria-pressed={category === option}
              onClick={() => setCategory(option)}
              className="min-h-11 cursor-pointer rounded-full border border-subtle px-5 text-sm text-muted transition-colors hover:text-foreground aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:text-background"
            >
              {option ?? 'All'}
            </button>
          ))}
        </div>
      </div>

      <p role="status" className="pb-4 text-sm text-subtle">
        {results.length} {results.length === 1 ? 'article' : 'articles'}
      </p>

      {results.length > 0 ? (
        <ArticleList articles={results} headingLevel="h2" />
      ) : (
        <div className="border-y border-border py-16">
          <p className="font-display text-2xl font-semibold">No articles match your search.</p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 min-h-11 cursor-pointer text-lime underline underline-offset-8"
          >
            Clear search and filters
          </button>
        </div>
      )}
    </>
  )
}
