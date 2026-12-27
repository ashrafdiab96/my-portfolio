import type { Metadata } from 'next'
import { profile } from '@/content/profile'

type PageMetadata = {
  title: string
  description: string
  path: string
  /** Defaults to the site-wide preview image. */
  image?: string
  article?: { publishedTime: string; modifiedTime?: string; tags: string[] }
}

/** Canonical URL and social preview for a page. Paths resolve against
 *  `metadataBase`, set in the root layout. */
export function pageMetadata({
  title,
  description,
  path,
  image = '/opengraph-image',
  article,
}: PageMetadata): Metadata {
  const shared = { title, description, images: [image] }
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      ...shared,
      url: path,
      siteName: profile.name,
      locale: 'en_US',
      ...(article
        ? { type: 'article', authors: [profile.name], ...article }
        : { type: 'website' }),
    },
    twitter: { ...shared, card: 'summary_large_image' },
  }
}
