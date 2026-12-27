import { notFound } from 'next/navigation'
import { getArticles } from '@/lib/articles'
import { ogImage, ogSize } from '@/lib/og-image'

export const alt = 'Article by Ashraf Diab'
export const size = ogSize
export const contentType = 'image/png'

export const dynamicParams = false

export const generateStaticParams = () => getArticles().map(({ slug }) => ({ slug }))

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = getArticles().find((item) => item.slug === slug)
  if (!article) notFound()
  return ogImage(article.title, `${article.category}, ${article.readingMinutes} min read`)
}
