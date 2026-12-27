import { profile } from '../content/profile.ts'
import type { Article } from './articles.ts'

const site = new URL(profile.siteUrl)
/** The site answers on both, and redirects one to the other. */
const SITE_HOSTS = [site.host, `www.${site.host}`]

type LinkableArticle = Pick<
  Article,
  'slug' | 'published' | 'updated' | 'visibility' | 'headings' | 'links'
>

/** Why readers could not follow a link, or undefined when they can. */
function problemWith(href: string, source: LinkableArticle, articles: Map<string, LinkableArticle>) {
  if (!/^(#|\/|https?:\/\/|mailto:)/i.test(href)) {
    return 'must start with "/", "#", "https://" or "mailto:"'
  }
  if (!URL.canParse(href, `${site.origin}/writing/${source.slug}`)) return 'is not a valid address'
  const url = new URL(href, `${site.origin}/writing/${source.slug}`)
  if (!SITE_HOSTS.includes(url.host)) return

  // Other pages of the site are checked in the built site, by tests/site.test.ts.
  const [, slug, file] = /^\/writing\/([^/]+)(?:\/(.+))?/.exec(url.pathname) ?? []
  // Its own files are compared with its folder in lib/article-assets.ts.
  if (file && slug === source.slug && href.startsWith('/')) return
  if (file) return `must be /writing/${source.slug}/NAME to point to one of its own files`
  if (!slug) return

  const target = articles.get(slug)
  if (!target) return 'points to an article that does not exist'
  if (target.visibility === 'draft' && source.visibility !== 'draft') return 'points to a draft'
  // Text added in an update may link to anything that was public by then.
  const isLater = target.published > (source.updated ?? source.published)
  const isHidden = source.visibility === 'public' && target.visibility !== 'public'
  if (isLater || isHidden) return `points to an article that is not public until ${target.published}`

  const section = url.hash.slice(1)
  if (section && !target.headings.some(({ id }) => id === section)) {
    return `points to a section that does not exist in "${slug}"`
  }
}

/** Every link in every article that readers could not follow. */
export function findBrokenLinks(articles: LinkableArticle[]) {
  const bySlug = new Map(articles.map((article) => [article.slug, article]))
  return articles.flatMap((source) =>
    source.links.flatMap((href) => {
      const problem = problemWith(href, source, bySlug)
      return problem ? [`content/articles/${source.slug}.md: link "${href}" ${problem}`] : []
    }),
  )
}
