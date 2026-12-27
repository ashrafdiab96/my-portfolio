import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArticleBody } from '@/components/article-body'
import { ArticleList } from '@/components/article-list'
import { ArticleMeta } from '@/components/article-meta'
import { CopyButton } from '@/components/copy-button'
import { ExternalLink } from '@/components/external-link'
import { container, Section } from '@/components/section'
import { TagList } from '@/components/tag-list'
import { profile } from '@/content/profile'
import { getArticles, getRelated } from '@/lib/articles'
import type { Heading } from '@/lib/headings'
import { absoluteUrl, JsonLd, personId } from '@/lib/json-ld'
import { pageMetadata } from '@/lib/metadata'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export const generateStaticParams = () => getArticles().map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = getArticles().find((item) => item.slug === slug)
  if (!article) notFound()
  return {
    ...pageMetadata({
      title: article.title,
      description: article.summary,
      path: `/writing/${slug}`,
      image: `/writing/${slug}/opengraph-image`,
      article: {
        publishedTime: article.published,
        modifiedTime: article.updated,
        tags: article.tags,
      },
    }),
    ...(article.visibility !== 'public' && { robots: { index: false, follow: false } }),
  }
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params
  const articles = getArticles()
  const index = articles.findIndex((item) => item.slug === slug)
  if (index === -1) notFound()
  const article = articles[index]
  const related = getRelated(article)
  const url = absoluteUrl(`/writing/${slug}`)

  return (
    <article>
      <JsonLd
        data={{
          '@type': 'BlogPosting',
          headline: article.title,
          description: article.summary,
          datePublished: article.published,
          dateModified: article.updated ?? article.published,
          keywords: article.tags.join(', '),
          url,
          mainEntityOfPage: url,
          image: `${url}/opengraph-image`,
          author: { '@id': personId, '@type': 'Person', name: profile.name },
        }}
      />
      <header className={cn(container, 'pb-12 pt-14 md:pb-16 md:pt-24')}>
        <ArticleMeta article={article} showPublished />
        <h1 className="mt-5 max-w-5xl font-display text-[clamp(2.25rem,5.5vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.025em] text-balance">
          {article.title}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted text-pretty md:text-xl">
          {article.summary}
        </p>
        <p className="mt-8 text-sm">
          By{' '}
          <Link href="/about" className="underline decoration-subtle underline-offset-4 hover:text-lime">
            {profile.name}
          </Link>
          <span className="text-subtle">, {profile.title}</span>
        </p>
      </header>

      <div
        className={cn(
          container,
          'grid gap-10 pb-16 lg:grid-cols-[minmax(0,44rem)_minmax(0,1fr)] lg:gap-20',
        )}
      >
        <TableOfContents headings={article.headings} />
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <ArticleBody body={article.body} />
          <TagList items={article.tags} className="mt-14" />
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-6 text-sm">
            <span className="text-subtle">Share</span>
            <ExternalLink
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
              className="inline-flex min-h-8 items-center gap-1 hover:text-lime"
            >
              LinkedIn
            </ExternalLink>
            <ExternalLink
              href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(article.title)}`}
              className="inline-flex min-h-8 min-w-8 items-center gap-1 hover:text-lime"
            >
              X
            </ExternalLink>
            <CopyButton text={url} label="Copy link" />
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <Section id="related" title="Related articles">
          <ArticleList articles={related} />
        </Section>
      )}

      {articles.length > 1 && (
        <nav aria-label="Articles" className={container}>
          <div className="grid gap-8 border-t border-border py-12 sm:grid-cols-2">
            <Adjacent label="Newer" article={articles[index - 1]} />
            <Adjacent label="Older" article={articles[index + 1]} className="sm:col-start-2 sm:text-right" />
          </div>
        </nav>
      )}
    </article>
  )
}

function TableOfContents({ headings }: { headings: Heading[] }) {
  if (headings.length < 2) return null
  const list = (
    <ol className="mt-2 space-y-1 border-l border-border">
      {headings.map(({ id, text, level }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            className={cn(
              'block py-1.5 text-sm leading-snug text-muted transition-colors hover:text-lime',
              level === 2 ? 'pl-4' : 'pl-8',
            )}
          >
            {text}
          </a>
        </li>
      ))}
    </ol>
  )
  return (
    <nav aria-label="On this page" className="lg:col-start-2 lg:row-start-1">
      <details className="rounded-lg border border-border px-4 lg:hidden [&[open]]:pb-4">
        <summary className="cursor-pointer py-3.5 text-sm font-medium">On this page</summary>
        {list}
      </details>
      <div className="sticky top-28 hidden max-h-[calc(100svh-9rem)] overflow-y-auto lg:block">
        <p className="text-sm font-medium">On this page</p>
        {list}
      </div>
    </nav>
  )
}

function Adjacent({
  label,
  article,
  className,
}: {
  label: string
  article?: { slug: string; title: string }
  className?: string
}) {
  if (!article) return null
  return (
    <p className={className}>
      <span className="text-sm text-subtle">{label}</span>
      <Link
        href={`/writing/${article.slug}`}
        className="mt-1 block font-display text-xl font-semibold leading-snug text-balance transition-colors hover:text-lime"
      >
        {article.title}
      </Link>
    </p>
  )
}
