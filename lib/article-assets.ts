/** Images and attachments an article may have, and how they are served. */
export const assetTypes: Record<string, string> = {
  avif: 'image/avif',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  pdf: 'application/pdf',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
}

export const assetType = (file: string) => assetTypes[file.split('.').pop() ?? '']

/** The file behind an address like "/writing/my-article/queue-1600x900.webp", when it
 *  belongs to this article. */
export const ownAsset = (slug: string, address: string) =>
  address.startsWith(`/writing/${slug}/`) ? address.slice(`/writing/${slug}/`.length) : undefined

type ArticleWithAssets = { slug: string; assets: string[] }

/** Compares the files articles use with the files that exist, both ways. A file that no
 *  article uses would be released without anyone having looked at it.
 *  `folders` holds the file names in each folder of content/articles. */
export function findAssetProblems(articles: ArticleWithAssets[], folders: Map<string, string[]>) {
  const problems: string[] = []
  for (const { slug, assets } of articles) {
    const files = folders.get(slug) ?? []
    for (const file of new Set([...assets, ...files])) {
      const path = `content/articles/${slug}/${file}`
      if (!files.includes(file)) problems.push(`${path}: used by the article, but missing`)
      else if (!assets.includes(file)) problems.push(`${path}: not used by the article`)
      else if (!assetType(file)) {
        problems.push(`${path}: must be one of: ${Object.keys(assetTypes).join(', ')}`)
      }
    }
  }
  for (const slug of folders.keys()) {
    if (!articles.some((article) => article.slug === slug)) {
      problems.push(`content/articles/${slug}/: there is no article ${slug}.md`)
    }
  }
  return problems
}

/** Files outside content/articles that belong to one of these articles. Everything in
 *  public/ is served at once, whatever the state of its article. */
export const findMisplacedFiles = (paths: string[], slugs: string[]) =>
  paths.filter((path) => {
    const parts = path.toLowerCase().split(/[\\/]/)
    if (parts[0] === 'public' && ['articles', 'writing'].includes(parts[1])) return true
    return parts.some((part) =>
      slugs.some((slug) => part.startsWith(slug) && !/^[a-z0-9]/.test(part.slice(slug.length))),
    )
  })
