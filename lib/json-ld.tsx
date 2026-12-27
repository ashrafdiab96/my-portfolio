import { profile } from '@/content/profile'

export const absoluteUrl = (path: string) => new URL(path, profile.siteUrl).href

export const personId = `${absoluteUrl('/')}#person`

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Escaping "<" stops any value from closing the script element.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(
          /</g,
          '\\u003c',
        ),
      }}
    />
  )
}
