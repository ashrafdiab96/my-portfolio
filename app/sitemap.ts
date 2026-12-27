import type { MetadataRoute } from 'next'
import { caseStudies } from '@/content/projects'
import { getArticles } from '@/lib/articles'
import { absoluteUrl } from '@/lib/json-ld'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...['/', '/work', '/about', '/writing', '/contact'].map((path) => ({ url: absoluteUrl(path) })),
    ...caseStudies.map(({ slug }) => ({ url: absoluteUrl(`/work/${slug}`) })),
    // Drafts stay out even in builds that show them.
    ...getArticles()
      .filter(({ status }) => status === 'published')
      .map(({ slug, published, updated }) => ({
        url: absoluteUrl(`/writing/${slug}`),
        lastModified: updated ?? published,
      })),
  ]
}
